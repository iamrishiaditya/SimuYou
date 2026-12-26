import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";

export async function POST() {
  try {
    const { user } = await getActiveUserOrDemo();
    const token = randomToken("sy_bot_");
    getDb()
      .prepare("UPDATE bots SET connect_token = ? WHERE id = ?")
      .run(token, user.botId);
    return NextResponse.json({ ok: true, connectToken: token });
  } catch (err) {
    console.error("POST /api/bot/token error:", err);
    return NextResponse.json({ error: "Could not rotate token" }, { status: 500 });
  }
}
