import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";

export async function POST() {
  try {
    const { user } = await getActiveUserOrDemo();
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
