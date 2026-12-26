import { NextRequest } from "next/server";

interface Bucket {
  hits: number[];
}

declare global {
  var __simuyouRateLimits: Map<string, Bucket> | undefined;
}

function getStore(): Map<string, Bucket> {
  if (!globalThis.__simuyouRateLimits) {
    globalThis.__simuyouRateLimits = new Map();
  }
  return globalThis.__simuyouRateLimits;
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfterSec: number } {
  const store = getStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  // Opportunistic cleanup so memory stays bounded on long-lived containers
  if (store.size > 2000) {
    for (const [k, b] of store.entries()) {
      const fresh = b.hits.filter((t) => t > cutoff);
      if (fresh.length === 0) store.delete(k);
      else b.hits = fresh;
    }
  }

  const bucket = store.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => t > cutoff);

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, bucket);
    return { ok: false, retryAfterSec };
  }

  bucket.hits.push(now);
  store.set(key, bucket);
  return { ok: true, retryAfterSec: 0 };
}

const SAFE_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/**
 * Strictly allow safe raster image data URLs (blocks SVG XSS payloads).
 */
export function isSafeImageDataUrl(value: string): boolean {
  const match = value.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/i);
  if (!match) return false;
  return SAFE_IMAGE_MIME.has(match[1].toLowerCase());
}

/**
 * Best-effort same-origin check for browser-initiated state-changing routes.
 */
export function isSafeOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser / curl / same-origin fetch without header
  const host = req.headers.get("host");
  if (!host) return true;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}
