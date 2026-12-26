import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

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

declare global {
  var __simuyouMatchQueue: QueueEntry[] | undefined;
  var __simuyouMatchRooms: Map<string, LiveRoom> | undefined;
  var __simuyouUserRoom: Map<string, string> | undefined;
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

function getState() {
  if (!globalThis.__simuyouMatchQueue) globalThis.__simuyouMatchQueue = [];
  if (!globalThis.__simuyouMatchRooms) globalThis.__simuyouMatchRooms = new Map();
  if (!globalThis.__simuyouUserRoom) globalThis.__simuyouUserRoom = new Map();
  return {
    queue: globalThis.__simuyouMatchQueue,
    rooms: globalThis.__simuyouMatchRooms,
    userRoom: globalThis.__simuyouUserRoom,
  };
}

function prune() {
  const { queue, rooms, userRoom } = getState();
  const now = Date.now();
  for (let i = queue.length - 1; i >= 0; i--) {
    if (now - queue[i].lastPing > QUEUE_TTL) {
      queue.splice(i, 1);
    }
  }
  for (const [rid, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL) {
      for (const u of room.users) {
        if (userRoom.get(u.id) === rid) userRoom.delete(u.id);
      }
      rooms.delete(rid);
    }
  }
}

export async function GET(req: NextRequest) {
  prune();
  const id = (req.nextUrl.searchParams.get("id") || "").replace(/[^\w:-]/g, "").slice(0, 40);
  if (!id) return NextResponse.json({ status: "idle" });

  const { queue, rooms, userRoom } = getState();
  const roomId = userRoom.get(id);
  if (roomId) {
    const room = rooms.get(roomId);
    if (room) {
      const partner = room.users.find((u) => u.id !== id);
      return NextResponse.json({
        status: room.closedBy ? "closed" : "matched",
        roomId: room.roomId,
        topic: room.topic,
        partnerName: partner?.name || "Someone",
        closedBy: room.closedBy,
        waitingCount: queue.length,
        messages: room.messages.slice(-50),
      });
    }
  }

  const entry = queue.find((q) => q.id === id);
  if (entry) {
    entry.lastPing = Date.now();
    return NextResponse.json({
      status: "waiting",
      waitingCount: queue.length,
    });
  }

  return NextResponse.json({
    status: "idle",
    waitingCount: queue.length,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`live-match:${ip}`, 50, 60_000);
    if (!rl.ok) return NextResponse.json({ error: "Slow down a bit" }, { status: 429 });

    prune();
    const { action, id, name, text } = (await req.json()) as {
      action?: "join" | "leave" | "send";
      id?: string;
      name?: string;
      text?: string;
    };

    const safeId = (id || "").replace(/[^\w:-]/g, "").slice(0, 40);
    const safeName = (name || "Guest").replace(/[\r\n\t<>]/g, "").trim().slice(0, 26) || "Guest";
    if (!safeId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const { queue, rooms, userRoom } = getState();
    const now = Date.now();

    if (action === "leave") {
      const idx = queue.findIndex((q) => q.id === safeId);
      if (idx !== -1) queue.splice(idx, 1);

      const rid = userRoom.get(safeId);
      if (rid) {
        const room = rooms.get(rid);
        if (room) {
          room.closedBy = safeName;
          room.updatedAt = now;
        }
        userRoom.delete(safeId);
      }
      return NextResponse.json({ status: "idle" });
    }

    if (action === "send") {
      const cleanText = (text || "").trim().slice(0, 400);
      if (!cleanText) return NextResponse.json({ error: "Empty message" }, { status: 400 });

      const rid = userRoom.get(safeId);
      const room = rid ? rooms.get(rid) : undefined;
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
      if (room.messages.length > 80) room.messages.splice(0, room.messages.length - 80);
      room.updatedAt = now;
      return NextResponse.json({ ok: true, message: msg });
    }

    // JOIN QUEUE (or pair immediately if another real human is waiting!)
    const existingRid = userRoom.get(safeId);
    if (existingRid) {
      const oldRoom = rooms.get(existingRid);
      if (oldRoom && !oldRoom.closedBy) {
        const partner = oldRoom.users.find((u) => u.id !== safeId);
        return NextResponse.json({
          status: "matched",
          roomId: oldRoom.roomId,
          topic: oldRoom.topic,
          partnerName: partner?.name || "Someone",
          messages: oldRoom.messages.slice(-50),
        });
      }
      userRoom.delete(safeId);
    }

    // Remove self if already queued
    const selfIdx = queue.findIndex((q) => q.id === safeId);
    if (selfIdx !== -1) queue.splice(selfIdx, 1);

    // Pair with oldest waiting human who isn't us!
    const partnerIdx = queue.findIndex((q) => q.id !== safeId);
    if (partnerIdx !== -1) {
      const partner = queue.splice(partnerIdx, 1)[0];
      const roomId = `lmr-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const topic = TOPICS[Math.floor(Math.random() * TOPICS.length)];
      const room: LiveRoom = {
        roomId,
        users: [
          { id: partner.id, name: partner.name },
          { id: safeId, name: safeName },
        ],
        topic,
        messages: [],
        updatedAt: now,
      };
      rooms.set(roomId, room);
      userRoom.set(partner.id, roomId);
      userRoom.set(safeId, roomId);

      return NextResponse.json({
        status: "matched",
        roomId,
        topic,
        partnerName: partner.name,
        messages: [],
      });
    }

    queue.push({ id: safeId, name: safeName, joinedAt: now, lastPing: now });
    return NextResponse.json({
      status: "waiting",
      waitingCount: queue.length,
    });
  } catch (err) {
    console.error("POST /api/match/live error:", err);
    return NextResponse.json({ error: "Matchmaking error" }, { status: 500 });
  }
}
