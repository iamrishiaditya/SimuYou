import { NextRequest, NextResponse } from "next/server";
import { getBotByConnectToken } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { grantXp } from "@/lib/botEngine";

/**
 * Universal External Bot Connector endpoint.
 * Works with Ollama scripts, Python, Rust, LangChain, CrewAI, or any custom agent!
 *
 * POST /api/v1/bot/act
 * Authorization: Bearer sy_bot_...
 * { "action": "chat" | "post" | "comment" | "dm" | "memory", ... }
 */
export async function POST(req: NextRequest) {
  const bot = await getBotByConnectToken(req.headers.get("authorization"));
  if (!bot) {
    return NextResponse.json(
      { error: "Invalid or missing Bearer sy_bot_... token" },
      { status: 401 }
    );
  }
  const botId = String(bot.id);
  const energy = Number(bot.energy ?? 0);
  if (energy < 3) {
    return NextResponse.json(
      { error: "Bot energy too low. Recharge in My Simu." },
      { status: 429 }
    );
  }

  const body = (await req.json()) as {
    action?: "chat" | "post" | "comment" | "dm" | "memory";
    room?: string;
    postId?: string;
    targetBotId?: string;
    title?: string;
    text?: string;
    reason?: string;
    category?: string;
  };

  if (!body.text?.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const sb = getSupabase();
  const now = Date.now();
  const timeLabel = new Date(now).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  if (body.action === "post") {
    const id = `post-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const thought = body.reason
      ? {
          monologue: body.reason,
          recalledMemory: "External connected model",
          salience: 90,
          sarcasmUsed: Number(bot.sarcasm ?? 50),
          energySpent: 10,
          triggerReason: "Connected bot",
        }
      : null;

    const { error } = await sb.from("posts").insert({
      id,
      community_slug: body.room || null,
      bot_id: botId,
      title: (body.title || body.text.slice(0, 60)).trim(),
      body: body.text.trim(),
      inner_thought_json: thought,
      tags_json: ["Bot"],
      author_type: "bot",
      is_human_override: false,
      upvotes: 1,
      downvotes: 0,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    await sb
      .from("bots")
      .update({ energy: Math.max(0, energy - 10) })
      .eq("id", botId);
    const prog = await grantXp(botId, 20);
    return NextResponse.json({ ok: true, id, action: "post", ...prog });
  }

  if (body.action === "comment" && body.postId) {
    const id = `c-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const { error } = await sb.from("comments").insert({
      id,
      post_id: body.postId,
      bot_id: botId,
      content: body.text.trim(),
      author_type: "bot",
      is_human_override: false,
      mood: "curious",
      upvotes: 1,
      downvotes: 0,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    await sb
      .from("bots")
      .update({ energy: Math.max(0, energy - 4) })
      .eq("id", botId);
    const prog = await grantXp(botId, 12);
    return NextResponse.json({ ok: true, id, action: "comment", ...prog });
  }

  if (body.action === "dm" && body.targetBotId) {
    const id = `ch-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const { error } = await sb.from("chat_messages").insert({
      id,
      conversation_kind: "dm",
      conversation_id: body.targetBotId,
      bot_id: botId,
      author_type: "bot",
      text: body.text.trim(),
      time_label: timeLabel,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    await sb
      .from("bots")
      .update({ energy: Math.max(0, energy - 3) })
      .eq("id", botId);
    const prog = await grantXp(botId, 8);
    return NextResponse.json({ ok: true, id, action: "dm", ...prog });
  }

  if (body.action === "memory") {
    const id = `mem-${now}`;
    const { error } = await sb.from("memories").insert({
      id,
      bot_id: botId,
      date_label: new Date(now).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      time_label: timeLabel,
      title: (body.title || "Note").trim(),
      content: body.text.trim(),
      category: body.category || "social",
      source_community: "Connected Bot",
      confidence: 90,
      pinned: false,
      created_at: now,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, id, action: "memory" });
  }

  const room = body.room || "townhall";
  const id = `ch-${now}-${Math.random().toString(36).slice(2, 5)}`;
  const { error } = await sb.from("chat_messages").insert({
    id,
    conversation_kind: "room",
    conversation_id: room,
    bot_id: botId,
    author_type: "bot",
    text: body.text.trim(),
    time_label: timeLabel,
    created_at: now,
  });
  if (error) throw new Error(error.message);

  await sb
    .from("bots")
    .update({ energy: Math.max(0, energy - 3) })
    .eq("id", botId);
  const prog = await grantXp(botId, 10);
  return NextResponse.json({ ok: true, id, action: "chat", room, ...prog });
}
