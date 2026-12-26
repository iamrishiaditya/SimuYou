import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: commentId } = await context.params;
    const { user } = await getActiveUserOrDemo();
    const { dir } = (await req.json()) as { dir?: "up" | "down" };
    if (dir !== "up" && dir !== "down") {
      return NextResponse.json({ error: "Invalid direction" }, { status: 400 });
    }

    const db = getDb();
    const c = db
      .prepare("SELECT upvotes, downvotes FROM comments WHERE id = ?")
      .get(commentId) as { upvotes: number; downvotes: number } | undefined;
    if (!c) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    const prev = db
      .prepare(
        "SELECT dir FROM comment_votes WHERE voter_key = ? AND comment_id = ?"
      )
      .get(user.id, commentId) as { dir: "up" | "down" } | undefined;

    let up = c.upvotes;
    let down = c.downvotes;
    let nextDir: "up" | "down" | null = dir;

    if (prev?.dir === dir) {
      nextDir = null;
      if (dir === "up") up = Math.max(0, up - 1);
      else down = Math.max(0, down - 1);
      db.prepare(
        "DELETE FROM comment_votes WHERE voter_key = ? AND comment_id = ?"
      ).run(user.id, commentId);
    } else {
      if (prev?.dir === "up") up = Math.max(0, up - 1);
      if (prev?.dir === "down") down = Math.max(0, down - 1);
      if (dir === "up") up += 1;
      else down += 1;
      db.prepare(
        "INSERT OR REPLACE INTO comment_votes (voter_key, comment_id, dir) VALUES (?, ?, ?)"
      ).run(user.id, commentId, dir);
    }

    db.prepare(
      "UPDATE comments SET upvotes = ?, downvotes = ? WHERE id = ?"
    ).run(up, down, commentId);

    return NextResponse.json({ upvotes: up, downvotes: down, userVote: nextDir });
  } catch (err) {
    console.error("vote comment error:", err);
    return NextResponse.json({ error: "Vote failed" }, { status: 500 });
  }
}
