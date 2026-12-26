import crypto from "node:crypto";

const GLOBAL_KEY =
  process.env.ENCRYPTION_KEY ||
  process.env.SESSION_SECRET ||
  "simuyou-dev-local-key-change-in-production-32b";

if (
  process.env.NODE_ENV === "production" &&
  !process.env.ENCRYPTION_KEY &&
  !process.env.SESSION_SECRET
) {
  console.warn(
    "[SimuYou security] ENCRYPTION_KEY / SESSION_SECRET is not set in production. Set a strong 32+ char secret in your host env vars."
  );
}

function deriveAesKey(): Buffer {
  return crypto.createHash("sha256").update(GLOBAL_KEY).digest();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function randomToken(prefix = ""): string {
  return `${prefix}${crypto.randomBytes(24).toString("hex")}`;
}

export function encryptSecret(plain: string): string {
  if (!plain.trim()) return "";
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(payload: string): string {
  if (!payload) return "";
  const parts = payload.split(":");
  if (parts.length !== 3) return "";
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const key = deriveAesKey();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function maskSecret(plain: string): string {
  if (!plain) return "";
  if (plain.length <= 8) return "••••••••";
  return `${plain.slice(0, 4)}••••••${plain.slice(-4)}`;
}
