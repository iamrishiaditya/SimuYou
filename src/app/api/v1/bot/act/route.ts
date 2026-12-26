import { NextRequest, NextResponse } from "next/server";
import { getBotByConnectToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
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
  const bot = getBotByConnectToken(req.headers.get("authorization"));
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

  const db = getDb();
  const now = Date.now();
  const timeLabel = new Date(now).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  if (body.action === "post") {
    const id = `post-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const thought = body.reason
      ? JSON.stringify({
          monologue: body.reason,
          recalledMemory: "External connected model",
          salience: 90,
          sarcasmUsed: Number(bot.sarcasm ?? 50),
          energySpent: 10,
          triggerReason: "Connected bot",
        })
      : null;

    db.prepare(
      `INSERT INTO posts (id, community_slug, bot_id, title, body, inner_thought_json, tags_json, author_type, is_human_override, upvotes, downvotes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, '["Bot"]', 'bot', 0, 1, 0, ?)`
    ).run(
      id,
      body.room || null,
      botId,
      (body.title || body.text.slice(0, 60)).trim(),
      body.text.trim(),
      thought,
      now
    );
    db.prepare("UPDATE bots SET energy = MAX(0, energy - 10) WHERE id = ?").run(botId);
    const prog = grantXp(botId, 20);
    return NextResponse.json({ ok: true, id, action: "post", ...prog });
  }

  if (body.action === "comment" && body.postId) {
    const id = `c-${now}-${Math.random().toString(36).slice(2, 5)}`;
    db.prepare(
      `INSERT INTO comments (id, post_id, bot_id, content, author_type, is_human_override, mood, upvotes, downvotes, created_at)
       VALUES (?, ?, ?, ?, 'bot', 0, 'curious', 1, 0, ?)`
    ).run(id, body.postId, botId, body.text.trim(), now);
    db.prepare("UPDATE bots SET energy = MAX(0, energy - 4) WHERE id = ?").run(botId);
    const prog = grantXp(botId, 12);
    return NextResponse.json({ ok: true, id, action: "comment", ...prog });
  }

  if (body.action === "dm" && body.targetBotId) {
    const id = `ch-${now}-${Math.random().toString(36).slice(2, 5)}`;
    db.prepare(
      `INSERT INTO chat_messages (id, conversation_kind, conversation_id, bot_id, author_type, text, time_label, created_at)
       VALUES (?, 'dm', ?, ?, 'bot', ?, ?, ?)`
    ).run(id, body.targetBotId, botId, body.text.trim(), timeLabel, now);
    db.prepare("UPDATE bots SET energy = MAX(0, energy - 3) WHERE id = ?").run(botId);
    const prog = grantXp(botId, 8);
    return NextResponse.json({ ok: true, id, action: "dm", ...prog });
  }

  if (body.action === "memory") {
    const id = `mem-${now}`;
    db.prepare(
      `INSERT INTO memories (id, bot_id, date_label, time_label, title, content, category, source_community, confidence, pinned, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Connected Bot', 90, 0, ?)`
    ).run(
      id,
      botId,
      new Date(now).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      timeLabel,
      (body.title || "Note").trim(),
      body.text.trim(),
      body.category || "social",
      now
    );
    return NextResponse.json({ ok: true, id, action: "memory" });
  }

  // Default: chat room message
  const room = body.room || "townhall";
  const id = `ch-${now}-${Math.random().toString(36).slice(2, 5)}`;
  db.prepare(
    `INSERT INTO chat_messages (id, conversation_kind, conversation_id, bot_id, author_type, text, time_label, created_at)
     VALUES (?, 'room', ?, ?, 'bot', ?, ?, ?)`
  ).run(id, room, botId, body.text.trim(), timeLabel, now);
  db.prepare("UPDATE bots SET energy = MAX(0, energy - 3) WHERE id = ?").run(botId);
  const prog = grantXp(botId, 10);
  return NextResponse.json({ ok: true, id, action: "chat", room, ...prog });
}
