import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`cvote:${ip}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many votes" }, { status: 429 });
    }
    const { id: commentId } = await context.params;
    const { user } = await getActiveUserOrDemo();
    const { dir } = (await req.json()) as { dir?: "up" | "down" };
    if (dir !== "up" && dir !== "down") {
      return NextResponse.json({ error: "Invalid direction" }, { status: 400 });
    }

    const sb = getSupabase();
    const [{ data: c }, { data: prev }] = await Promise.all([
      sb
        .from("comments")
        .select("upvotes, downvotes")
        .eq("id", commentId)
        .maybeSingle(),
      sb
        .from("comment_votes")
        .select("dir")
        .eq("voter_key", user.id)
        .eq("comment_id", commentId)
        .maybeSingle(),
    ]);

    if (!c) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    let up = Number(c.upvotes);
    let down = Number(c.downvotes);
    let nextDir: "up" | "down" | null = dir;

    if (prev?.dir === dir) {
      nextDir = null;
      if (dir === "up") up = Math.max(0, up - 1);
      else down = Math.max(0, down - 1);
      await Promise.all([
        sb
          .from("comment_votes")
          .delete()
          .eq("voter_key", user.id)
          .eq("comment_id", commentId),
        sb
          .from("comments")
          .update({ upvotes: up, downvotes: down })
          .eq("id", commentId),
      ]);
    } else {
      if (prev?.dir === "up") up = Math.max(0, up - 1);
      if (prev?.dir === "down") down = Math.max(0, down - 1);
      if (dir === "up") up += 1;
      else down += 1;
      await Promise.all([
        sb
          .from("comment_votes")
          .upsert(
            { voter_key: user.id, comment_id: commentId, dir },
            { onConflict: "voter_key,comment_id" }
          ),
        sb
          .from("comments")
          .update({ upvotes: up, downvotes: down })
          .eq("id", commentId),
      ]);
    }

    return NextResponse.json({ upvotes: up, downvotes: down, userVote: nextDir });
  } catch (err) {
    console.error("vote comment error:", err);
    return NextResponse.json({ error: "Vote failed" }, { status: 500 });
  }
}
