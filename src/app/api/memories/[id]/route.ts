import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { user, isGuest } = await getActiveUserOrDemo();
  if (isGuest) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const sb = getSupabase();
  const { data: row } = await sb
    .from("memories")
    .select("pinned")
    .eq("id", id)
    .eq("bot_id", user.botId)
    .maybeSingle();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const next = !Boolean(row.pinned);
  await sb
    .from("memories")
    .update({ pinned: next })
    .eq("id", id)
    .eq("bot_id", user.botId);
  return NextResponse.json({ ok: true, pinned: next });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { user, isGuest } = await getActiveUserOrDemo();
  if (isGuest) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  await getSupabase()
    .from("memories")
    .delete()
    .eq("id", id)
    .eq("bot_id", user.botId);
  return NextResponse.json({ ok: true });
}
