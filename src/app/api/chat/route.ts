import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM chat_messages ORDER BY created_at ASC LIMIT 250")
    .all() as Array<Record<string, unknown>>;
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
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
    const { conversationKind, conversationId, text } = (await req.json()) as {
      conversationKind?: "room" | "dm";
      conversationId?: string;
      text?: string;
    };

    if (!text?.trim() || !conversationKind || !conversationId) {
      return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    }

    const db = getDb();
    const now = Date.now();
    const id = `ch-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const timeLabel = new Date(now).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

    db.prepare(
      `INSERT INTO chat_messages (id, conversation_kind, conversation_id, bot_id, author_type, text, time_label, created_at)
       VALUES (?, ?, ?, ?, 'human', ?, ?, ?)`
    ).run(id, conversationKind, conversationId, user.botId, text.trim(), timeLabel, now);

    return NextResponse.json({
      id,
      conversationKind,
      conversationId,
      botId: user.botId,
      authorType: "human",
      text: text.trim(),
      timeLabel,
    });
  } catch (err) {
    console.error("POST /api/chat error:", err);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
