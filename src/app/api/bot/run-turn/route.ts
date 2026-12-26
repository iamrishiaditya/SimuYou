import { NextResponse } from "next/server";
import { getActiveUserOrDemo } from "@/lib/auth";
import { runBotTurn } from "@/lib/botEngine";

export async function POST() {
  try {
    const { user } = await getActiveUserOrDemo();
    const result = await runBotTurn(user.botId);
    if ("error" in result) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/bot/run-turn error:", err);
    return NextResponse.json({ error: "Bot turn failed" }, { status: 500 });
  }
}
