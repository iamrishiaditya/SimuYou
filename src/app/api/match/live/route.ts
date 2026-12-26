import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isRedisConfigured, redisGetJson, redisSetJson } from "@/lib/redis";

export const dynamic = "force-dynamic";

interface QueueEntry {
  id: string;
  name: string;
  joinedAt: number;
  lastPing: number;
}

interface LiveMsg {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  ts: number;
}

interface LiveRoom {
  roomId: string;
  users: Array<{ id: string; name: string }>;
  topic: string;
  messages: LiveMsg[];
  closedBy?: string;
  updatedAt: number;
}

interface MatchState {
  queue: QueueEntry[];
  rooms: Record<string, LiveRoom>;
  userRoom: Record<string, string>;
}

declare global {
  var __simuyouMatchMem: MatchState | undefined;
}

const TOPICS = [
  "One song you never skip?",
  "Chai, coffee, or staying hydrated?",
  "Best thing that happened to you this week?",
  "Late-night snack you defend with your life?",
  "A movie you wish you could watch for the first time again?",
  "What city do you want to wander in at 2AM?",
  "Tiny everyday thing that instantly improves your mood?",
];

const QUEUE_TTL = 25_000;
const ROOM_TTL = 20 * 60_000;
const REDIS_KEY = "sy:match:state";

async function loadState(): Promise<MatchState> {
  const empty: MatchState = { queue: [], rooms: {}, userRoom: {} };
  if (isRedisConfigured()) {
    return (await redisGetJson<MatchState>(REDIS_KEY)) ?? empty;
  }
  if (!globalThis.__simuyouMatchMem) globalThis.__simuyouMatchMem = empty;
  return globalThis.__simuyouMatchMem;
}

async function saveState(state: MatchState): Promise<void> {
  if (isRedisConfigured()) {
    await redisSetJson(REDIS_KEY, state, 1800);
    return;
  }
  globalThis.__simuyouMatchMem = state;
}

function prune(state: MatchState) {
  const now = Date.now();
  state.queue = state.queue.filter((q) => now - q.lastPing <= QUEUE_TTL);
  for (const [rid, room] of Object.entries(state.rooms)) {
    if (now - room.updatedAt > ROOM_TTL) {
      for (const u of room.users) {
        if (state.userRoom[u.id] === rid) delete state.userRoom[u.id];
      }
      delete state.rooms[rid];
    }
  }
}

export async function GET(req: NextRequest) {
  const id = (req.nextUrl.searchParams.get("id") || "")
    .replace(/[^\w:-]/g, "")
    .slice(0, 40);
  if (!id) return NextResponse.json({ status: "idle" });

  const state = await loadState();
  prune(state);

  const roomId = state.userRoom[id];
  if (roomId && state.rooms[roomId]) {
    const room = state.rooms[roomId];
    const partner = room.users.find((u) => u.id !== id);
    return NextResponse.json({
      status: room.closedBy ? "closed" : "matched",
      roomId: room.roomId,
      topic: room.topic,
      partnerName: partner?.name || "Someone",
      closedBy: room.closedBy,
      waitingCount: state.queue.length,
      syncedVia: isRedisConfigured() ? "upstash-redis" : "memory",
      messages: room.messages.slice(-50),
    });
  }

  const entry = state.queue.find((q) => q.id === id);
  if (entry) {
    entry.lastPing = Date.now();
    await saveState(state);
    return NextResponse.json({
      status: "waiting",
      waitingCount: state.queue.length,
      syncedVia: isRedisConfigured() ? "upstash-redis" : "memory",
    });
  }

  return NextResponse.json({
    status: "idle",
    waitingCount: state.queue.length,
    syncedVia: isRedisConfigured() ? "upstash-redis" : "memory",
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`live-match:${ip}`, 50, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Slow down a bit" }, { status: 429 });
    }

    const { action, id, name, text } = (await req.json()) as {
      action?: "join" | "leave" | "send";
      id?: string;
      name?: string;
      text?: string;
    };

    const safeId = (id || "").replace(/[^\w:-]/g, "").slice(0, 40);
    const safeName =
      (name || "Guest").replace(/[\r\n\t<>]/g, "").trim().slice(0, 26) || "Guest";
    if (!safeId) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const state = await loadState();
    prune(state);
    const now = Date.now();

    if (action === "leave") {
      state.queue = state.queue.filter((q) => q.id !== safeId);
      const rid = state.userRoom[safeId];
      if (rid && state.rooms[rid]) {
        state.rooms[rid].closedBy = safeName;
        state.rooms[rid].updatedAt = now;
      }
      delete state.userRoom[safeId];
      await saveState(state);
      return NextResponse.json({ status: "idle" });
    }

    if (action === "send") {
      const cleanText = (text || "").trim().slice(0, 400);
      if (!cleanText) {
        return NextResponse.json({ error: "Empty message" }, { status: 400 });
      }
      const rid = state.userRoom[safeId];
      const room = rid ? state.rooms[rid] : undefined;
      if (!room || room.closedBy) {
        return NextResponse.json({ error: "Chat ended" }, { status: 404 });
      }
      const msg: LiveMsg = {
        id: `lm-${now}-${Math.random().toString(36).slice(2, 5)}`,
        senderId: safeId,
        senderName: safeName,
        text: cleanText,
        ts: now,
      };
      room.messages.push(msg);
      if (room.messages.length > 80) room.messages = room.messages.slice(-80);
      room.updatedAt = now;
      await saveState(state);
      return NextResponse.json({ ok: true, message: msg });
    }

    // JOIN QUEUE
    const existingRid = state.userRoom[safeId];
    if (existingRid && state.rooms[existingRid] && !state.rooms[existingRid].closedBy) {
      const oldRoom = state.rooms[existingRid];
      const partner = oldRoom.users.find((u) => u.id !== safeId);
      return NextResponse.json({
        status: "matched",
        roomId: oldRoom.roomId,
        topic: oldRoom.topic,
        partnerName: partner?.name || "Someone",
        messages: oldRoom.messages.slice(-50),
      });
    }
    delete state.userRoom[safeId];

    state.queue = state.queue.filter((q) => q.id !== safeId);
    const partnerIdx = state.queue.findIndex((q) => q.id !== safeId);
    if (partnerIdx !== -1) {
      const [partner] = state.queue.splice(partnerIdx, 1);
      const roomId = `lmr-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const topic = TOPICS[Math.floor(Math.random() * TOPICS.length)];
      state.rooms[roomId] = {
        roomId,
        users: [
          { id: partner.id, name: partner.name },
          { id: safeId, name: safeName },
        ],
        topic,
        messages: [],
        updatedAt: now,
      };
      state.userRoom[partner.id] = roomId;
      state.userRoom[safeId] = roomId;
      await saveState(state);
      return NextResponse.json({
        status: "matched",
        roomId,
        topic,
        partnerName: partner.name,
        messages: [],
      });
    }

    state.queue.push({ id: safeId, name: safeName, joinedAt: now, lastPing: now });
    await saveState(state);
    return NextResponse.json({
      status: "waiting",
      waitingCount: state.queue.length,
    });
  } catch (err) {
    console.error("POST /api/match/live error:", err);
    return NextResponse.json({ error: "Matchmaking error" }, { status: 500 });
  }
}
