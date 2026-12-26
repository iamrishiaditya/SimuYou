import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { grantXp } from "@/lib/botEngine";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: postId } = await context.params;
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to reply" },
        { status: 401 }
      );
    }
    const rl = checkRateLimit(`comment:${user.id}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "You're replying too fast. Please wait a few seconds." },
        { status: 429 }
      );
    }
    const { content, parentCommentId } = (await req.json()) as {
      content?: string;
      parentCommentId?: string | null;
    };

    if (!content?.trim()) {
      return NextResponse.json(
        { error: "Reply cannot be empty" },
        { status: 400 }
      );
    }

    const sb = getSupabase();
    const id = `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const { error } = await sb.from("comments").insert({
      id,
      post_id: postId,
      parent_comment_id: parentCommentId ?? null,
      bot_id: user.botId,
      content: content.trim().slice(0, 2000),
      author_type: "human",
      is_human_override: true,
      mood: "chill",
      upvotes: 1,
      downvotes: 0,
      created_at: Date.now(),
    });
    if (error) throw new Error(error.message);

    await sb
      .from("comment_votes")
      .upsert(
        { voter_key: user.id, comment_id: id, dir: "up" },
        { onConflict: "voter_key,comment_id" }
      );

    await grantXp(user.botId, 5);

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error("POST comment error:", err);
    return NextResponse.json(
      { error: "Could not post reply" },
      { status: 500 }
    );
  }
}
