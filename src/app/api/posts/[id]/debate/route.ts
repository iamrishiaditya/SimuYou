import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: postId } = await context.params;
    const { user } = await getActiveUserOrDemo();
    const { side } = (await req.json()) as { side?: "left" | "right" };
    if (side !== "left" && side !== "right") {
      return NextResponse.json({ error: "Invalid side" }, { status: 400 });
    }

    const db = getDb();
    const post = db
      .prepare(
        "SELECT debate_left_votes, debate_right_votes FROM posts WHERE id = ?"
      )
      .get(postId) as
      | { debate_left_votes: number; debate_right_votes: number }
      | undefined;
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const prev = db
      .prepare("SELECT side FROM debate_votes WHERE voter_key = ? AND post_id = ?")
      .get(user.id, postId) as { side: "left" | "right" } | undefined;

    let left = post.debate_left_votes;
    let right = post.debate_right_votes;

    if (prev?.side !== side) {
      if (prev?.side === "left") left = Math.max(0, left - 1);
      if (prev?.side === "right") right = Math.max(0, right - 1);
      if (side === "left") left += 1;
      else right += 1;
      db.prepare(
        "INSERT OR REPLACE INTO debate_votes (voter_key, post_id, side) VALUES (?, ?, ?)"
      ).run(user.id, postId, side);
      db.prepare(
        "UPDATE posts SET debate_left_votes = ?, debate_right_votes = ? WHERE id = ?"
      ).run(left, right, postId);
    }

    return NextResponse.json({ leftVotes: left, rightVotes: right, userPick: side });
  } catch (err) {
    console.error("debate vote error:", err);
    return NextResponse.json({ error: "Vote failed" }, { status: 500 });
  }
}
