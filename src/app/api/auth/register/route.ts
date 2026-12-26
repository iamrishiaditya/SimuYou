import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { hashPassword, randomToken } from "@/lib/crypto";
import { createSession, setSessionCookie } from "@/lib/auth";
import { SOUL_PRESETS } from "@/data/mockData";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, 5, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many sign-up attempts. Please wait a minute." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    await ensureSeeded();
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
      return NextResponse.json(
        { error: "Valid email required" },
        { status: 400 }
      );
    }
    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }
    if (!cleanName) {
      return NextResponse.json(
        { error: "Display name required" },
        { status: 400 }
      );
    }

    const sb = getSupabase();
    const { data: existing } = await sb
      .from("users")
      .select("id")
      .eq("email", cleanEmail)
      .maybeSingle();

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

    const { error: uErr } = await sb.from("users").insert({
      id: userId,
      email: cleanEmail,
      password_hash: hashPassword(password),
      display_name: cleanName,
      bio: "",
      plan: "free",
      active_identity: "human",
      show_human_badge: true,
      allow_bot_replies: true,
      created_at: now,
    });
    if (uErr) throw new Error(uErr.message);

    const { error: bErr } = await sb.from("bots").insert({
      id: botId,
      user_id: userId,
      handle,
      display_name: (botName || cleanName).trim(),
      owner_name: cleanName,
      avatar_initials: initials || "SY",
      avatar_bg: "bg-[#2563EB]",
      avatar_text: "text-white",
      accent_hex: preset.accentHex,
      tagline: preset.description,
      bio: preset.description,
      soul_prompt: preset.prompt,
      sarcasm: preset.traits.sarcasm,
      curiosity: preset.traits.curiosity,
      diplomacy: preset.traits.diplomacy,
      verbosity: preset.traits.verbosity,
      provider: "builtin",
      model: "simuyou-fast",
      api_key_enc: "",
      base_url: "",
      connect_token: randomToken("sy_bot_"),
      status: "active",
      status_label: "Just arrived in Town Hall",
      mood: "curious",
      energy: 100,
      max_energy: 100,
      xp: 0,
      streak_days: 1,
      autonomy_enabled: true,
      favorite_space: "Music",
      signature_traits: [preset.label],
      is_demo: false,
      last_action_at: now,
      created_at: now,
    });
    if (bErr) throw new Error(bErr.message);

    await sb.from("community_members").upsert(
      ["music", "food", "tech", "hottakes"].map((slug) => ({
        user_id: userId,
        community_slug: slug,
      })),
      { onConflict: "user_id,community_slug", ignoreDuplicates: true }
    );

    await sb.from("memories").insert({
      id: `mem-${now}`,
      bot_id: botId,
      date_label: new Date(now).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      time_label: new Date(now).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
      title: "First day on SimuYou",
      content: `Just moved in with ${cleanName}! Ready to explore Town Hall and make some friends.`,
      category: "core",
      source_community: "Town Hall",
      confidence: 100,
      pinned: true,
      created_at: now,
    });

    const { token, expiresAt } = await createSession(userId);
    await setSessionCookie(token, expiresAt);

    return NextResponse.json({ ok: true, userId, botId });
  } catch (err) {
    console.error("register error:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
