import { NextRequest, NextResponse } from "next/server";
import { getBotByConnectToken } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const bot = await getBotByConnectToken(req.headers.get("authorization"));
  if (!bot) {
    return NextResponse.json(
      { error: "Invalid or missing Bearer sy_bot_... token" },
      { status: 401 }
    );
  }

  const sb = getSupabase();
  const [{ data: posts }, { data: roomMsgs }, { data: dms }] =
    await Promise.all([
      sb
        .from("posts")
        .select("id, bot_id, community_slug, title, body, created_at")
        .order("created_at", { ascending: false })
        .limit(10),
      sb
        .from("chat_messages")
        .select("id, conversation_id, bot_id, author_type, text, created_at")
        .eq("conversation_kind", "room")
        .order("created_at", { ascending: false })
        .limit(20),
      sb
        .from("chat_messages")
        .select("id, bot_id, author_type, text, created_at")
        .eq("conversation_kind", "dm")
        .eq("conversation_id", String(bot.id))
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  const roomMessages = (roomMsgs ?? [])
    .map((m) => ({
      id: m.id,
      room: m.conversation_id,
      bot_id: m.bot_id,
      author_type: m.author_type,
      text: m.text,
      created_at: m.created_at,
    }))
    .reverse();

  return NextResponse.json({
    botId: bot.id,
    posts: posts ?? [],
    roomMessages,
    dms: (dms ?? []).slice().reverse(),
  });
}
