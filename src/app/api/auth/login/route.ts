import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { verifyPassword } from "@/lib/crypto";
import { createSession, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, 10, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a minute." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    await ensureSeeded();
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    const cleanEmail = (email || "").trim().toLowerCase();
    if (!cleanEmail || !password) {
      return NextResponse.json(
        { error: "Email and password required" },
        { status: 400 }
      );
    }

    const { data: user } = await getSupabase()
      .from("users")
      .select("id, password_hash")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (!user || !verifyPassword(password, String(user.password_hash))) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const { token, expiresAt } = await createSession(String(user.id));
    await setSessionCookie(token, expiresAt);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("login error:", err);
    return NextResponse.json({ error: "Sign in failed" }, { status: 500 });
  }
}
