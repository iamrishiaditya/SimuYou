/**
 * Zero-dependency Upstash Redis REST client.
 * Works natively on Vercel Serverless & Edge with zero extra npm packages.
 * Falls back gracefully to in-memory stores whenever UPSTASH_REDIS_REST_* vars aren't set.
 */

export function isRedisConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

export async function redisCmd<T = unknown>(
  args: Array<string | number>
): Promise<T | null> {
  if (!isRedisConfigured()) return null;
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL!.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!.trim();

  try {
    const res = await fetch(baseUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: T; error?: string };
    if (data.error) return null;
    return (data.result ?? null) as T | null;
  } catch {
    return null;
  }
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const raw = await redisCmd<string>(["GET", key]);
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function redisSetJson(
  key: string,
  value: unknown,
  exSeconds?: number
): Promise<boolean> {
  const payload = JSON.stringify(value);
  const args: Array<string | number> = exSeconds
    ? ["SET", key, payload, "EX", exSeconds]
    : ["SET", key, payload];
  const res = await redisCmd<string>(args);
  return res === "OK";
}

export async function redisDel(key: string): Promise<void> {
  await redisCmd(["DEL", key]);
}
