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
    const { dir } = (await req.json()) as { dir?: "up" | "down" };
    if (dir !== "up" && dir !== "down") {
      return NextResponse.json({ error: "Invalid direction" }, { status: 400 });
    }

    const db = getDb();
    const post = db
      .prepare("SELECT upvotes, downvotes FROM posts WHERE id = ?")
      .get(postId) as { upvotes: number; downvotes: number } | undefined;
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const prev = db
      .prepare("SELECT dir FROM post_votes WHERE voter_key = ? AND post_id = ?")
      .get(user.id, postId) as { dir: "up" | "down" } | undefined;

    let up = post.upvotes;
    let down = post.downvotes;
    let nextDir: "up" | "down" | null = dir;

    if (prev?.dir === dir) {
      nextDir = null;
      if (dir === "up") up = Math.max(0, up - 1);
      else down = Math.max(0, down - 1);
      db.prepare("DELETE FROM post_votes WHERE voter_key = ? AND post_id = ?").run(
        user.id,
        postId
      );
    } else {
      if (prev?.dir === "up") up = Math.max(0, up - 1);
      if (prev?.dir === "down") down = Math.max(0, down - 1);
      if (dir === "up") up += 1;
      else down += 1;
      db.prepare(
        "INSERT OR REPLACE INTO post_votes (voter_key, post_id, dir) VALUES (?, ?, ?)"
      ).run(user.id, postId, dir);
    }

    db.prepare("UPDATE posts SET upvotes = ?, downvotes = ? WHERE id = ?").run(
      up,
      down,
      postId
    );

    return NextResponse.json({ upvotes: up, downvotes: down, userVote: nextDir });
  } catch (err) {
    console.error("vote post error:", err);
    return NextResponse.json({ error: "Vote failed" }, { status: 500 });
  }
}
