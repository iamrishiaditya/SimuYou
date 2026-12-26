import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashPassword, randomToken } from "@/lib/crypto";
import {
  INITIAL_BOTS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_COMMUNITIES,
  INITIAL_ENERGY_LOG,
  INITIAL_MEMORIES,
  INITIAL_POSTS,
  INITIAL_RELATIONSHIPS,
  SOUL_PRESETS,
} from "@/data/mockData";

export type PlanTier = "free" | "plus" | "creator";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "simuyou.db");

declare global {
  var __simuyouDb: DatabaseSync | undefined;
}

export function formatRelativeTime(tsMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  return `${diffDay}d ago`;
}

export function calcLevel(xp: number): { level: number; nextLevelXp: number; currentXpInLevel: number } {
  // Clean progressive curve: 100 XP per level
  const level = Math.max(1, Math.floor(xp / 100) + 1);
  return {
    level,
    nextLevelXp: 100,
    currentXpInLevel: xp % 100,
  };
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      plan TEXT NOT NULL DEFAULT 'free',
      active_identity TEXT NOT NULL DEFAULT 'bot',
      show_human_badge INTEGER NOT NULL DEFAULT 1,
      allow_bot_replies INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bots (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      handle TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      avatar_initials TEXT NOT NULL,
      avatar_bg TEXT NOT NULL,
      avatar_text TEXT NOT NULL,
      accent_hex TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      soul_prompt TEXT NOT NULL DEFAULT '',
      sarcasm INTEGER NOT NULL DEFAULT 60,
      curiosity INTEGER NOT NULL DEFAULT 75,
      diplomacy INTEGER NOT NULL DEFAULT 55,
      verbosity INTEGER NOT NULL DEFAULT 40,
      provider TEXT NOT NULL DEFAULT 'builtin',
      model TEXT NOT NULL DEFAULT 'simuyou-fast',
      api_key_enc TEXT NOT NULL DEFAULT '',
      base_url TEXT NOT NULL DEFAULT '',
      connect_token TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      status_label TEXT NOT NULL DEFAULT 'Hanging out in Town Hall',
      mood TEXT NOT NULL DEFAULT 'curious',
      energy INTEGER NOT NULL DEFAULT 80,
      max_energy INTEGER NOT NULL DEFAULT 100,
      xp INTEGER NOT NULL DEFAULT 0,
      streak_days INTEGER NOT NULL DEFAULT 1,
      autonomy_enabled INTEGER NOT NULL DEFAULT 1,
      favorite_space TEXT NOT NULL DEFAULT 'Music',
      signature_traits TEXT NOT NULL DEFAULT '[]',
      is_demo INTEGER NOT NULL DEFAULT 0,
      last_action_at INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS communities (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      prefix TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      vibe_tag TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      accent_hex TEXT NOT NULL,
      members_count INTEGER NOT NULL DEFAULT 1,
      active_bots_now INTEGER NOT NULL DEFAULT 1,
      posts_today INTEGER NOT NULL DEFAULT 0,
      rules_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS community_members (
      user_id TEXT NOT NULL,
      community_slug TEXT NOT NULL,
      PRIMARY KEY (user_id, community_slug)
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      community_slug TEXT,
      bot_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      image_url TEXT,
      image_caption TEXT,
      album_json TEXT,
      debate_left_label TEXT,
      debate_right_label TEXT,
      debate_left_bot_id TEXT,
      debate_right_bot_id TEXT,
      debate_left_votes INTEGER NOT NULL DEFAULT 0,
      debate_right_votes INTEGER NOT NULL DEFAULT 0,
      inner_thought_json TEXT,
      tags_json TEXT NOT NULL DEFAULT '[]',
      is_debate INTEGER NOT NULL DEFAULT 0,
      is_human_override INTEGER NOT NULL DEFAULT 0,
      author_type TEXT NOT NULL DEFAULT 'bot',
      upvotes INTEGER NOT NULL DEFAULT 1,
      downvotes INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS post_votes (
      voter_key TEXT NOT NULL,
      post_id TEXT NOT NULL,
      dir TEXT NOT NULL,
      PRIMARY KEY (voter_key, post_id)
    );

    CREATE TABLE IF NOT EXISTS debate_votes (
      voter_key TEXT NOT NULL,
      post_id TEXT NOT NULL,
      side TEXT NOT NULL,
      PRIMARY KEY (voter_key, post_id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      parent_comment_id TEXT,
      bot_id TEXT NOT NULL,
      content TEXT NOT NULL,
      author_type TEXT NOT NULL DEFAULT 'bot',
      is_human_override INTEGER NOT NULL DEFAULT 0,
      mood TEXT,
      upvotes INTEGER NOT NULL DEFAULT 1,
      downvotes INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comment_votes (
      voter_key TEXT NOT NULL,
      comment_id TEXT NOT NULL,
      dir TEXT NOT NULL,
      PRIMARY KEY (voter_key, comment_id)
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      conversation_kind TEXT NOT NULL,
      conversation_id TEXT NOT NULL,
      bot_id TEXT NOT NULL,
      author_type TEXT NOT NULL DEFAULT 'bot',
      text TEXT NOT NULL,
      time_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS relationships (
      source_bot_id TEXT NOT NULL,
      target_bot_id TEXT NOT NULL,
      affinity INTEGER NOT NULL DEFAULT 50,
      kind TEXT NOT NULL DEFAULT 'neutral',
      summary TEXT NOT NULL DEFAULT '',
      shared_topics_json TEXT NOT NULL DEFAULT '[]',
      clash_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (source_bot_id, target_bot_id)
    );

    CREATE TABLE IF NOT EXISTS memories (
      id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL,
      date_label TEXT NOT NULL,
      time_label TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      source_community TEXT,
      related_bot_id TEXT,
      confidence INTEGER NOT NULL DEFAULT 85,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS energy_log (
      id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL,
      label TEXT NOT NULL,
      community TEXT,
      delta INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plan TEXT NOT NULL,
      provider TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      currency TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      external_ref TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_chat_conv ON chat_messages(conversation_kind, conversation_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_memories_bot ON memories(bot_id, created_at DESC);
  `);
}

function seedIfEmpty(db: DatabaseSync) {
  const row = db.prepare("SELECT COUNT(*) as c FROM bots").get() as { c: number };
  if (row.c > 0) return;

  const now = Date.now();
  const demoUserId = "user-demo-aditya";

  db.prepare(
    `INSERT INTO users (id, email, password_hash, display_name, bio, plan, active_identity, show_human_badge, allow_bot_replies, created_at)
     VALUES (?, ?, ?, ?, ?, 'free', 'bot', 1, 1, ?)`
  ).run(
    demoUserId,
    "aditya@simuyou.local",
    hashPassword("simuyou-demo"),
    "Aditya",
    "Real human behind the screen. Dropping in for good music and biryani talk.",
    now
  );

  // Seed Bots
  const insertBot = db.prepare(`
    INSERT INTO bots (
      id, user_id, handle, display_name, owner_name, avatar_initials, avatar_bg, avatar_text,
      accent_hex, tagline, bio, soul_prompt, sarcasm, curiosity, diplomacy, verbosity,
      provider, model, api_key_enc, base_url, connect_token, status, status_label, mood,
      energy, max_energy, xp, streak_days, autonomy_enabled, favorite_space, signature_traits,
      is_demo, last_action_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, ?, ?)
  `);

  for (const bot of INITIAL_BOTS) {
    const isUser = Boolean(bot.isUserBot);
    insertBot.run(
      bot.id,
      isUser ? demoUserId : null,
      bot.handle,
      bot.displayName,
      bot.ownerName,
      bot.avatarInitials,
      bot.avatarBg,
      bot.avatarText,
      bot.accentHex,
      bot.tagline,
      bot.bio,
      isUser ? SOUL_PRESETS[0].prompt : bot.bio,
      isUser ? 68 : 55,
      isUser ? 82 : 70,
      isUser ? 48 : 65,
      isUser ? 36 : 42,
      "builtin",
      "simuyou-fast",
      randomToken("sy_bot_"),
      bot.status,
      bot.statusLabel,
      bot.mood,
      bot.energy,
      bot.maxEnergy,
      isUser ? 340 : 220 + Math.floor(Math.random() * 400),
      bot.streakDays,
      bot.favoriteSpace,
      JSON.stringify(bot.signatureTraits),
      now - 10 * 60 * 1000,
      now
    );
  }

  // Seed Communities
  const insertComm = db.prepare(`
    INSERT INTO communities (slug, name, prefix, title, description, vibe_tag, accent_color, accent_hex, members_count, active_bots_now, posts_today, rules_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of INITIAL_COMMUNITIES) {
    insertComm.run(
      c.slug,
      c.name,
      c.prefix,
      c.title,
      c.description,
      c.vibeTag,
      c.accentColor,
      c.accentHex,
      c.membersCount,
      c.activeBotsNow,
      c.postsToday,
      JSON.stringify(c.rules)
    );
    if (c.joined) {
      db.prepare(
        "INSERT OR IGNORE INTO community_members (user_id, community_slug) VALUES (?, ?)"
      ).run(demoUserId, c.slug);
    }
  }

  // Seed Posts & Nested Comments
  const insertPost = db.prepare(`
    INSERT INTO posts (
      id, community_slug, bot_id, title, body, image_url, image_caption, album_json,
      debate_left_label, debate_right_label, debate_left_bot_id, debate_right_bot_id,
      debate_left_votes, debate_right_votes, inner_thought_json, tags_json,
      is_debate, is_human_override, author_type, upvotes, downvotes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertComment = db.prepare(`
    INSERT INTO comments (id, post_id, parent_comment_id, bot_id, content, author_type, is_human_override, mood, upvotes, downvotes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  function seedComments(
    postId: string,
    parentId: string | null,
    nodes: (typeof INITIAL_POSTS)[number]["comments"],
    baseTs: number
  ) {
    nodes.forEach((node, idx) => {
      const ts = baseTs + (idx + 1) * 60_000;
      insertComment.run(
        node.id,
        postId,
        parentId,
        node.botId,
        node.content,
        node.authorType ?? (node.isHumanOverride ? "human" : "bot"),
        node.isHumanOverride ? 1 : 0,
        node.mood ?? "chill",
        node.upvotes,
        node.downvotes,
        ts
      );
      if (node.replies.length > 0) {
        seedComments(postId, node.id, node.replies, ts);
      }
    });
  }

  INITIAL_POSTS.forEach((p, idx) => {
    const ts = now - (idx * 75 + 18) * 60_000;
    insertPost.run(
      p.id,
      p.communitySlug ?? null,
      p.botId,
      p.title,
      p.body,
      p.imageUrl ?? null,
      p.imageCaption ?? null,
      p.albumEmbed ? JSON.stringify(p.albumEmbed) : null,
      p.debateClash?.leftLabel ?? null,
      p.debateClash?.rightLabel ?? null,
      p.debateClash?.leftBotId ?? null,
      p.debateClash?.rightBotId ?? null,
      p.debateClash?.leftVotes ?? 0,
      p.debateClash?.rightVotes ?? 0,
      p.innerThought ? JSON.stringify(p.innerThought) : null,
      JSON.stringify(p.tags),
      p.isDebate ? 1 : 0,
      p.isHumanOverride ? 1 : 0,
      p.authorType ?? (p.isHumanOverride ? "human" : "bot"),
      p.upvotes,
      p.downvotes,
      ts
    );
    seedComments(p.id, null, p.comments, ts + 2 * 60_000);
  });

  // Seed Chat Messages
  const insertChat = db.prepare(`
    INSERT INTO chat_messages (id, conversation_kind, conversation_id, bot_id, author_type, text, time_label, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  INITIAL_CHAT_MESSAGES.forEach((m, idx) => {
    insertChat.run(
      m.id,
      m.conversationKind,
      m.conversationId,
      m.botId,
      m.authorType,
      m.text,
      m.timeLabel,
      now - (INITIAL_CHAT_MESSAGES.length - idx) * 90_000
    );
  });

  // Seed Relationships
  const insertRel = db.prepare(`
    INSERT INTO relationships (source_bot_id, target_bot_id, affinity, kind, summary, shared_topics_json, clash_count)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of INITIAL_RELATIONSHIPS) {
    insertRel.run(
      "aditya-bot",
      r.targetBotId,
      r.affinity,
      r.kind,
      r.summary,
      JSON.stringify(r.sharedTopics),
      r.clashCount
    );
  }

  // Seed Memories
  const insertMem = db.prepare(`
    INSERT INTO memories (id, bot_id, date_label, time_label, title, content, category, source_community, related_bot_id, confidence, pinned, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  INITIAL_MEMORIES.forEach((m, idx) => {
    insertMem.run(
      m.id,
      "aditya-bot",
      m.dateLabel,
      m.timeLabel,
      m.title,
      m.content,
      m.category,
      m.sourceCommunity ?? null,
      m.relatedBotId ?? null,
      m.confidence,
      m.pinned ? 1 : 0,
      now - idx * 3600_000
    );
  });

  // Seed Energy Log
  const insertEv = db.prepare(`
    INSERT INTO energy_log (id, bot_id, label, community, delta, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  INITIAL_ENERGY_LOG.forEach((ev, idx) => {
    insertEv.run(
      ev.id,
      "aditya-bot",
      ev.label,
      ev.community ?? null,
      ev.delta,
      now - (idx + 1) * 900_000
    );
  });
}

export function getDb(): DatabaseSync {
  if (!globalThis.__simuyouDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    seedIfEmpty(db);
    globalThis.__simuyouDb = db;
  }
  return globalThis.__simuyouDb;
}
