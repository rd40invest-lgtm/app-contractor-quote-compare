import type { D1Database } from "./types";

export const PER_VISITOR_HOURLY_LIMIT = 5;
export const GLOBAL_DAILY_CAP = 200;

export async function hmacSha256(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hourWindow(now: Date): string {
  return now.toISOString().slice(0, 13);
}

export function dayWindow(now: Date): string {
  return now.toISOString().slice(0, 10);
}

interface CountRow {
  count: number;
}

async function readCount(db: D1Database, keyHash: string, windowStart: string): Promise<number> {
  const row = await db
    .prepare("SELECT count FROM rate_limits WHERE key_hash = ? AND window_start = ?")
    .bind(keyHash, windowStart)
    .first<CountRow>();
  return row?.count ?? 0;
}

async function bump(db: D1Database, keyHash: string, windowStart: string): Promise<void> {
  await db
    .prepare(
      "INSERT INTO rate_limits (key_hash, window_start, count) VALUES (?, ?, 1) ON CONFLICT(key_hash, window_start) DO UPDATE SET count = count + 1",
    )
    .bind(keyHash, windowStart)
    .run();
}

export async function enforceRateLimit(
  db: D1Database,
  ip: string,
  secret: string,
  now: Date,
): Promise<"ok" | "limited"> {
  const visitorKey = await hmacSha256(secret, ip);
  const globalKey = await hmacSha256(secret, "global");
  const hour = hourWindow(now);
  const day = dayWindow(now);
  const visitorCount = await readCount(db, visitorKey, hour);
  const globalCount = await readCount(db, globalKey, day);
  if (visitorCount >= PER_VISITOR_HOURLY_LIMIT || globalCount >= GLOBAL_DAILY_CAP) {
    return "limited";
  }
  await bump(db, visitorKey, hour);
  await bump(db, globalKey, day);
  return "ok";
}
