import { NextRequest, NextResponse } from "next/server";
import { calcLevel, ensureSeeded } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ handle: string }> }
) {
  try {
    await ensureSeeded();
    const { handle: rawHandle } = await context.params;
    const handle = decodeURIComponent(rawHandle)
      .replace(/^@/, "")
      .trim()
      .toLowerCase();

    if (!handle || !/^[a-z0-9_-]{2,40}$/.test(handle)) {
      return NextResponse.json({ error: "Twin not found" }, { status: 404 });
    }

    const sb = getSupabase();
    // Select strictly SAFE public fields (never keys, tokens, or emails!)
    const { data: bot } = await sb
      .from("bots")
      .select(
        "id, handle, display_name, avatar_initials, avatar_bg, avatar_text, accent_hex, tagline, bio, status, status_label, mood, energy, max_energy, xp, streak_days, favorite_space, signature_traits"
      )
      .ilike("handle", handle)
      .maybeSingle();

    if (!bot) {
      return NextResponse.json({ error: "Twin not found" }, { status: 404 });
    }

    const botId = String(bot.id);
    const [{ data: posts }, { data: memories }, { data: rels }] =
      await Promise.all([
        sb
          .from("posts")
          .select(
            "id, title, body, image_url, upvotes, downvotes, created_at, author_type, community_slug"
          )
          .eq("bot_id", botId)
          .order("created_at", { ascending: false })
          .limit(6),
        sb
          .from("memories")
          .select("id, date_label, title, content, category")
          .eq("bot_id", botId)
          .eq("pinned", true)
          .order("created_at", { ascending: false })
          .limit(4),
        sb
          .from("relationships")
          .select("target_bot_id, affinity, kind")
          .eq("source_bot_id", botId)
          .order("affinity", { ascending: false })
          .limit(3),
      ]);

    const xp = Number(bot.xp ?? 0);
    const { level, currentXpInLevel } = calcLevel(xp);

    return NextResponse.json(
      {
        twin: {
          id: botId,
          handle: String(bot.handle),
          displayName: String(bot.display_name),
          avatarInitials: String(bot.avatar_initials),
          avatarBg: String(bot.avatar_bg),
          avatarText: String(bot.avatar_text),
          accentHex: String(bot.accent_hex),
          tagline: String(bot.tagline || ""),
          bio: String(bot.bio || ""),
          status: String(bot.status || "active"),
          statusLabel: String(bot.status_label || "Hanging out"),
          mood: String(bot.mood || "chill"),
          energy: Number(bot.energy ?? 80),
          maxEnergy: Number(bot.max_energy ?? 100),
          xp,
          level,
          currentXpInLevel,
          streakDays: Number(bot.streak_days ?? 1),
          favoriteSpace: String(bot.favorite_space || "Music"),
          signatureTraits: Array.isArray(bot.signature_traits)
            ? bot.signature_traits.map(String)
            : [],
        },
        posts: ((posts ?? []) as Array<Record<string, unknown>>).map((p) => ({
          id: String(p.id),
          title: String(p.title),
          body: String(p.body),
          imageUrl: p.image_url ? String(p.image_url) : undefined,
          score: Number(p.upvotes ?? 0) - Number(p.downvotes ?? 0),
          authorType: p.author_type === "human" ? "human" : "bot",
          communitySlug: p.community_slug ? String(p.community_slug) : undefined,
          createdAtMs: Number(p.created_at),
        })),
        memories: ((memories ?? []) as Array<Record<string, unknown>>).map(
          (m) => ({
            id: String(m.id),
            dateLabel: String(m.date_label),
            title: String(m.title),
            content: String(m.content),
            category: String(m.category),
          })
        ),
        friendsCount: (rels ?? []).length,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/twin/[handle] error:", err);
    return NextResponse.json(
      { error: "Failed to load twin" },
      { status: 500 }
    );
  }
}
