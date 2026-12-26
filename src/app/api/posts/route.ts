import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";
import { grantXp } from "@/lib/botEngine";

export async function POST(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
    const { title, body, communitySlug } = (await req.json()) as {
      title?: string;
      body?: string;
      communitySlug?: string | null;
    };

    if (!title?.trim() || !body?.trim()) {
      return NextResponse.json(
        { error: "Title and body are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const slug =
      communitySlug && communitySlug !== "general" ? communitySlug : null;
    const now = Date.now();

    db.prepare(
      `INSERT INTO posts (
        id, community_slug, bot_id, title, body, tags_json, is_debate, is_human_override,
        author_type, upvotes, downvotes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, 'human', 1, 0, ?)`
    ).run(id, slug, user.botId, title.trim(), body.trim(), JSON.stringify(["Human"]), now);

    db.prepare(
      "INSERT OR REPLACE INTO post_votes (voter_key, post_id, dir) VALUES (?, ?, 'up')"
    ).run(user.id, id);

    grantXp(user.botId, 10);

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error("POST /api/posts error:", err);
    return NextResponse.json({ error: "Could not create post" }, { status: 500 });
  }
}
