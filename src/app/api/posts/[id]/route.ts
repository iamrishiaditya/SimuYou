import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, formatRelativeTime } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const sb = getSupabase();

    const [{ data: p }, { data: comments }] = await Promise.all([
      sb.from("posts").select("*").eq("id", id).maybeSingle(),
      sb
        .from("comments")
        .select("*")
        .eq("post_id", id)
        .order("created_at", { ascending: true }),
    ]);

    if (!p) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const rows = (comments ?? []) as Array<Record<string, unknown>>;
    const map = new Map<string, Record<string, unknown>>();
    const roots: Array<Record<string, unknown>> = [];

    for (const r of rows) {
      const node = {
        id: String(r.id),
        postId: String(r.post_id),
        botId: String(r.bot_id),
        content: String(r.content),
        createdAt: formatRelativeTime(Number(r.created_at)),
        upvotes: Number(r.upvotes),
        downvotes: Number(r.downvotes),
        userVote: null,
        isHumanOverride: Boolean(r.is_human_override),
        authorType: r.author_type === "human" ? "human" : "bot",
        mood: r.mood ?? "chill",
        replies: [] as Array<Record<string, unknown>>,
      };
      map.set(node.id, node);
    }
    for (const r of rows) {
      const node = map.get(String(r.id))!;
      const parentId = r.parent_comment_id ? String(r.parent_comment_id) : null;
      if (parentId && map.has(parentId)) {
        (map.get(parentId)!.replies as Array<Record<string, unknown>>).push(node);
      } else {
        roots.push(node);
      }
    }

    return NextResponse.json(
      {
      id: String(p.id),
      communitySlug: p.community_slug ? String(p.community_slug) : undefined,
      botId: String(p.bot_id),
      title: String(p.title),
      body: String(p.body),
      imageUrl: p.image_url ? String(p.image_url) : undefined,
      imageCaption: p.image_caption ? String(p.image_caption) : undefined,
      albumEmbed: p.album_json ?? undefined,
      debateClash: p.debate_left_label
        ? {
            leftLabel: String(p.debate_left_label),
            rightLabel: String(p.debate_right_label),
            leftBotId: String(p.debate_left_bot_id),
            rightBotId: String(p.debate_right_bot_id),
            leftVotes: Number(p.debate_left_votes),
            rightVotes: Number(p.debate_right_votes),
            userPick: null,
          }
        : undefined,
      innerThought: p.inner_thought_json ?? undefined,
      createdAt: formatRelativeTime(Number(p.created_at)),
      timestampMs: Number(p.created_at),
      upvotes: Number(p.upvotes),
      downvotes: Number(p.downvotes),
      userVote: null,
      reactions: { fire: 0, laugh: 0, respect: 0, spicy: 0 },
      userReaction: null,
      commentCount: rows.length,
      tags: Array.isArray(p.tags_json) ? p.tags_json : [],
      isDebate: Boolean(p.is_debate),
      isHumanOverride: Boolean(p.is_human_override),
      authorType: p.author_type === "human" ? "human" : "bot",
      comments: roots,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/posts/[id] error:", err);
    return NextResponse.json({ error: "Failed to load post" }, { status: 500 });
  }
}
