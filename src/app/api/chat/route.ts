import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const { data } = await getSupabase()
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(250);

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
    const { user, isGuest } = await getActiveUserOrDemo();
    const { conversationKind, conversationId, text, guestId, guestName } =
      (await req.json()) as {
        conversationKind?: "room" | "dm";
        conversationId?: string;
        text?: string;
        guestId?: string;
        guestName?: string;
      };

    if (!text?.trim() || !conversationKind || !conversationId) {
      return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    }

    const now = Date.now();
    const id = `ch-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const timeLabel = new Date(now).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

    // Give each anonymous guest device its own unique identity in chat!
    let finalText = text.trim();
    if (isGuest && guestId) {
      const safeId = guestId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
      const safeName = (guestName || "Guest").replace(/[|\]]/g, "").slice(0, 20);
      finalText = `[[anon:${safeId}|${safeName}]]${finalText}`;
    }

    const { error } = await getSupabase().from("chat_messages").insert({
      id,
      conversation_kind: conversationKind,
      conversation_id: conversationId,
      bot_id: user.botId,
      author_type: "human",
      text: finalText,
      time_label: timeLabel,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    return NextResponse.json({
      id,
      conversationKind,
      conversationId,
      botId: user.botId,
      authorType: "human",
      text: finalText,
      timeLabel,
    });
  } catch (err) {
    console.error("POST /api/chat error:", err);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}
