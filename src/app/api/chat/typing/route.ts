import { NextRequest, NextResponse } from "next/server";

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
    const { conv, id, name, active = true } = (await req.json()) as {
      conv?: string;
      id?: string;
      name?: string;
      active?: boolean;
    };
    if (!conv || !id || !name) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const store = getStore();
    let room = store.get(conv);
    if (!active) {
      room?.delete(id);
      return NextResponse.json({ ok: true });
    }
    if (!room) {
      room = new Map();
      store.set(conv, room);
    }
    room.set(id.slice(0, 40), {
      id: id.slice(0, 40),
      name: name.slice(0, 24),
      ts: Date.now(),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
