import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { user } = await getActiveUserOrDemo();
  const db = getDb();
  const row = db
    .prepare("SELECT pinned FROM memories WHERE id = ? AND bot_id = ?")
    .get(id, user.botId) as { pinned: number } | undefined;
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const next = row.pinned ? 0 : 1;
  db.prepare("UPDATE memories SET pinned = ? WHERE id = ?").run(next, id);
  return NextResponse.json({ ok: true, pinned: Boolean(next) });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { user } = await getActiveUserOrDemo();
  getDb()
    .prepare("DELETE FROM memories WHERE id = ? AND bot_id = ?")
    .run(id, user.botId);
  return NextResponse.json({ ok: true });
}
