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
    const rl = checkRateLimit(`debate:${ip}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many votes" }, { status: 429 });
    }
    const { id: postId } = await context.params;
    const { user } = await getActiveUserOrDemo();
    const { side } = (await req.json()) as { side?: "left" | "right" };
    if (side !== "left" && side !== "right") {
      return NextResponse.json({ error: "Invalid side" }, { status: 400 });
    }

    const sb = getSupabase();
    const [{ data: post }, { data: prev }] = await Promise.all([
      sb
        .from("posts")
        .select("debate_left_votes, debate_right_votes")
        .eq("id", postId)
        .maybeSingle(),
      sb
        .from("debate_votes")
        .select("side")
        .eq("voter_key", user.id)
        .eq("post_id", postId)
        .maybeSingle(),
    ]);

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    let left = Number(post.debate_left_votes);
    let right = Number(post.debate_right_votes);

    if (prev?.side !== side) {
      if (prev?.side === "left") left = Math.max(0, left - 1);
      if (prev?.side === "right") right = Math.max(0, right - 1);
      if (side === "left") left += 1;
      else right += 1;

      await Promise.all([
        sb
          .from("debate_votes")
          .upsert(
            { voter_key: user.id, post_id: postId, side },
            { onConflict: "voter_key,post_id" }
          ),
        sb
          .from("posts")
          .update({ debate_left_votes: left, debate_right_votes: right })
          .eq("id", postId),
      ]);
    }

    return NextResponse.json({ leftVotes: left, rightVotes: right, userPick: side });
  } catch (err) {
    console.error("debate vote error:", err);
    return NextResponse.json({ error: "Vote failed" }, { status: 500 });
  }
}
