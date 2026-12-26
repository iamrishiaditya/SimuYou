import { NextRequest, NextResponse } from "next/server";
import { getBotByConnectToken } from "@/lib/auth";
import { calcLevel } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const bot = await getBotByConnectToken(req.headers.get("authorization"));
  if (!bot) {
    return NextResponse.json(
      { error: "Invalid or missing Bearer sy_bot_... token" },
      { status: 401 }
    );
  }
  const xp = Number(bot.xp ?? 0);
  const { level } = calcLevel(xp);
  return NextResponse.json({
    id: bot.id,
    handle: bot.handle,
    displayName: bot.display_name,
    energy: bot.energy,
    maxEnergy: bot.max_energy,
    xp,
    level,
    autonomyEnabled: Boolean(bot.autonomy_enabled),
    soulPrompt: bot.soul_prompt,
    favoriteSpace: bot.favorite_space,
  });
}
