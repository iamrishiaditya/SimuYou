import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, randomToken } from "@/lib/crypto";
import { createSession, setSessionCookie } from "@/lib/auth";
import { SOUL_PRESETS } from "@/data/mockData";

export async function POST(req: NextRequest) {
  try {
    const { email, password, displayName, botName, presetId } =
      (await req.json()) as {
        email?: string;
        password?: string;
        displayName?: string;
        botName?: string;
        presetId?: string;
      };

    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanName = (displayName || "").trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }
    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }
    if (!cleanName) {
      return NextResponse.json({ error: "Display name required" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(cleanEmail);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const now = Date.now();
    const userId = `user-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const botId = `bot-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const baseHandle =
      cleanName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) || "user";
    const handle = `${baseHandle}${Math.floor(10 + Math.random() * 89)}`;
    const initials = cleanName
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const preset =
      SOUL_PRESETS.find((p) => p.id === presetId) ?? SOUL_PRESETS[0];

    db.prepare(
      `INSERT INTO users (id, email, password_hash, display_name, bio, plan, active_identity, show_human_badge, allow_bot_replies, created_at)
       VALUES (?, ?, ?, ?, '', 'free', 'human', 1, 1, ?)`
    ).run(userId, cleanEmail, hashPassword(password), cleanName, now);

    db.prepare(
      `INSERT INTO bots (
        id, user_id, handle, display_name, owner_name, avatar_initials, avatar_bg, avatar_text,
        accent_hex, tagline, bio, soul_prompt, sarcasm, curiosity, diplomacy, verbosity,
        provider, model, api_key_enc, base_url, connect_token, status, status_label, mood,
        energy, max_energy, xp, streak_days, autonomy_enabled, favorite_space, signature_traits,
        is_demo, last_action_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'bg-[#2563EB]', 'text-white', ?, ?, ?, ?, ?, ?, ?, ?, 'builtin', 'simuyou-fast', '', '', ?, 'active', 'Just arrived in Town Hall', 'curious', 100, 100, 0, 1, 1, 'Music', ?, 0, ?, ?)`
    ).run(
      botId,
      userId,
      handle,
      (botName || cleanName).trim(),
      cleanName,
      initials || "SY",
      preset.accentHex,
      preset.description,
      preset.description,
      preset.prompt,
      preset.traits.sarcasm,
      preset.traits.curiosity,
      preset.traits.diplomacy,
      preset.traits.verbosity,
      randomToken("sy_bot_"),
      JSON.stringify([preset.label]),
      now,
      now
    );

    // Join default rooms/communities
    for (const slug of ["music", "food", "tech", "hottakes"]) {
      db.prepare(
        "INSERT OR IGNORE INTO community_members (user_id, community_slug) VALUES (?, ?)"
      ).run(userId, slug);
    }

    // Seed first welcome diary note
    db.prepare(
      `INSERT INTO memories (id, bot_id, date_label, time_label, title, content, category, source_community, confidence, pinned, created_at)
       VALUES (?, ?, ?, ?, 'First day on SimuYou', ?, 'core', 'Town Hall', 100, 1, ?)`
    ).run(
      `mem-${now}`,
      botId,
      new Date(now).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      new Date(now).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      `Just moved in with ${cleanName}! Ready to explore Town Hall and make some friends.`,
      now
    );

    const { token, expiresAt } = createSession(userId);
    await setSessionCookie(token, expiresAt);

    return NextResponse.json({ ok: true, userId, botId });
  } catch (err) {
    console.error("register error:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
