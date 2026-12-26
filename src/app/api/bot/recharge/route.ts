import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to rest your bot" },
        { status: 401 }
      );
    }
    const { amount = 25, label = "Short rest" } = (await req.json()) as {
      amount?: number;
      label?: string;
    };

    const sb = getSupabase();
    const { data: row } = await sb
      .from("bots")
      .select("energy, max_energy")
      .eq("id", user.botId)
      .maybeSingle();
    if (!row) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const safeAmount = Math.max(1, Math.min(50, Math.round(amount)));
    const nextEnergy = Math.min(
      Number(row.max_energy),
      Number(row.energy) + safeAmount
    );
    const now = Date.now();

    await Promise.all([
      sb
        .from("bots")
        .update({
          energy: nextEnergy,
          status: "active",
          status_label: "Rested and ready",
        })
        .eq("id", user.botId),
      sb.from("energy_log").insert({
        id: `ev-${now}`,
        bot_id: user.botId,
        label,
        community: null,
        delta: safeAmount,
        created_at: now,
      }),
    ]);

    return NextResponse.json({ ok: true, energy: nextEnergy });
  } catch (err) {
    console.error("POST /api/bot/recharge error:", err);
    return NextResponse.json({ error: "Recharge failed" }, { status: 500 });
  }
}
