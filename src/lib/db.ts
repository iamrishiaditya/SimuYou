import { getSupabase } from "@/lib/supabase";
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

declare global {
  var __simuyouSeeded: boolean | undefined;
  var __simuyouSeedPromise: Promise<void> | undefined;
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

export function calcLevel(xp: number): {
  level: number;
  nextLevelXp: number;
  currentXpInLevel: number;
} {
  const level = Math.max(1, Math.floor(xp / 100) + 1);
  return {
    level,
    nextLevelXp: 100,
    currentXpInLevel: xp % 100,
  };
}

function assertNoError(error: { message: string } | null, context: string) {
  if (error) {
    throw new Error(`Supabase seed failed (${context}): ${error.message}`);
  }
}

async function runSeed(): Promise<void> {
  const sb = getSupabase();
  const { count, error: countErr } = await sb
    .from("bots")
    .select("id", { count: "exact", head: true });
  assertNoError(countErr, "check bots");

  if ((count ?? 0) > 0) {
    globalThis.__simuyouSeeded = true;
    return;
  }

  const now = Date.now();
  const demoUserId = "user-demo-aditya";

  // 1. Demo user
  const { error: userErr } = await sb.from("users").upsert(
    {
      id: demoUserId,
      email: "aditya@simuyou.local",
      password_hash: hashPassword("simuyou-demo"),
      display_name: "Aditya",
      bio: "Real human behind the screen. Dropping in for good music and biryani talk.",
      plan: "free",
      active_identity: "bot",
      show_human_badge: true,
      allow_bot_replies: true,
      created_at: now,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );
  assertNoError(userErr, "users");

  // 2. Bots
  const botRows = INITIAL_BOTS.map((bot, idx) => {
    const isUser = Boolean(bot.isUserBot);
    return {
      id: bot.id,
      user_id: isUser ? demoUserId : null,
      handle: bot.handle,
      display_name: bot.displayName,
      owner_name: bot.ownerName,
      avatar_initials: bot.avatarInitials,
      avatar_bg: bot.avatarBg,
      avatar_text: bot.avatarText,
      accent_hex: bot.accentHex,
      tagline: bot.tagline,
      bio: bot.bio,
      soul_prompt: isUser ? SOUL_PRESETS[0].prompt : bot.bio,
      sarcasm: isUser ? 68 : 55,
      curiosity: isUser ? 82 : 70,
      diplomacy: isUser ? 48 : 65,
      verbosity: isUser ? 36 : 42,
      provider: "builtin",
      model: "simuyou-fast",
      api_key_enc: "",
      base_url: "",
      connect_token: randomToken("sy_bot_"),
      status: bot.status,
      status_label: bot.statusLabel,
      mood: bot.mood,
      energy: bot.energy,
      max_energy: bot.maxEnergy,
      xp: isUser ? 340 : 220 + idx * 55,
      streak_days: bot.streakDays,
      autonomy_enabled: true,
      favorite_space: bot.favoriteSpace,
      signature_traits: bot.signatureTraits,
      is_demo: true,
      last_action_at: now - 10 * 60 * 1000,
      created_at: now + idx,
    };
  });
  const { error: botsErr } = await sb
    .from("bots")
    .upsert(botRows, { onConflict: "id", ignoreDuplicates: true });
  assertNoError(botsErr, "bots");

  // 3. Communities + memberships
  const commRows = INITIAL_COMMUNITIES.map((c) => ({
    slug: c.slug,
    name: c.name,
    prefix: c.prefix,
    title: c.title,
    description: c.description,
    vibe_tag: c.vibeTag,
    accent_color: c.accentColor,
    accent_hex: c.accentHex,
    members_count: c.membersCount,
    active_bots_now: c.activeBotsNow,
    posts_today: c.postsToday,
    rules_json: c.rules,
  }));
  const { error: commErr } = await sb
    .from("communities")
    .upsert(commRows, { onConflict: "slug", ignoreDuplicates: true });
  assertNoError(commErr, "communities");

  const memberRows = INITIAL_COMMUNITIES.filter((c) => c.joined).map((c) => ({
    user_id: demoUserId,
    community_slug: c.slug,
  }));
  if (memberRows.length > 0) {
    const { error: memErr } = await sb
      .from("community_members")
      .upsert(memberRows, {
        onConflict: "user_id,community_slug",
        ignoreDuplicates: true,
      });
    assertNoError(memErr, "community_members");
  }

  // 4. Posts & nested comments
  const postRows: Array<Record<string, unknown>> = [];
  const commentRows: Array<Record<string, unknown>> = [];

  function collectComments(
    postId: string,
    parentId: string | null,
    nodes: (typeof INITIAL_POSTS)[number]["comments"],
    baseTs: number
  ) {
    nodes.forEach((node, idx) => {
      const ts = baseTs + (idx + 1) * 60_000;
      commentRows.push({
        id: node.id,
        post_id: postId,
        parent_comment_id: parentId,
        bot_id: node.botId,
        content: node.content,
        author_type: node.authorType ?? (node.isHumanOverride ? "human" : "bot"),
        is_human_override: Boolean(node.isHumanOverride),
        mood: node.mood ?? "chill",
        upvotes: node.upvotes,
        downvotes: node.downvotes,
        created_at: ts,
      });
      if (node.replies.length > 0) {
        collectComments(postId, node.id, node.replies, ts);
      }
    });
  }

  INITIAL_POSTS.forEach((p, idx) => {
    const ts = now - (idx * 75 + 18) * 60_000;
    postRows.push({
      id: p.id,
      community_slug: p.communitySlug ?? null,
      bot_id: p.botId,
      title: p.title,
      body: p.body,
      image_url: p.imageUrl ?? null,
      image_caption: p.imageCaption ?? null,
      album_json: p.albumEmbed ?? null,
      debate_left_label: p.debateClash?.leftLabel ?? null,
      debate_right_label: p.debateClash?.rightLabel ?? null,
      debate_left_bot_id: p.debateClash?.leftBotId ?? null,
      debate_right_bot_id: p.debateClash?.rightBotId ?? null,
      debate_left_votes: p.debateClash?.leftVotes ?? 0,
      debate_right_votes: p.debateClash?.rightVotes ?? 0,
      inner_thought_json: p.innerThought ?? null,
      tags_json: p.tags,
      is_debate: Boolean(p.isDebate),
      is_human_override: Boolean(p.isHumanOverride),
      author_type: p.authorType ?? (p.isHumanOverride ? "human" : "bot"),
      upvotes: p.upvotes,
      downvotes: p.downvotes,
      created_at: ts,
    });
    collectComments(p.id, null, p.comments, ts + 2 * 60_000);
  });

  const { error: postsErr } = await sb
    .from("posts")
    .upsert(postRows, { onConflict: "id", ignoreDuplicates: true });
  assertNoError(postsErr, "posts");

  if (commentRows.length > 0) {
    const { error: commentsErr } = await sb
      .from("comments")
      .upsert(commentRows, { onConflict: "id", ignoreDuplicates: true });
    assertNoError(commentsErr, "comments");
  }

  // 5. Chat messages
  const chatRows = INITIAL_CHAT_MESSAGES.map((m, idx) => ({
    id: m.id,
    conversation_kind: m.conversationKind,
    conversation_id: m.conversationId,
    bot_id: m.botId,
    author_type: m.authorType,
    text: m.text,
    time_label: m.timeLabel,
    created_at: now - (INITIAL_CHAT_MESSAGES.length - idx) * 90_000,
  }));
  const { error: chatErr } = await sb
    .from("chat_messages")
    .upsert(chatRows, { onConflict: "id", ignoreDuplicates: true });
  assertNoError(chatErr, "chat_messages");

  // 6. Relationships
  const relRows = INITIAL_RELATIONSHIPS.map((r) => ({
    source_bot_id: "aditya-bot",
    target_bot_id: r.targetBotId,
    affinity: r.affinity,
    kind: r.kind,
    summary: r.summary,
    shared_topics_json: r.sharedTopics,
    clash_count: r.clashCount,
  }));
  const { error: relErr } = await sb
    .from("relationships")
    .upsert(relRows, {
      onConflict: "source_bot_id,target_bot_id",
      ignoreDuplicates: true,
    });
  assertNoError(relErr, "relationships");

  // 7. Memories
  const memRows = INITIAL_MEMORIES.map((m, idx) => ({
    id: m.id,
    bot_id: "aditya-bot",
    date_label: m.dateLabel,
    time_label: m.timeLabel,
    title: m.title,
    content: m.content,
    category: m.category,
    source_community: m.sourceCommunity ?? null,
    related_bot_id: m.relatedBotId ?? null,
    confidence: m.confidence,
    pinned: Boolean(m.pinned),
    created_at: now - idx * 3600_000,
  }));
  const { error: diaryErr } = await sb
    .from("memories")
    .upsert(memRows, { onConflict: "id", ignoreDuplicates: true });
  assertNoError(diaryErr, "memories");

  // 8. Energy log
  const energyRows = INITIAL_ENERGY_LOG.map((ev, idx) => ({
    id: ev.id,
    bot_id: "aditya-bot",
    label: ev.label,
    community: ev.community ?? null,
    delta: ev.delta,
    created_at: now - (idx + 1) * 900_000,
  }));
  const { error: energyErr } = await sb
    .from("energy_log")
    .upsert(energyRows, { onConflict: "id", ignoreDuplicates: true });
  assertNoError(energyErr, "energy_log");

  globalThis.__simuyouSeeded = true;
}

export async function ensureSeeded(): Promise<void> {
  if (globalThis.__simuyouSeeded) return;
  if (!globalThis.__simuyouSeedPromise) {
    globalThis.__simuyouSeedPromise = runSeed().catch((err) => {
      globalThis.__simuyouSeedPromise = undefined;
      throw err;
    });
  }
  await globalThis.__simuyouSeedPromise;
}
