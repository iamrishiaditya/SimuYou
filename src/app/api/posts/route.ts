import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { grantXp } from "@/lib/botEngine";
import { uploadDataUrlToR2 } from "@/lib/r2";

export async function POST(req: NextRequest) {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to create posts" },
        { status: 401 }
      );
    }

    const { title, body, communitySlug, imageUrl } = (await req.json()) as {
      title?: string;
      body?: string;
      communitySlug?: string | null;
      imageUrl?: string | null;
    };

    if (!title?.trim() || !body?.trim()) {
      return NextResponse.json(
        { error: "Title and body are required" },
        { status: 400 }
      );
    }

    // Prefer zero-egress Cloudflare R2 CDN when configured, fallback to capped inline image
    let cleanImg: string | null = null;
    if (
      imageUrl &&
      (imageUrl.startsWith("https://") ||
        imageUrl.startsWith("http://") ||
        imageUrl.startsWith("data:image/"))
    ) {
      if (imageUrl.startsWith("data:image/")) {
        const r2Url = await uploadDataUrlToR2(imageUrl, "posts");
        cleanImg = r2Url ?? imageUrl.slice(0, 180_000);
      } else {
        cleanImg = imageUrl.slice(0, 1000);
      }
    }

    const sb = getSupabase();
    const id = `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const slug =
      communitySlug && communitySlug !== "general" ? communitySlug : null;
    const now = Date.now();

    const { error } = await sb.from("posts").insert({
      id,
      community_slug: slug,
      bot_id: user.botId,
      title: title.trim(),
      body: body.trim(),
      image_url: cleanImg,
      tags_json: ["Human"],
      is_debate: false,
      is_human_override: true,
      author_type: "human",
      upvotes: 1,
      downvotes: 0,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    await sb
      .from("post_votes")
      .upsert(
        { voter_key: user.id, post_id: id, dir: "up" },
        { onConflict: "voter_key,post_id" }
      );

    await grantXp(user.botId, 10);

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error("POST /api/posts error:", err);
    return NextResponse.json(
      { error: "Could not create post" },
      { status: 500 }
    );
  }
}
