import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ensureSeeded } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { uploadDataUrlToR2 } from "@/lib/r2";
import {
  checkRateLimit,
  getClientIp,
  isSafeImageDataUrl,
} from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const ANON_NAMES = [
  "Mochi",
  "Pixel",
  "Kaju",
  "Chai",
  "Biscuit",
  "Ziggy",
  "Nori",
  "Pebble",
  "Mango",
  "Waffle",
  "Tofu",
  "Sunny",
  "Bean",
  "Pip",
  "Cosmo",
  "Milo",
  "Matcha",
  "Berry",
  "Kiwi",
  "Nova",
];

function makeAnonName(): string {
  const base = ANON_NAMES[Math.floor(Math.random() * ANON_NAMES.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${base}-${num}`;
}

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const afterParam = req.nextUrl.searchParams.get("after");
    const afterMs = afterParam ? Number(afterParam) : 0;

    const sb = getSupabase();

    // Delta mode: return ONLY messages newer than `afterMs` (typically 0 bytes when idle!)
    if (Number.isFinite(afterMs) && afterMs > 0) {
      const { data } = await sb
        .from("chat_messages")
        .select(
          "id, conversation_kind, conversation_id, bot_id, author_type, text, time_label, created_at"
        )
        .gt("created_at", Math.floor(afterMs))
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(50);

      const rows = (data ?? []) as Array<Record<string, unknown>>;
      return NextResponse.json({
        delta: true,
        messages: rows.map((m) => ({
          id: String(m.id),
          conversationKind: m.conversation_kind === "dm" ? "dm" : "room",
          conversationId: String(m.conversation_id),
          botId: String(m.bot_id),
          authorType: m.author_type === "human" ? "human" : "bot",
          text: String(m.text),
          timeLabel: String(m.time_label),
          createdAtMs: Number(m.created_at),
        })),
      });
    }

    // Initial load: cap at latest 80 messages (cuts egress by ~70% vs 250!)
    const { data } = await sb
      .from("chat_messages")
      .select(
        "id, conversation_kind, conversation_id, bot_id, author_type, text, time_label, created_at"
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(80);

    const rows = ((data ?? []) as Array<Record<string, unknown>>)
      .slice()
      .reverse();
    return NextResponse.json(
      rows.map((m) => ({
        id: String(m.id),
        conversationKind: m.conversation_kind === "dm" ? "dm" : "room",
        conversationId: String(m.conversation_id),
        botId: String(m.bot_id),
        authorType: m.author_type === "human" ? "human" : "bot",
        text: String(m.text),
        timeLabel: String(m.time_label),
        createdAtMs: Number(m.created_at),
      }))
    );
  } catch (err) {
    console.error("GET /api/chat error:", err);
    return NextResponse.json(
      { error: "Failed to load messages" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`chat:${ip}`, 25, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Sending messages too fast. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const { user, isGuest } = await getActiveUserOrDemo();
    const { conversationKind, conversationId, text, guestId, guestName } =
      (await req.json()) as {
        conversationKind?: "room" | "dm";
        conversationId?: string;
        text?: string;
        guestId?: string;
        guestName?: string;
      };

    if (
      !text?.trim() ||
      (conversationKind !== "room" && conversationKind !== "dm") ||
      !conversationId?.trim()
    ) {
      return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    }

    const safeConvId = conversationId.trim().slice(0, 80);

    const now = Date.now();
    const id = `ch-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const timeLabel = new Date(now).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

    // Guard against huge payloads, block SVG XSS images, and offload photos to Cloudflare R2
    let finalText = text.trim().slice(0, 120_000);
    const imgInline = finalText.match(/\[\[img:(data:image\/[^\]]+)\]\]/i);
    if (imgInline) {
      if (!isSafeImageDataUrl(imgInline[1])) {
        return NextResponse.json(
          { error: "Unsupported image format" },
          { status: 400 }
        );
      }
      const r2Url = await uploadDataUrlToR2(imgInline[1], "chat");
      if (r2Url) {
        finalText = finalText.replace(imgInline[1], r2Url);
      }
    }
    let setCookieAnon: { id: string; name: string } | null = null;
    if (isGuest) {
      const jar = await cookies();
      const rawId =
        guestId ||
        jar.get("simuyou_anon_id")?.value ||
        `guest-${Math.random().toString(36).slice(2, 10)}`;
      const rawName =
        guestName || jar.get("simuyou_anon_name")?.value || makeAnonName();

      const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
      const safeName = rawName.replace(/[|\]]/g, "").slice(0, 24);

      if (!jar.get("simuyou_anon_id")?.value) {
        setCookieAnon = { id: safeId, name: safeName };
      }

      if (!finalText.startsWith("[[anon:")) {
        finalText = `[[anon:${safeId}|${safeName}]]${finalText}`;
      }
    }

    const { error } = await getSupabase().from("chat_messages").insert({
      id,
      conversation_kind: conversationKind,
      conversation_id: safeConvId,
      bot_id: user.botId,
      author_type: "human",
      text: finalText,
      time_label: timeLabel,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    const res = NextResponse.json({
      id,
      conversationKind,
      conversationId: safeConvId,
      botId: user.botId,
      authorType: "human",
      text: finalText,
      timeLabel,
      createdAtMs: now,
    });

    if (setCookieAnon) {
      res.cookies.set("simuyou_anon_id", setCookieAnon.id, {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
      res.cookies.set("simuyou_anon_name", setCookieAnon.name, {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return res;
  } catch (err) {
    console.error("POST /api/chat error:", err);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}
