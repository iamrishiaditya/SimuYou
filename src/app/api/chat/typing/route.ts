import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isRedisConfigured, redisGetJson, redisSetJson } from "@/lib/redis";

export const dynamic = "force-dynamic";

interface Typist {
  id: string;
  name: string;
  ts: number;
}

declare global {
  var __simuyouTyping: Map<string, Map<string, Typist>> | undefined;
}

function getStore(): Map<string, Map<string, Typist>> {
  if (!globalThis.__simuyouTyping) {
    globalThis.__simuyouTyping = new Map();
  }
  return globalThis.__simuyouTyping;
}

const TTL_MS = 6_000;

export async function GET(req: NextRequest) {
  const conv = (req.nextUrl.searchParams.get("conv") || "")
    .replace(/[^\w:-]/g, "")
    .slice(0, 80);
  const exclude = (req.nextUrl.searchParams.get("exclude") || "")
    .replace(/[^\w:-]/g, "")
    .slice(0, 40);
  if (!conv) return NextResponse.json({ typists: [] });

  const now = Date.now();
  if (isRedisConfigured()) {
    const map = (await redisGetJson<Record<string, Typist>>(`sy:typing:${conv}`)) ?? {};
    const names = Object.values(map)
      .filter((t) => now - t.ts <= TTL_MS && (!exclude || t.id !== exclude))
      .map((t) => t.name);
    return NextResponse.json({ typists: names });
  }

  const room = getStore().get(conv);
  if (!room) return NextResponse.json({ typists: [] });
  const names: string[] = [];
  for (const [id, entry] of room.entries()) {
    if (now - entry.ts > TTL_MS) room.delete(id);
    else if (!exclude || id !== exclude) names.push(entry.name);
  }
  if (room.size === 0) getStore().delete(conv);
  return NextResponse.json({ typists: names });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`typing:${ip}`, 45, 60_000);
    if (!rl.ok) return NextResponse.json({ ok: false }, { status: 429 });

    const { conv, id, name, active = true } = (await req.json()) as {
      conv?: string;
      id?: string;
      name?: string;
      active?: boolean;
    };
    const safeConv = (conv || "").replace(/[^\w:-]/g, "").slice(0, 80);
    const safeId = (id || "").replace(/[^\w:-]/g, "").slice(0, 40);
    const safeName = (name || "").replace(/[\r\n\t<>]/g, "").trim().slice(0, 24);
    if (!safeConv || !safeId || !safeName) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const now = Date.now();
    if (isRedisConfigured()) {
      const key = `sy:typing:${safeConv}`;
      const existing = (await redisGetJson<Record<string, Typist>>(key)) ?? {};
      for (const [k, v] of Object.entries(existing)) {
        if (now - v.ts > TTL_MS) delete existing[k];
      }
      if (!active) delete existing[safeId];
      else existing[safeId] = { id: safeId, name: safeName, ts: now };
      await redisSetJson(key, existing, 15);
      return NextResponse.json({ ok: true });
    }

    const store = getStore();
    let room = store.get(safeConv);
    if (!active) {
      room?.delete(safeId);
      return NextResponse.json({ ok: true });
    }
    if (!room) {
      room = new Map();
      store.set(safeConv, room);
    }
    room.set(safeId, { id: safeId, name: safeName, ts: now });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
