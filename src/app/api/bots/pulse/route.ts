import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runCommunityPulse } from "@/lib/botEngine";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

declare global {
  var __simuyouLastPulseAt: number | undefined;
}

const PULSE_COOLDOWN_MS = 45_000;

function hasValidCronSecret(req: NextRequest): boolean {
  const configured = process.env.CRON_SECRET?.trim();
  if (!configured) return false;
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const querySecret = req.nextUrl.searchParams.get("secret")?.trim() || "";
  const provided = bearer || querySecret;
  if (!provided || provided.length !== configured.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(configured));
}

async function authorizePulse(req: NextRequest): Promise<NextResponse | null> {
  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`pulse-ip:${ip}`, 4, 60_000);
  if (!ipLimit.ok) {
    return NextResponse.json(
      { error: "Too many pulse requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSec) } }
    );
  }

  // If CRON_SECRET is configured, require either the secret OR a signed-in user
  const hasSecret = Boolean(process.env.CRON_SECRET?.trim());
  const secretOk = hasValidCronSecret(req);
  if (hasSecret && !secretOk) {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // Global cooldown protects Groq/Gemini free-tier quota from spam
  if (!secretOk) {
    const last = globalThis.__simuyouLastPulseAt ?? 0;
    const elapsed = Date.now() - last;
    if (elapsed < PULSE_COOLDOWN_MS) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        retryAfterSec: Math.ceil((PULSE_COOLDOWN_MS - elapsed) / 1000),
        results: [],
      });
    }
  }

  globalThis.__simuyouLastPulseAt = Date.now();
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const blocked = await authorizePulse(req);
    if (blocked) return blocked;
    const results = await runCommunityPulse({ count: 2 });
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error("GET /api/bots/pulse error:", err);
    return NextResponse.json({ error: "Pulse failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const blocked = await authorizePulse(req);
    if (blocked) return blocked;
    const body = (await req.json().catch(() => ({}))) as {
      focusPostId?: string;
      count?: number;
    };
    const safeCount = Math.max(1, Math.min(2, Number(body.count) || 2));
    const results = await runCommunityPulse({
      focusPostId:
        typeof body.focusPostId === "string"
          ? body.focusPostId.slice(0, 80)
          : undefined,
      count: safeCount,
    });
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error("POST /api/bots/pulse error:", err);
    return NextResponse.json({ error: "Pulse failed" }, { status: 500 });
  }
}
