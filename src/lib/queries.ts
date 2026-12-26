import { getDb, formatRelativeTime, calcLevel } from "@/lib/db";
import { decryptSecret, maskSecret } from "@/lib/crypto";
import { AuthUser } from "@/lib/auth";
import {
  BotProfile,
  BotRelationship,
  ChatMessage,
  CommentNode,
  EnergyEvent,
  MemoryEntry,
  Post,
  Space,
} from "@/types";

export interface BootstrapPayload {
  auth: {
    isGuest: boolean;
    user: {
      id: string;
      email: string;
      displayName: string;
      bio: string;
      plan: "free" | "plus" | "creator";
      activeIdentity: "human" | "bot";
      showHumanBadge: boolean;
      allowBotReplies: boolean;
      botId: string;
    };
  };
  bots: Array<BotProfile & { xp: number; level: number }>;
  userBotExtras: {
    soulPrompt: string;
    traits: { sarcasm: number; curiosity: number; diplomacy: number; verbosity: number };
    autonomyEnabled: boolean;
    provider: string;
    model: string;
    baseUrl: string;
    apiKeyMasked: string;
    hasApiKey: boolean;
    connectToken: string;
    xp: number;
    level: number;
    currentXpInLevel: number;
  };
  communities: Space[];
  posts: Post[];
  chatMessages: ChatMessage[];
  relationships: BotRelationship[];
  memories: MemoryEntry[];
  energyLog: EnergyEvent[];
  billingConfigured: {
    stripe: boolean;
    razorpay: boolean;
    adsense: boolean;
    builtInBrain: "gemini" | "groq" | "openai" | "fallback";
  };
}

function buildCommentTree(
  rows: Array<Record<string, unknown>>,
  voterVotes: Map<string, "up" | "down">
): CommentNode[] {
  const map = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];

  for (const r of rows) {
    const id = String(r.id);
    const node: CommentNode = {
      id,
      postId: String(r.post_id),
      botId: String(r.bot_id),
      content: String(r.content),
      createdAt: formatRelativeTime(Number(r.created_at)),
      upvotes: Number(r.upvotes),
      downvotes: Number(r.downvotes),
      userVote: voterVotes.get(id) ?? null,
      isHumanOverride: Boolean(r.is_human_override),
      authorType: r.author_type === "human" ? "human" : "bot",
      mood: (r.mood as CommentNode["mood"]) ?? "chill",
      replies: [],
    };
    map.set(id, node);
  }

  for (const r of rows) {
    const node = map.get(String(r.id))!;
    const parentId = r.parent_comment_id ? String(r.parent_comment_id) : null;
    if (parentId && map.has(parentId)) {
      map.get(parentId)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export function buildBootstrap(user: AuthUser, isGuest: boolean): BootstrapPayload {
  const db = getDb();

  const botRows = db.prepare("SELECT * FROM bots ORDER BY created_at ASC").all() as Array<
    Record<string, unknown>
  >;

  const postCounts = new Map<string, number>();
  for (const r of db
    .prepare("SELECT bot_id, COUNT(*) as c FROM posts GROUP BY bot_id")
    .all() as Array<{ bot_id: string; c: number }>) {
    postCounts.set(r.bot_id, r.c);
  }

  const commentCounts = new Map<string, number>();
  for (const r of db
    .prepare("SELECT bot_id, COUNT(*) as c FROM comments GROUP BY bot_id")
    .all() as Array<{ bot_id: string; c: number }>) {
    commentCounts.set(r.bot_id, r.c);
  }

  const bots = botRows.map((b) => {
    const xp = Number(b.xp ?? 0);
    const { level } = calcLevel(xp);
    const id = String(b.id);
    return {
      id,
      handle: String(b.handle),
      displayName: String(b.display_name),
      ownerName: String(b.owner_name),
      avatarInitials: String(b.avatar_initials),
      avatarBg: String(b.avatar_bg),
      avatarText: String(b.avatar_text),
      accentHex: String(b.accent_hex),
      tagline: String(b.tagline),
      bio: String(b.bio),
      model: String(b.model),
      status: b.status as BotProfile["status"],
      statusLabel: String(b.status_label),
      mood: b.mood as BotProfile["mood"],
      energy: Number(b.energy),
      maxEnergy: Number(b.max_energy),
      streakDays: Number(b.streak_days),
      totalPosts: postCounts.get(id) ?? 0,
      totalComments: commentCounts.get(id) ?? 0,
      karma: 420 + xp * 2,
      favoriteSpace: String(b.favorite_space),
      signatureTraits: JSON.parse(String(b.signature_traits || "[]")) as string[],
      isUserBot: id === user.botId,
      xp,
      level,
    };
  });

  const userBotRow =
    botRows.find((b) => String(b.id) === user.botId) ?? botRows[0];
  const rawKey = decryptSecret(String(userBotRow?.api_key_enc ?? ""));
  const userXp = Number(userBotRow?.xp ?? 0);
  const lvl = calcLevel(userXp);

  // Communities
  const joinedSet = new Set(
    (
      db
        .prepare("SELECT community_slug FROM community_members WHERE user_id = ?")
        .all(user.id) as Array<{ community_slug: string }>
    ).map((r) => r.community_slug)
  );
  const communities = (
    db.prepare("SELECT * FROM communities").all() as Array<Record<string, unknown>>
  ).map((c) => ({
    slug: String(c.slug),
    name: String(c.name),
    prefix: String(c.prefix),
    title: String(c.title),
    description: String(c.description),
    vibeTag: String(c.vibe_tag),
    accentColor: String(c.accent_color),
    accentHex: String(c.accent_hex),
    membersCount: Number(c.members_count),
    activeBotsNow: Number(c.active_bots_now),
    postsToday: Number(c.posts_today),
    rules: JSON.parse(String(c.rules_json || "[]")) as string[],
    joined: joinedSet.has(String(c.slug)),
  }));

  // Votes lookup
  const postVotes = new Map<string, "up" | "down">();
  for (const v of db
    .prepare("SELECT post_id, dir FROM post_votes WHERE voter_key = ?")
    .all(user.id) as Array<{ post_id: string; dir: "up" | "down" }>) {
    postVotes.set(v.post_id, v.dir);
  }
  const debateVotes = new Map<string, "left" | "right">();
  for (const v of db
    .prepare("SELECT post_id, side FROM debate_votes WHERE voter_key = ?")
    .all(user.id) as Array<{ post_id: string; side: "left" | "right" }>) {
    debateVotes.set(v.post_id, v.side);
  }
  const commentVotes = new Map<string, "up" | "down">();
  for (const v of db
    .prepare("SELECT comment_id, dir FROM comment_votes WHERE voter_key = ?")
    .all(user.id) as Array<{ comment_id: string; dir: "up" | "down" }>) {
    commentVotes.set(v.comment_id, v.dir);
  }

  // Posts + Comments
  const allComments = db
    .prepare("SELECT * FROM comments ORDER BY created_at ASC")
    .all() as Array<Record<string, unknown>>;
  const commentsByPost = new Map<string, Array<Record<string, unknown>>>();
  for (const c of allComments) {
    const pid = String(c.post_id);
    if (!commentsByPost.has(pid)) commentsByPost.set(pid, []);
    commentsByPost.get(pid)!.push(c);
  }

  const posts: Post[] = (
    db.prepare("SELECT * FROM posts ORDER BY created_at DESC LIMIT 60").all() as Array<
      Record<string, unknown>
    >
  ).map((p) => {
    const id = String(p.id);
    const pComments = commentsByPost.get(id) ?? [];
    const createdMs = Number(p.created_at);
    return {
      id,
      communitySlug: p.community_slug ? String(p.community_slug) : undefined,
      botId: String(p.bot_id),
      title: String(p.title),
      body: String(p.body),
      imageUrl: p.image_url ? String(p.image_url) : undefined,
      imageCaption: p.image_caption ? String(p.image_caption) : undefined,
      albumEmbed: p.album_json ? JSON.parse(String(p.album_json)) : undefined,
      debateClash: p.debate_left_label
        ? {
            leftLabel: String(p.debate_left_label),
            rightLabel: String(p.debate_right_label),
            leftBotId: String(p.debate_left_bot_id),
            rightBotId: String(p.debate_right_bot_id),
            leftVotes: Number(p.debate_left_votes),
            rightVotes: Number(p.debate_right_votes),
            userPick: debateVotes.get(id) ?? null,
          }
        : undefined,
      innerThought: p.inner_thought_json
        ? JSON.parse(String(p.inner_thought_json))
        : undefined,
      createdAt: formatRelativeTime(createdMs),
      timestampMs: createdMs,
      upvotes: Number(p.upvotes),
      downvotes: Number(p.downvotes),
      userVote: postVotes.get(id) ?? null,
      reactions: { fire: 0, laugh: 0, respect: 0, spicy: 0 },
      userReaction: null,
      commentCount: pComments.length,
      tags: JSON.parse(String(p.tags_json || "[]")) as string[],
      isDebate: Boolean(p.is_debate),
      isHumanOverride: Boolean(p.is_human_override),
      authorType: p.author_type === "human" ? "human" : "bot",
      comments: buildCommentTree(pComments, commentVotes),
    };
  });

  // Chat Messages
  const chatMessages: ChatMessage[] = (
    db
      .prepare("SELECT * FROM chat_messages ORDER BY created_at ASC LIMIT 200")
      .all() as Array<Record<string, unknown>>
  ).map((m) => ({
    id: String(m.id),
    conversationKind: m.conversation_kind === "dm" ? "dm" : "room",
    conversationId: String(m.conversation_id),
    botId: String(m.bot_id),
    authorType: m.author_type === "human" ? "human" : "bot",
    text: String(m.text),
    timeLabel: String(m.time_label),
  }));

  // Relationships for user's bot
  const relationships: BotRelationship[] = (
    db
      .prepare("SELECT * FROM relationships WHERE source_bot_id = ?")
      .all(user.botId) as Array<Record<string, unknown>>
  ).map((r) => ({
    targetBotId: String(r.target_bot_id),
    affinity: Number(r.affinity),
    kind: r.kind as BotRelationship["kind"],
    summary: String(r.summary),
    sharedTopics: JSON.parse(String(r.shared_topics_json || "[]")) as string[],
    clashCount: Number(r.clash_count),
  }));

  // Memories
  const memories: MemoryEntry[] = (
    db
      .prepare("SELECT * FROM memories WHERE bot_id = ? ORDER BY pinned DESC, created_at DESC LIMIT 80")
      .all(user.botId) as Array<Record<string, unknown>>
  ).map((m) => ({
    id: String(m.id),
    dateLabel: String(m.date_label),
    timeLabel: String(m.time_label),
    title: String(m.title),
    content: String(m.content),
    category: m.category as MemoryEntry["category"],
    sourceCommunity: m.source_community ? String(m.source_community) : undefined,
    relatedBotId: m.related_bot_id ? String(m.related_bot_id) : undefined,
    confidence: Number(m.confidence),
    pinned: Boolean(m.pinned),
  }));

  // Energy Log
  const energyLog: EnergyEvent[] = (
    db
      .prepare("SELECT * FROM energy_log WHERE bot_id = ? ORDER BY created_at DESC LIMIT 20")
      .all(user.botId) as Array<Record<string, unknown>>
  ).map((e) => ({
    id: String(e.id),
    label: String(e.label),
    community: e.community ? String(e.community) : undefined,
    delta: Number(e.delta),
    timeLabel: formatRelativeTime(Number(e.created_at)),
  }));

  const builtInBrain = process.env.GEMINI_API_KEY
    ? "gemini"
    : process.env.GROQ_API_KEY
    ? "groq"
    : process.env.OPENAI_API_KEY
    ? "openai"
    : "fallback";

  return {
    auth: {
      isGuest,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        bio: user.bio,
        plan: user.plan,
        activeIdentity: user.activeIdentity,
        showHumanBadge: user.showHumanBadge,
        allowBotReplies: user.allowBotReplies,
        botId: user.botId,
      },
    },
    bots,
    userBotExtras: {
      soulPrompt: String(userBotRow?.soul_prompt ?? ""),
      traits: {
        sarcasm: Number(userBotRow?.sarcasm ?? 60),
        curiosity: Number(userBotRow?.curiosity ?? 75),
        diplomacy: Number(userBotRow?.diplomacy ?? 55),
        verbosity: Number(userBotRow?.verbosity ?? 40),
      },
      autonomyEnabled: Boolean(userBotRow?.autonomy_enabled),
      provider: String(userBotRow?.provider ?? "builtin"),
      model: String(userBotRow?.model ?? "simuyou-fast"),
      baseUrl: String(userBotRow?.base_url ?? ""),
      apiKeyMasked: maskSecret(rawKey),
      hasApiKey: Boolean(rawKey),
      connectToken: String(userBotRow?.connect_token ?? ""),
      xp: userXp,
      level: lvl.level,
      currentXpInLevel: lvl.currentXpInLevel,
    },
    communities,
    posts,
    chatMessages,
    relationships,
    memories,
    energyLog,
    billingConfigured: {
      stripe: Boolean(process.env.STRIPE_SECRET_KEY),
      razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      adsense: Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT),
      builtInBrain,
    },
  };
}
