import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isRedisConfigured, redisGetJson, redisSetJson } from "@/lib/redis";

export const dynamic = "force-dynamic";

interface PresenceEvent {
  id: string;
  room: string;
  name: string;
  userId: string;
  kind: "in" | "out";
  emoji: string;
  note?: string;
  ts: number;
}

interface ActiveEntry {
  name: string;
  emoji: string;
  ts: number;
}

interface PresenceBlob {
  active: Record<string, ActiveEntry>;
  events: PresenceEvent[];
}

declare global {
  var __simuyouPresenceFallback: Map<string, PresenceBlob> | undefined;
}

const MAX_EVENTS = 18;
const ACTIVE_TTL_MS = 40_000;
const EVENT_TTL_MS = 10 * 60_000;
const ARRIVAL_EMOJIS = ["👾", "🧑‍🚀", "🌙", "☕", "🎧", "🦊", "🐼", "✨", "🍜", "🛸"];

function pickEmoji(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return ARRIVAL_EMOJIS[Math.abs(h) % ARRIVAL_EMOJIS.length];
}

function getMemMap(): Map<string, PresenceBlob> {
  if (!globalThis.__simuyouPresenceFallback) {
    globalThis.__simuyouPresenceFallback = new Map();
  }
  return globalThis.__simuyouPresenceFallback;
}

async function loadBlob(room: string): Promise<PresenceBlob> {
  if (isRedisConfigured()) {
    return (
      (await redisGetJson<PresenceBlob>(`sy:presence:${room}`)) ?? {
        active: {},
        events: [],
      }
    );
  }
  return getMemMap().get(room) ?? { active: {}, events: [] };
}

async function saveBlob(room: string, blob: PresenceBlob): Promise<void> {
  if (isRedisConfigured()) {
    await redisSetJson(`sy:presence:${room}`, blob, 900);
    return;
  }
  getMemMap().set(room, blob);
}

export async function GET(req: NextRequest) {
  const room = (req.nextUrl.searchParams.get("room") || "townhall")
    .replace(/[^\w-]/g, "")
    .slice(0, 32);
  const now = Date.now();

  const blob = await loadBlob(room);
  const activeCount = Object.values(blob.active).filter(
    (e) => now - e.ts <= ACTIVE_TTL_MS
  ).length;
  const recent = blob.events
    .filter((e) => now - e.ts <= EVENT_TTL_MS)
    .slice(-6)
    .reverse()
    .map((e) => ({
      id: e.id,
      name: e.name,
      kind: e.kind,
      emoji: e.emoji,
      note: e.note,
      ageSec: Math.max(0, Math.floor((now - e.ts) / 1000)),
    }));

  return NextResponse.json({
    room,
    activeHumans: activeCount,
    syncedVia: isRedisConfigured() ? "upstash-redis" : "memory",
    events: recent,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`presence:${ip}`, 40, 60_000);
    if (!rl.ok) return NextResponse.json({ ok: false }, { status: 429 });

    const { room, id, name, action = "ping", note } = (await req.json()) as {
      room?: string;
      id?: string;
      name?: string;
      action?: "join" | "leave" | "ping";
      note?: string;
    };

    const safeRoom = (room || "townhall").replace(/[^\w-]/g, "").slice(0, 32);
    const safeId = (id || "").replace(/[^\w:-]/g, "").slice(0, 40);
    const safeName = (name || "").replace(/[\r\n\t<>]/g, "").trim().slice(0, 26);
    if (!safeId || !safeName) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const now = Date.now();
    const blob = await loadBlob(safeRoom);

    // Prune stale entries
    for (const [uid, entry] of Object.entries(blob.active)) {
      if (now - entry.ts > ACTIVE_TTL_MS) delete blob.active[uid];
    }
    blob.events = blob.events.filter((e) => now - e.ts <= EVENT_TTL_MS);

    const emoji = pickEmoji(safeId);
    const alreadyHere = Boolean(blob.active[safeId]);

    if (action === "leave") {
      if (alreadyHere) {
        delete blob.active[safeId];
        blob.events.push({
          id: `p-${now}-${Math.random().toString(36).slice(2, 5)}`,
          room: safeRoom,
          name: safeName,
          userId: safeId,
          kind: "out",
          emoji,
          ts: now,
        });
      }
    } else {
      blob.active[safeId] = { name: safeName, emoji, ts: now };
      if (action === "join" || !alreadyHere) {
        blob.events.push({
          id: `p-${now}-${Math.random().toString(36).slice(2, 5)}`,
          room: safeRoom,
          name: safeName,
          userId: safeId,
          kind: "in",
          emoji,
          note: typeof note === "string" ? note.slice(0, 40) : undefined,
          ts: now,
        });
      }
    }

    if (blob.events.length > MAX_EVENTS) {
      blob.events = blob.events.slice(-MAX_EVENTS);
    }

    await saveBlob(safeRoom, blob);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
