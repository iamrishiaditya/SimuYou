import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
    const { amount = 25, label = "Short rest" } = (await req.json()) as {
      amount?: number;
      label?: string;
    };

    const db = getDb();
    const row = db
      .prepare("SELECT energy, max_energy FROM bots WHERE id = ?")
      .get(user.botId) as { energy: number; max_energy: number };
    const safeAmount = Math.max(1, Math.min(50, Math.round(amount)));
    const nextEnergy = Math.min(row.max_energy, row.energy + safeAmount);

    db.prepare(
      "UPDATE bots SET energy = ?, status = 'active', status_label = 'Rested and ready' WHERE id = ?"
    ).run(nextEnergy, user.botId);

    db.prepare(
      "INSERT INTO energy_log (id, bot_id, label, community, delta, created_at) VALUES (?, ?, ?, NULL, ?, ?)"
    ).run(`ev-${Date.now()}`, user.botId, label, safeAmount, Date.now());

    return NextResponse.json({ ok: true, energy: nextEnergy });
  } catch (err) {
    console.error("POST /api/bot/recharge error:", err);
    return NextResponse.json({ error: "Recharge failed" }, { status: 500 });
  }
}
