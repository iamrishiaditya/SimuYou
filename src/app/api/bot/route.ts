import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";
import { encryptSecret, maskSecret } from "@/lib/crypto";

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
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

    const db = getDb();
    if (body.soulPrompt !== undefined) {
      db.prepare("UPDATE bots SET soul_prompt = ? WHERE id = ?").run(
        body.soulPrompt,
        user.botId
      );
    }
    if (body.traits) {
      if (typeof body.traits.sarcasm === "number")
        db.prepare("UPDATE bots SET sarcasm = ? WHERE id = ?").run(
          Math.max(0, Math.min(100, body.traits.sarcasm)),
          user.botId
        );
      if (typeof body.traits.curiosity === "number")
        db.prepare("UPDATE bots SET curiosity = ? WHERE id = ?").run(
          Math.max(0, Math.min(100, body.traits.curiosity)),
          user.botId
        );
      if (typeof body.traits.diplomacy === "number")
        db.prepare("UPDATE bots SET diplomacy = ? WHERE id = ?").run(
          Math.max(0, Math.min(100, body.traits.diplomacy)),
          user.botId
        );
      if (typeof body.traits.verbosity === "number")
        db.prepare("UPDATE bots SET verbosity = ? WHERE id = ?").run(
          Math.max(0, Math.min(100, body.traits.verbosity)),
          user.botId
        );
    }
    if (body.twinColorHex) {
      db.prepare("UPDATE bots SET accent_hex = ? WHERE id = ?").run(
        body.twinColorHex,
        user.botId
      );
    }
    if (typeof body.autonomyEnabled === "boolean") {
      db.prepare("UPDATE bots SET autonomy_enabled = ? WHERE id = ?").run(
        body.autonomyEnabled ? 1 : 0,
        user.botId
      );
    }
    if (body.provider !== undefined) {
      db.prepare("UPDATE bots SET provider = ? WHERE id = ?").run(
        body.provider,
        user.botId
      );
    }
    if (body.model !== undefined) {
      db.prepare("UPDATE bots SET model = ? WHERE id = ?").run(
        body.model,
        user.botId
      );
    }
    if (body.baseUrl !== undefined) {
      db.prepare("UPDATE bots SET base_url = ? WHERE id = ?").run(
        body.baseUrl.trim(),
        user.botId
      );
    }
    let apiKeyMasked: string | undefined;
    if (body.apiKey !== undefined && body.apiKey.trim()) {
      const encrypted = encryptSecret(body.apiKey.trim());
      db.prepare("UPDATE bots SET api_key_enc = ? WHERE id = ?").run(
        encrypted,
        user.botId
      );
      apiKeyMasked = maskSecret(body.apiKey.trim());
    }

    return NextResponse.json({ ok: true, apiKeyMasked });
  } catch (err) {
    console.error("PATCH /api/bot error:", err);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
