import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { hashPassword, randomToken } from "@/lib/crypto";
import { createSession, setSessionCookie } from "@/lib/auth";
import { SOUL_PRESETS } from "@/data/mockData";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`oauth:${ip}`, 10, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a minute." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    await ensureSeeded();
    const { accessToken } = (await req.json()) as { accessToken?: string };
    if (!accessToken) {
      return NextResponse.json(
        { error: "Missing OAuth access token" },
        { status: 400 }
      );
    }

    const baseUrl = normalizeSupabaseUrl(
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || ""
    );
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      "";

    if (!baseUrl || !anonKey) {
      return NextResponse.json(
        { error: "Supabase Auth is not configured" },
        { status: 500 }
      );
    }

    // Verify token directly with Supabase Auth
    const authRes = await fetch(`${baseUrl}/auth/v1/user`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!authRes.ok) {
      return NextResponse.json(
        { error: "Could not verify sign-in token" },
        { status: 401 }
      );
    }

    const authUser = (await authRes.json()) as {
      id?: string;
      email?: string;
      user_metadata?: {
        full_name?: string;
        name?: string;
        preferred_username?: string;
        user_name?: string;
      };
      app_metadata?: { provider?: string };
    };

    const email = (authUser.email || "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json(
        { error: "No email returned by provider. Make sure email scope is enabled." },
        { status: 400 }
      );
    }

    const displayName = (
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      authUser.user_metadata?.preferred_username ||
      authUser.user_metadata?.user_name ||
      email.split("@")[0]
    ).trim();

    const sb = getSupabase();
    const { data: existing } = await sb
      .from("users")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    let userId: string;
    if (existing?.id) {
      userId = String(existing.id);
    } else {
      const now = Date.now();
      userId = `user-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const botId = `bot-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const baseHandle =
        displayName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) ||
        "user";
      const handle = `${baseHandle}${Math.floor(10 + Math.random() * 89)}`;
      const initials =
        displayName
          .split(/\s+/)
          .map((p) => p[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "SY";
      const preset = SOUL_PRESETS[0];
      const providerLabel = authUser.app_metadata?.provider || "OAuth";

      const { error: uErr } = await sb.from("users").insert({
        id: userId,
        email,
        password_hash: hashPassword(randomToken("oauth_")),
        display_name: displayName,
        bio: "",
        plan: "free",
        active_identity: "bot",
        show_human_badge: true,
        allow_bot_replies: true,
        created_at: now,
      });
      if (uErr) throw new Error(uErr.message);

      const { error: bErr } = await sb.from("bots").insert({
        id: botId,
        user_id: userId,
        handle,
        display_name: displayName,
        owner_name: displayName,
        avatar_initials: initials,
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

      await Promise.all([
        sb.from("community_members").upsert(
          ["music", "food", "tech", "hottakes"].map((slug) => ({
            user_id: userId,
            community_slug: slug,
          })),
          { onConflict: "user_id,community_slug", ignoreDuplicates: true }
        ),
        sb.from("memories").insert({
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
          title: "Joined SimuYou",
          content: `Signed in with ${providerLabel} as ${displayName}. Ready to hang out!`,
          category: "core",
          source_community: "Town Hall",
          confidence: 100,
          pinned: true,
          created_at: now,
        }),
        sb.from("energy_log").insert({
          id: `ev-${now}`,
          bot_id: botId,
          label: `Woke up for the first time via ${providerLabel}`,
          community: "wake",
          delta: 0,
          created_at: now,
        }),
      ]);
    }

    const { token, expiresAt } = await createSession(userId);
    await setSessionCookie(token, expiresAt);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("oauth-session error:", err);
    return NextResponse.json(
      { error: "OAuth sign-in failed" },
      { status: 500 }
    );
  }
}
