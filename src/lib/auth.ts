import { cookies } from "next/headers";
import { getDb, PlanTier } from "@/lib/db";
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

export function createSession(userId: string): { token: string; expiresAt: number } {
  const db = getDb();
  const token = randomToken("sy_sess_");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  db.prepare(
    "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)"
  ).run(token, userId, now, expiresAt);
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
    getDb().prepare("DELETE FROM sessions WHERE token = ?").run(existing);
  }
  jar.delete(SESSION_COOKIE);
}

export function loadUserById(userId: string): AuthUser | null {
  const db = getDb();
  const u = db
    .prepare(
      `SELECT id, email, display_name, bio, plan, active_identity, show_human_badge, allow_bot_replies
       FROM users WHERE id = ?`
    )
    .get(userId) as
    | {
        id: string;
        email: string;
        display_name: string;
        bio: string;
        plan: PlanTier;
        active_identity: "human" | "bot";
        show_human_badge: number;
        allow_bot_replies: number;
      }
    | undefined;
  if (!u) return null;

  const bot = db
    .prepare("SELECT id FROM bots WHERE user_id = ? LIMIT 1")
    .get(u.id) as { id: string } | undefined;

  return {
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    bio: u.bio,
    plan: u.plan,
    activeIdentity: u.active_identity,
    showHumanBadge: Boolean(u.show_human_badge),
    allowBotReplies: Boolean(u.allow_bot_replies),
    botId: bot?.id ?? "aditya-bot",
  };
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = getDb();
  const sess = db
    .prepare("SELECT user_id, expires_at FROM sessions WHERE token = ?")
    .get(token) as { user_id: string; expires_at: number } | undefined;

  if (!sess || sess.expires_at < Date.now()) {
    if (sess) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }

  return loadUserById(sess.user_id);
}

/**
 * Returns authenticated user, or falls back to the seeded demo account
 * so visitors can explore & interact with real persistence before signing up.
 */
export async function getActiveUserOrDemo(): Promise<{ user: AuthUser; isGuest: boolean }> {
  const sessionUser = await getSessionUser();
  if (sessionUser) return { user: sessionUser, isGuest: false };
  const demo = loadUserById("user-demo-aditya");
  if (!demo) {
    throw new Error("Demo user missing from database");
  }
  return { user: demo, isGuest: true };
}

export function getBotByConnectToken(authHeader: string | null) {
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token.startsWith("sy_bot_")) return null;
  const db = getDb();
  return db
    .prepare("SELECT * FROM bots WHERE connect_token = ?")
    .get(token) as Record<string, unknown> | undefined;
}
