import { NextResponse } from "next/server";
import { getActiveUserOrDemo } from "@/lib/auth";
import { runBotTurn } from "@/lib/botEngine";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST() {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to run your own bot" },
        { status: 401 }
      );
    }
    const rl = checkRateLimit(`run-turn:${user.id}`, 6, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Your bot is catching its breath. Try again in a moment." },
        { status: 429 }
      );
    }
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
