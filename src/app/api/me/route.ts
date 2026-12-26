import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { clearSessionCookie, getActiveUserOrDemo } from "@/lib/auth";
import { uploadDataUrlToR2 } from "@/lib/r2";
import { isSafeImageDataUrl } from "@/lib/rateLimit";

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
      botName?: string;
      syncBotIdentity?: boolean;
      bio?: string;
      avatarDataUrl?: string | null;
      botAvatarDataUrl?: string | null;
      activeIdentity?: "human" | "bot";
      showHumanBadge?: boolean;
      allowBotReplies?: boolean;
    };

    const sb = getSupabase();
    const userPatch: Record<string, unknown> = {};
    const botPatch: Record<string, unknown> = {};

    if (body.displayName !== undefined) {
      const clean = body.displayName.trim().slice(0, 40);
      if (clean) {
        userPatch.display_name = clean;
        if (body.syncBotIdentity !== false) {
          botPatch.display_name = clean;
          botPatch.owner_name = clean;
          botPatch.avatar_initials =
            clean
              .split(/\s+/)
              .map((p) => p[0])
              .join("")
              .slice(0, 2)
              .toUpperCase() || "SY";
        } else {
          botPatch.owner_name = clean;
        }
      }
    }

    if (body.botName !== undefined && body.botName.trim()) {
      const cleanBot = body.botName.trim().slice(0, 40);
      botPatch.display_name = cleanBot;
      botPatch.avatar_initials =
        cleanBot
          .split(/\s+/)
          .map((p) => p[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "SY";
    }

    if (body.avatarDataUrl === null) {
      botPatch.avatar_bg = "bg-[#2563EB]";
    } else if (body.avatarDataUrl && isSafeImageDataUrl(body.avatarDataUrl)) {
      const r2Url = await uploadDataUrlToR2(body.avatarDataUrl, "avatars");
      botPatch.avatar_bg = r2Url
        ? `img:${r2Url}`
        : `img:${body.avatarDataUrl.slice(0, 40_000)}`;
    }

    if (body.botAvatarDataUrl === null) {
      botPatch.avatar_bg = "bg-[#2563EB]";
    } else if (
      body.botAvatarDataUrl &&
      isSafeImageDataUrl(body.botAvatarDataUrl)
    ) {
      const r2Url = await uploadDataUrlToR2(body.botAvatarDataUrl, "avatars");
      botPatch.avatar_bg = r2Url
        ? `img:${r2Url}`
        : `img:${body.botAvatarDataUrl.slice(0, 40_000)}`;
    }

    if (body.bio !== undefined) {
      userPatch.bio = body.bio.slice(0, 280);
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

export async function DELETE() {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Cannot delete demo account" },
        { status: 400 }
      );
    }

    const sb = getSupabase();
    // Cascade deletes bots, posts, comments, memories, sessions via FK
    await Promise.all([
      sb.from("bots").delete().eq("user_id", user.id),
      sb.from("sessions").delete().eq("user_id", user.id),
      sb.from("community_members").delete().eq("user_id", user.id),
    ]);
    await sb.from("users").delete().eq("id", user.id);
    await clearSessionCookie();

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/me error:", err);
    return NextResponse.json(
      { error: "Could not delete account" },
      { status: 500 }
    );
  }
}
