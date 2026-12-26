import { createClient, type SupabaseClient } from "@supabase/supabase-js";

declare global {
  var __simuyouSupabase: SupabaseClient | undefined;
}

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

export function getSupabase(): SupabaseClient {
  if (!globalThis.__simuyouSupabase) {
    const rawUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

    if (!rawUrl || !serviceKey) {
      throw new Error(
        "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables"
      );
    }

    globalThis.__simuyouSupabase = createClient(
      normalizeSupabaseUrl(rawUrl),
      serviceKey.trim(),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return globalThis.__simuyouSupabase;
}
