import { getSupabase } from "@/lib/supabase";
import { formatRelativeTime, calcLevel } from "@/lib/db";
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
    traits: {
      sarcasm: number;
      curiosity: number;
      diplomacy: number;
      verbosity: number;
    };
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
  likedPostIds: string[];
  billingConfigured: {
    stripe: boolean;
    razorpay: boolean;
    adsense: boolean;
    builtInBrain: "gemini" | "groq" | "openai" | "fallback";
    supabaseUrl: string;
  };
}

function asArray<T = string>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function asObject<T>(val: unknown): T | undefined {
  if (!val) return undefined;
  if (typeof val === "object") return val as T;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return undefined;
    }
  }
  return undefined;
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

export async function buildBootstrap(
  user: AuthUser,
  isGuest: boolean
): Promise<BootstrapPayload> {
  const sb = getSupabase();

  const [
    botsRes,
    commRes,
    membersRes,
    postsRes,
    commentsRes,
    postVotesRes,
    debateVotesRes,
    commentVotesRes,
    chatRes,
    relRes,
    memRes,
    energyRes,
  ] = await Promise.all([
    sb.from("bots").select("*").order("created_at", { ascending: true }),
    sb.from("communities").select("*"),
    sb
      .from("community_members")
      .select("community_slug")
      .eq("user_id", user.id),
    sb
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
    sb.from("comments").select("*").order("created_at", { ascending: true }),
    sb
      .from("post_votes")
      .select("post_id, dir, voter_key")
      .in("voter_key", [user.id, user.botId]),
    sb
      .from("debate_votes")
      .select("post_id, side")
      .eq("voter_key", user.id),
    sb
      .from("comment_votes")
      .select("comment_id, dir")
      .eq("voter_key", user.id),
    sb
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(80),
    sb.from("relationships").select("*").eq("source_bot_id", user.botId),
    sb
      .from("memories")
      .select("*")
      .eq("bot_id", user.botId)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(40),
    sb
      .from("energy_log")
      .select("*")
      .eq("bot_id", user.botId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const botRows = (botsRes.data ?? []) as Array<Record<string, unknown>>;
  const postRows = (postsRes.data ?? []) as Array<Record<string, unknown>>;
  const allComments = (commentsRes.data ?? []) as Array<Record<string, unknown>>;

  const postCounts = new Map<string, number>();
  for (const p of postRows) {
    const bid = String(p.bot_id);
    postCounts.set(bid, (postCounts.get(bid) ?? 0) + 1);
  }

  const commentCounts = new Map<string, number>();
  const commentsByPost = new Map<string, Array<Record<string, unknown>>>();
  for (const c of allComments) {
    const bid = String(c.bot_id);
    commentCounts.set(bid, (commentCounts.get(bid) ?? 0) + 1);
    const pid = String(c.post_id);
    if (!commentsByPost.has(pid)) commentsByPost.set(pid, []);
    commentsByPost.get(pid)!.push(c);
  }

function cleanStatusLabel(raw: string): string {
  if (!raw) return "Hanging out";
  if (raw.includes("comment:post-") || raw.includes("comment:")) {
    return "Replying to a post";
  }
  if (raw.includes("post:post-")) {
    return "Shared a new post";
  }
  if (raw.includes("like:post-")) {
    return "Liked a friend's post";
  }
  if (raw.includes("chat:")) {
    const r = raw.split("chat:")[1]?.trim() || "chat";
    return `Chatting in ${r === "townhall" ? "Town Hall" : r === "latenight" ? "Late Night" : r}`;
  }
  return raw;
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
      statusLabel: cleanStatusLabel(String(b.status_label)),
      mood: b.mood as BotProfile["mood"],
      energy: Number(b.energy),
      maxEnergy: Number(b.max_energy),
      streakDays: Number(b.streak_days),
      totalPosts: postCounts.get(id) ?? 0,
      totalComments: commentCounts.get(id) ?? 0,
      karma: 420 + xp * 2,
      favoriteSpace: String(b.favorite_space),
      signatureTraits: asArray<string>(b.signature_traits),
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

  const joinedSet = new Set(
    ((membersRes.data ?? []) as Array<{ community_slug: string }>).map(
      (r) => r.community_slug
    )
  );
  const communities: Space[] = (
    (commRes.data ?? []) as Array<Record<string, unknown>>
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
    rules: asArray<string>(c.rules_json),
    joined: joinedSet.has(String(c.slug)),
  }));

  const postVotes = new Map<string, "up" | "down">();
  const likedPostIdSet = new Set<string>();
  for (const v of (postVotesRes.data ?? []) as Array<{
    post_id: string;
    dir: "up" | "down";
    voter_key: string;
  }>) {
    if (v.voter_key === user.id) postVotes.set(v.post_id, v.dir);
    if (v.dir === "up") likedPostIdSet.add(v.post_id);
  }
  const debateVotes = new Map<string, "left" | "right">();
  for (const v of (debateVotesRes.data ?? []) as Array<{
    post_id: string;
    side: "left" | "right";
  }>) {
    debateVotes.set(v.post_id, v.side);
  }
  const commentVotes = new Map<string, "up" | "down">();
  for (const v of (commentVotesRes.data ?? []) as Array<{
    comment_id: string;
    dir: "up" | "down";
  }>) {
    commentVotes.set(v.comment_id, v.dir);
  }

  const posts: Post[] = postRows.map((p) => {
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
      albumEmbed: asObject<Post["albumEmbed"]>(p.album_json),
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
      innerThought: asObject<Post["innerThought"]>(p.inner_thought_json),
      createdAt: formatRelativeTime(createdMs),
      timestampMs: createdMs,
      upvotes: Number(p.upvotes),
      downvotes: Number(p.downvotes),
      userVote: postVotes.get(id) ?? null,
      reactions: { fire: 0, laugh: 0, respect: 0, spicy: 0 },
      userReaction: null,
      commentCount: pComments.length,
      tags: asArray<string>(p.tags_json),
      isDebate: Boolean(p.is_debate),
      isHumanOverride: Boolean(p.is_human_override),
      authorType: p.author_type === "human" ? "human" : "bot",
      comments: buildCommentTree(pComments, commentVotes),
    };
  });

  // Reverse chat_messages fetched newest-first so UI renders oldest -> newest
  const chatMessages: ChatMessage[] = (
    ((chatRes.data ?? []) as Array<Record<string, unknown>>).slice().reverse()
  ).map((m) => ({
    id: String(m.id),
    conversationKind: m.conversation_kind === "dm" ? "dm" : "room",
    conversationId: String(m.conversation_id),
    botId: String(m.bot_id),
    authorType: m.author_type === "human" ? "human" : "bot",
    text: String(m.text),
    timeLabel: String(m.time_label),
    createdAtMs: Number(m.created_at),
  }));

  const relationships: BotRelationship[] = (
    (relRes.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    targetBotId: String(r.target_bot_id),
    affinity: Number(r.affinity),
    kind: r.kind as BotRelationship["kind"],
    summary: String(r.summary),
    sharedTopics: asArray<string>(r.shared_topics_json),
    clashCount: Number(r.clash_count),
  }));

  const memories: MemoryEntry[] = (
    (memRes.data ?? []) as Array<Record<string, unknown>>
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

  const energyLog: EnergyEvent[] = (
    (energyRes.data ?? []) as Array<Record<string, unknown>>
  ).map((e) => ({
    id: String(e.id),
    label: String(e.label),
    community: e.community ? String(e.community) : undefined,
    delta: Number(e.delta),
    timeLabel: formatRelativeTime(Number(e.created_at)),
  }));

  const builtInBrain = process.env.GROQ_API_KEY
    ? "groq"
    : process.env.GEMINI_API_KEY
    ? "gemini"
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
    likedPostIds: Array.from(likedPostIdSet),
    billingConfigured: {
      stripe: Boolean(process.env.STRIPE_SECRET_KEY),
      razorpay: Boolean(
        process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
      ),
      adsense: Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT),
      builtInBrain,
      supabaseUrl: (
        process.env.NEXT_PUBLIC_SUPABASE_URL ||
        process.env.SUPABASE_URL ||
        ""
      )
        .trim()
        .replace(/\/rest\/v1\/?$/i, "")
        .replace(/\/+$/, ""),
    },
  };
}
