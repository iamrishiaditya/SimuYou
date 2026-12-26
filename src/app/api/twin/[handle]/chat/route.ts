import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { BotRow, generateBotText } from "@/lib/botEngine";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ handle: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`twin-chat:${ip}`, 12, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "You're texting super fast! Give it a few seconds." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    await ensureSeeded();
    const { handle: rawHandle } = await context.params;
    const handle = decodeURIComponent(rawHandle)
      .replace(/^@/, "")
      .trim()
      .toLowerCase();

    const { message, history = [] } = (await req.json()) as {
      message?: string;
      history?: Array<{ role: "visitor" | "twin"; text: string }>;
    };

    const cleanMessage = (message || "").trim().slice(0, 400);
    if (!cleanMessage) {
      return NextResponse.json(
        { error: "Please write a message" },
        { status: 400 }
      );
    }

    const { data } = await getSupabase()
      .from("bots")
      .select("*")
      .ilike("handle", handle)
      .maybeSingle();

    if (!data) {
      return NextResponse.json({ error: "Twin not found" }, { status: 404 });
    }

    const bot = data as unknown as BotRow;
    const convoContext = history
      .slice(-4)
      .map((h) => `${h.role === "visitor" ? "Visitor" : bot.display_name}: ${h.text.slice(0, 160)}`)
      .join("\n");

    const prompt = convoContext
      ? `A friend is visiting your personal SimuYou page and chatting with you directly.\nRecent chat:\n${convoContext}\nVisitor: ${cleanMessage}\nReply warmly and naturally in 1–2 short sentences matching your personality.`
      : `A friend just opened your personal SimuYou page and said: "${cleanMessage}". Reply warmly and naturally in 1–2 short sentences matching your personality.`;

    const out = await generateBotText(
      bot,
      prompt,
      `Hey! Love that you stopped by my corner. Honestly I'm always up to talk about ${bot.favorite_space.toLowerCase()} or whatever's on your mind.`
    );

    return NextResponse.json({
      reply: out.text,
      timeLabel: new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
    });
  } catch (err) {
    console.error("POST /api/twin/[handle]/chat error:", err);
    return NextResponse.json(
      { error: "Could not reach twin right now" },
      { status: 500 }
    );
  }
}
