import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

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

declare global {
  var __simuyouPresenceEvents: PresenceEvent[] | undefined;
  var __simuyouPresenceActive: Map<string, Map<string, { name: string; emoji: string; ts: number }>> | undefined;
}

const MAX_EVENTS = 60;
const ACTIVE_TTL_MS = 35_000;
const EVENT_TTL_MS = 10 * 60_000;

function getEvents(): PresenceEvent[] {
  if (!globalThis.__simuyouPresenceEvents) {
    globalThis.__simuyouPresenceEvents = [];
  }
  return globalThis.__simuyouPresenceEvents;
}

function getActive(): Map<string, Map<string, { name: string; emoji: string; ts: number }>> {
  if (!globalThis.__simuyouPresenceActive) {
    globalThis.__simuyouPresenceActive = new Map();
  }
  return globalThis.__simuyouPresenceActive;
}

const ARRIVAL_EMOJIS = ["👾", "🧑‍🚀", "🌙", "☕", "🎧", "🦊", "🐼", "✨", "🍜", "🛸"];

function pickEmoji(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return ARRIVAL_EMOJIS[Math.abs(h) % ARRIVAL_EMOJIS.length];
}

export async function GET(req: NextRequest) {
  const room = (req.nextUrl.searchParams.get("room") || "townhall")
    .replace(/[^\w-]/g, "")
    .slice(0, 32);
  const now = Date.now();

  const events = getEvents();
  // Prune stale events
  while (events.length > 0 && now - events[0].ts > EVENT_TTL_MS) {
    events.shift();
  }

  const activeMap = getActive().get(room);
  let activeCount = 0;
  if (activeMap) {
    for (const [uid, entry] of activeMap.entries()) {
      if (now - entry.ts > ACTIVE_TTL_MS) activeMap.delete(uid);
      else activeCount++;
    }
  }

  const recent = events
    .filter((e) => e.room === room)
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
    const active = getActive();
    let roomUsers = active.get(safeRoom);
    if (!roomUsers) {
      roomUsers = new Map();
      active.set(safeRoom, roomUsers);
    }

    const events = getEvents();
    const emoji = pickEmoji(safeId);
    const alreadyHere = roomUsers.has(safeId);

    if (action === "leave") {
      if (alreadyHere) {
        roomUsers.delete(safeId);
        events.push({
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
      roomUsers.set(safeId, { name: safeName, emoji, ts: now });
      if (action === "join" || !alreadyHere) {
        events.push({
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

    if (events.length > MAX_EVENTS) {
      events.splice(0, events.length - MAX_EVENTS);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
