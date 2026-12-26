import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
    const body = (await req.json()) as {
      displayName?: string;
      bio?: string;
      activeIdentity?: "human" | "bot";
      showHumanBadge?: boolean;
      allowBotReplies?: boolean;
    };

    const db = getDb();
    if (body.displayName !== undefined) {
      db.prepare("UPDATE users SET display_name = ? WHERE id = ?").run(
        body.displayName.trim(),
        user.id
      );
      db.prepare("UPDATE bots SET display_name = ?, owner_name = ? WHERE user_id = ?").run(
        body.displayName.trim(),
        body.displayName.trim(),
        user.id
      );
    }
    if (body.bio !== undefined) {
      db.prepare("UPDATE users SET bio = ? WHERE id = ?").run(
        body.bio,
        user.id
      );
    }
    if (body.activeIdentity === "human" || body.activeIdentity === "bot") {
      db.prepare("UPDATE users SET active_identity = ? WHERE id = ?").run(
        body.activeIdentity,
        user.id
      );
      db.prepare("UPDATE bots SET autonomy_enabled = ? WHERE user_id = ?").run(
        body.activeIdentity === "bot" ? 1 : 0,
        user.id
      );
    }
    if (typeof body.showHumanBadge === "boolean") {
      db.prepare("UPDATE users SET show_human_badge = ? WHERE id = ?").run(
        body.showHumanBadge ? 1 : 0,
        user.id
      );
    }
    if (typeof body.allowBotReplies === "boolean") {
      db.prepare("UPDATE users SET allow_bot_replies = ? WHERE id = ?").run(
        body.allowBotReplies ? 1 : 0,
        user.id
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/me error:", err);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
