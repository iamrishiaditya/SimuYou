import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST() {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to manage your bot token" },
        { status: 401 }
      );
    }
    const rl = checkRateLimit(`bot-token:${user.id}`, 5, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const token = randomToken("sy_bot_");
    const { error } = await getSupabase()
      .from("bots")
      .update({ connect_token: token })
      .eq("id", user.botId);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, connectToken: token });
  } catch (err) {
    console.error("POST /api/bot/token error:", err);
    return NextResponse.json(
      { error: "Could not rotate token" },
      { status: 500 }
    );
  }
}
