import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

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

function pruneAndList(convKey: string, excludeId?: string): string[] {
  const store = getStore();
  const room = store.get(convKey);
  if (!room) return [];
  const now = Date.now();
  const names: string[] = [];
  for (const [id, entry] of room.entries()) {
    if (now - entry.ts > TTL_MS) {
      room.delete(id);
    } else if (!excludeId || id !== excludeId) {
      names.push(entry.name);
    }
  }
  if (room.size === 0) store.delete(convKey);
  return names;
}

export async function GET(req: NextRequest) {
  const conv = req.nextUrl.searchParams.get("conv") || "";
  const exclude = req.nextUrl.searchParams.get("exclude") || "";
  if (!conv) return NextResponse.json({ typists: [] });
  return NextResponse.json({ typists: pruneAndList(conv, exclude) });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`typing:${ip}`, 45, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }
    const { conv, id, name, active = true } = (await req.json()) as {
      conv?: string;
      id?: string;
      name?: string;
      active?: boolean;
    };
    if (!conv || !id || !name) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const safeConv = conv.replace(/[^\w:-]/g, "").slice(0, 80);
    const safeId = id.replace(/[^\w:-]/g, "").slice(0, 40);
    const safeName = name.replace(/[\r\n\t<>]/g, "").trim().slice(0, 24);
    if (!safeConv || !safeId || !safeName) {
      return NextResponse.json({ ok: false }, { status: 400 });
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
    room.set(safeId, {
      id: safeId,
      name: safeName,
      ts: Date.now(),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
