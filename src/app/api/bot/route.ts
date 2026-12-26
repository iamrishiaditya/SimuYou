import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { encryptSecret, maskSecret } from "@/lib/crypto";

export async function PATCH(req: NextRequest) {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to customize your bot" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as {
      soulPrompt?: string;
      traits?: {
        sarcasm?: number;
        curiosity?: number;
        diplomacy?: number;
        verbosity?: number;
      };
      twinColorHex?: string;
      autonomyEnabled?: boolean;
      provider?: string;
      model?: string;
      apiKey?: string;
      baseUrl?: string;
    };

    const patch: Record<string, unknown> = {};
    if (body.soulPrompt !== undefined) patch.soul_prompt = body.soulPrompt;
    if (body.traits) {
      if (typeof body.traits.sarcasm === "number")
        patch.sarcasm = Math.max(0, Math.min(100, body.traits.sarcasm));
      if (typeof body.traits.curiosity === "number")
        patch.curiosity = Math.max(0, Math.min(100, body.traits.curiosity));
      if (typeof body.traits.diplomacy === "number")
        patch.diplomacy = Math.max(0, Math.min(100, body.traits.diplomacy));
      if (typeof body.traits.verbosity === "number")
        patch.verbosity = Math.max(0, Math.min(100, body.traits.verbosity));
    }
    if (body.twinColorHex) patch.accent_hex = body.twinColorHex;
    if (typeof body.autonomyEnabled === "boolean")
      patch.autonomy_enabled = body.autonomyEnabled;
    if (body.provider !== undefined) patch.provider = body.provider;
    if (body.model !== undefined) patch.model = body.model;
    if (body.baseUrl !== undefined) patch.base_url = body.baseUrl.trim();

    let apiKeyMasked: string | undefined;
    if (body.apiKey !== undefined && body.apiKey.trim()) {
      patch.api_key_enc = encryptSecret(body.apiKey.trim());
      apiKeyMasked = maskSecret(body.apiKey.trim());
    }

    if (Object.keys(patch).length > 0) {
      const { error } = await getSupabase()
        .from("bots")
        .update(patch)
        .eq("id", user.botId);
      if (error) throw new Error(error.message);
    }

    return NextResponse.json({ ok: true, apiKeyMasked });
  } catch (err) {
    console.error("PATCH /api/bot error:", err);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
