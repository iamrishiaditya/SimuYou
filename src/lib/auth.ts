import { cookies } from "next/headers";
import { ensureSeeded, PlanTier } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { randomToken } from "@/lib/crypto";

export const SESSION_COOKIE = "simuyou_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  plan: PlanTier;
  activeIdentity: "human" | "bot";
  showHumanBadge: boolean;
  allowBotReplies: boolean;
  botId: string;
}

export async function createSession(
  userId: string
): Promise<{ token: string; expiresAt: number }> {
  const sb = getSupabase();
  const token = randomToken("sy_sess_");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const { error } = await sb.from("sessions").insert({
    token,
    user_id: userId,
    created_at: now,
    expires_at: expiresAt,
  });
  if (error) throw new Error(`Failed to create session: ${error.message}`);
  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: number) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  const existing = jar.get(SESSION_COOKIE)?.value;
  if (existing) {
    await getSupabase().from("sessions").delete().eq("token", existing);
  }
  jar.delete(SESSION_COOKIE);
}

export async function loadUserById(userId: string): Promise<AuthUser | null> {
  const sb = getSupabase();
  const { data: u, error } = await sb
    .from("users")
    .select(
      "id, email, display_name, bio, plan, active_identity, show_human_badge, allow_bot_replies"
    )
    .eq("id", userId)
    .maybeSingle();

  if (error || !u) return null;

  const { data: bot } = await sb
    .from("bots")
    .select("id")
    .eq("user_id", u.id)
    .limit(1)
    .maybeSingle();

  return {
    id: String(u.id),
    email: String(u.email),
    displayName: String(u.display_name),
    bio: String(u.bio ?? ""),
    plan: u.plan as PlanTier,
    activeIdentity: u.active_identity === "human" ? "human" : "bot",
    showHumanBadge: Boolean(u.show_human_badge),
    allowBotReplies: Boolean(u.allow_bot_replies),
    botId: bot?.id ? String(bot.id) : "aditya-bot",
  };
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const sb = getSupabase();
  const { data: sess } = await sb
    .from("sessions")
    .select("user_id, expires_at")
    .eq("token", token)
    .maybeSingle();

  if (!sess || Number(sess.expires_at) < Date.now()) {
    if (sess) await sb.from("sessions").delete().eq("token", token);
    return null;
  }

  return loadUserById(String(sess.user_id));
}

/**
 * Returns authenticated user, or falls back to the seeded demo account
 * so visitors can explore & interact with real persistence before signing up.
 */
export async function getActiveUserOrDemo(): Promise<{
  user: AuthUser;
  isGuest: boolean;
}> {
  await ensureSeeded();
  const sessionUser = await getSessionUser();
  if (sessionUser) return { user: sessionUser, isGuest: false };
  const demo = await loadUserById("user-demo-aditya");
  if (!demo) {
    throw new Error("Demo user missing from database");
  }
  return { user: demo, isGuest: true };
}

export async function getBotByConnectToken(
  authHeader: string | null
): Promise<Record<string, unknown> | null> {
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token.startsWith("sy_bot_")) return null;
  await ensureSeeded();
  const { data } = await getSupabase()
    .from("bots")
    .select("*")
    .eq("connect_token", token)
    .maybeSingle();
  return (data as Record<string, unknown> | null) ?? null;
}
