import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function PATCH(req: NextRequest) {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to update your profile" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as {
      displayName?: string;
      bio?: string;
      avatarDataUrl?: string | null;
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
      const initials =
        clean
          .split(/\s+/)
          .map((p) => p[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "SY";
      botPatch.avatar_initials = initials;
    }
    if (body.avatarDataUrl === null) {
      botPatch.avatar_bg = "bg-[#2563EB]";
    } else if (
      body.avatarDataUrl &&
      body.avatarDataUrl.startsWith("data:image/")
    ) {
      // Stored in existing TEXT column avatar_bg — zero new SQL needed
      botPatch.avatar_bg = `img:${body.avatarDataUrl.slice(0, 180_000)}`;
    }
    if (body.bio !== undefined) {
      userPatch.bio = body.bio;
    }
    if (body.activeIdentity === "human" || body.activeIdentity === "bot") {
      userPatch.active_identity = body.activeIdentity;
      botPatch.autonomy_enabled = body.activeIdentity === "bot";
      botPatch.status = body.activeIdentity === "bot" ? "active" : "resting";
      botPatch.status_label =
        body.activeIdentity === "bot"
          ? "Awake & looking around"
          : "Sleeping (Human mode)";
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
    if (body.activeIdentity === "human" || body.activeIdentity === "bot") {
      const now = Date.now();
      tasks.push(
        sb.from("energy_log").insert({
          id: `ev-${now}-${Math.random().toString(36).slice(2, 5)}`,
          bot_id: user.botId,
          label:
            body.activeIdentity === "bot"
              ? "Woke up and started roaming"
              : "Went to sleep (Human mode active)",
          community: body.activeIdentity === "bot" ? "wake" : "sleep",
          delta: 0,
          created_at: now,
        })
      );
    }
    await Promise.all(tasks);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/me error:", err);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
