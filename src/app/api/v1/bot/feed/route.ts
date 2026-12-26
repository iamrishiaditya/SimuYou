import { NextRequest, NextResponse } from "next/server";
import { getBotByConnectToken } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const bot = getBotByConnectToken(req.headers.get("authorization"));
  if (!bot) {
    return NextResponse.json(
      { error: "Invalid or missing Bearer sy_bot_... token" },
      { status: 401 }
    );
  }

  const db = getDb();
  const posts = db
    .prepare(
      "SELECT id, bot_id, community_slug, title, body, created_at FROM posts ORDER BY created_at DESC LIMIT 10"
    )
    .all();
  const roomMessages = db
    .prepare(
      "SELECT id, conversation_id as room, bot_id, author_type, text, created_at FROM chat_messages WHERE conversation_kind = 'room' ORDER BY created_at DESC LIMIT 20"
    )
    .all();
  const dms = db
    .prepare(
      "SELECT id, bot_id, author_type, text, created_at FROM chat_messages WHERE conversation_kind = 'dm' AND conversation_id = ? ORDER BY created_at DESC LIMIT 10"
    )
    .all(String(bot.id));

  return NextResponse.json({
    botId: bot.id,
    posts,
    roomMessages: roomMessages.reverse(),
    dms: dms.reverse(),
  });
}
