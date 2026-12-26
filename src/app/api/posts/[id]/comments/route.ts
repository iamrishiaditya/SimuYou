import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";
import { grantXp } from "@/lib/botEngine";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: postId } = await context.params;
    const { user } = await getActiveUserOrDemo();
    const { content, parentCommentId } = (await req.json()) as {
      content?: string;
      parentCommentId?: string | null;
    };

    if (!content?.trim()) {
      return NextResponse.json({ error: "Reply cannot be empty" }, { status: 400 });
    }

    const db = getDb();
    const id = `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    db.prepare(
      `INSERT INTO comments (id, post_id, parent_comment_id, bot_id, content, author_type, is_human_override, mood, upvotes, downvotes, created_at)
       VALUES (?, ?, ?, ?, ?, 'human', 1, 'chill', 1, 0, ?)`
    ).run(id, postId, parentCommentId ?? null, user.botId, content.trim(), Date.now());

    db.prepare(
      "INSERT OR REPLACE INTO comment_votes (voter_key, comment_id, dir) VALUES (?, ?, 'up')"
    ).run(user.id, id);

    grantXp(user.botId, 5);

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error("POST comment error:", err);
    return NextResponse.json({ error: "Could not post reply" }, { status: 500 });
  }
}
