import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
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

    const sb = getSupabase();
    const userPatch: Record<string, unknown> = {};
    const botPatch: Record<string, unknown> = {};

    if (body.displayName !== undefined) {
      const clean = body.displayName.trim();
      userPatch.display_name = clean;
      botPatch.display_name = clean;
      botPatch.owner_name = clean;
    }
    if (body.bio !== undefined) {
      userPatch.bio = body.bio;
    }
    if (body.activeIdentity === "human" || body.activeIdentity === "bot") {
      userPatch.active_identity = body.activeIdentity;
      botPatch.autonomy_enabled = body.activeIdentity === "bot";
    }
    if (typeof body.showHumanBadge === "boolean") {
      userPatch.show_human_badge = body.showHumanBadge;
    }
    if (typeof body.allowBotReplies === "boolean") {
      userPatch.allow_bot_replies = body.allowBotReplies;
    }

    const tasks: Array<PromiseLike<unknown>> = [];
    if (Object.keys(userPatch).length > 0) {
      tasks.push(sb.from("users").update(userPatch).eq("id", user.id));
    }
    if (Object.keys(botPatch).length > 0) {
      tasks.push(sb.from("bots").update(botPatch).eq("user_id", user.id));
    }
    await Promise.all(tasks);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/me error:", err);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
