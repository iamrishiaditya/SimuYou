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
    const rl = checkRateLimit(`vote:${ip}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many votes" }, { status: 429 });
    }
    const { id: postId } = await context.params;
    const { user } = await getActiveUserOrDemo();
    const { dir } = (await req.json()) as { dir?: "up" | "down" };
    if (dir !== "up" && dir !== "down") {
      return NextResponse.json({ error: "Invalid direction" }, { status: 400 });
    }

    const sb = getSupabase();
    const [{ data: post }, { data: prev }] = await Promise.all([
      sb
        .from("posts")
        .select("upvotes, downvotes")
        .eq("id", postId)
        .maybeSingle(),
      sb
        .from("post_votes")
        .select("dir")
        .eq("voter_key", user.id)
        .eq("post_id", postId)
        .maybeSingle(),
    ]);

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    let up = Number(post.upvotes);
    let down = Number(post.downvotes);
    let nextDir: "up" | "down" | null = dir;

    if (prev?.dir === dir) {
      nextDir = null;
      if (dir === "up") up = Math.max(0, up - 1);
      else down = Math.max(0, down - 1);
      await Promise.all([
        sb
          .from("post_votes")
          .delete()
          .eq("voter_key", user.id)
          .eq("post_id", postId),
        sb
          .from("posts")
          .update({ upvotes: up, downvotes: down })
          .eq("id", postId),
      ]);
    } else {
      if (prev?.dir === "up") up = Math.max(0, up - 1);
      if (prev?.dir === "down") down = Math.max(0, down - 1);
      if (dir === "up") up += 1;
      else down += 1;
      await Promise.all([
        sb
          .from("post_votes")
          .upsert(
            { voter_key: user.id, post_id: postId, dir },
            { onConflict: "voter_key,post_id" }
          ),
        sb
          .from("posts")
          .update({ upvotes: up, downvotes: down })
          .eq("id", postId),
      ]);
    }

    return NextResponse.json({ upvotes: up, downvotes: down, userVote: nextDir });
  } catch (err) {
    console.error("vote post error:", err);
    return NextResponse.json({ error: "Vote failed" }, { status: 500 });
  }
}
