import { APP_VERSION, CONSENT_VERSION } from "../content/version";
import type { D1Database } from "./types";
import { enforceRateLimit } from "./rate-limit";
import { verifyTurnstile } from "./turnstile";

export const MAX_BODY_BYTES = 4096;
export const RETENTION_MONTHS = 24;

const ORG = new Set(["commercial", "medical", "retail", "community_partner"]);
const JOBS = new Set([
  "",
  "roofing",
  "hvac",
  "paving",
  "electrical",
  "plumbing",
  "painting",
  "general",
  "other",
]);

const ALLOWED_KEYS = new Set([
  "name",
  "email",
  "orgType",
  "jobType",
  "cityArea",
  "bidCount",
  "flagCount",
  "flagHigh",
  "flagMedium",
  "flagNote",
  "isSample",
  "consent",
  "consentVersion",
  "consentAt",
  "appVersion",
  "turnstileToken",
  "companyWebsite",
]);

export interface LeadInput {
  name: string;
  email: string;
  orgType: string;
  jobType: string;
  cityArea: string;
  bidCount: number;
  flagCount: number;
  flagHigh: number;
  flagMedium: number;
  flagNote: number;
  isSample: boolean;
  consent: true;
  consentVersion: string;
  consentAt: string;
  appVersion: string;
  turnstileToken: string;
  companyWebsite: string;
}

function stripControls(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function bad(status: number, code: string): Response {
  return json(status, { ok: false, error: code });
}

export function addMonths(iso: string, months: number): string {
  const date = new Date(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return date.toISOString();
}

function asCount(value: unknown, max: number): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) return null;
  return value;
}

export function parseLead(payload: unknown): { ok: true; lead: LeadInput } | { ok: false; status: number; error: string } {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, status: 400, error: "bad_request" };
  }
  const row = payload as Record<string, unknown>;
  for (const key of Object.keys(row)) {
    if (!ALLOWED_KEYS.has(key)) return { ok: false, status: 400, error: "bad_request" };
  }
  const name = stripControls(String(row.name ?? ""));
  const email = stripControls(String(row.email ?? ""));
  const orgType = stripControls(String(row.orgType ?? ""));
  const jobType = row.jobType === undefined ? "" : stripControls(String(row.jobType));
  const cityArea = row.cityArea === undefined ? "" : stripControls(String(row.cityArea));
  const bidCount = row.bidCount;
  const flagCount = asCount(row.flagCount, 500);
  const flagHigh = asCount(row.flagHigh, 500);
  const flagMedium = asCount(row.flagMedium, 500);
  const flagNote = asCount(row.flagNote, 500);
  const consentAt = stripControls(String(row.consentAt ?? ""));
  const appVersion = stripControls(String(row.appVersion ?? ""));
  const turnstileToken = stripControls(String(row.turnstileToken ?? ""));
  const companyWebsite = stripControls(String(row.companyWebsite ?? ""));
  if (!name || name.length > 100) return { ok: false, status: 400, error: "bad_request" };
  if (
    !email ||
    email.length > 254 ||
    !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)
  ) {
    return { ok: false, status: 400, error: "bad_request" };
  }
  if (!ORG.has(orgType)) return { ok: false, status: 400, error: "bad_request" };
  if (!JOBS.has(jobType)) return { ok: false, status: 400, error: "bad_request" };
  if (cityArea.length > 80) return { ok: false, status: 400, error: "bad_request" };
  if (bidCount !== 2 && bidCount !== 3) return { ok: false, status: 400, error: "bad_request" };
  if (flagCount === null || flagHigh === null || flagMedium === null || flagNote === null) {
    return { ok: false, status: 400, error: "bad_request" };
  }
  if (flagHigh + flagMedium + flagNote !== flagCount) {
    return { ok: false, status: 400, error: "bad_request" };
  }
  if (typeof row.isSample !== "boolean") return { ok: false, status: 400, error: "bad_request" };
  if (row.consent !== true) return { ok: false, status: 400, error: "bad_request" };
  if (row.consentVersion !== CONSENT_VERSION) return { ok: false, status: 400, error: "bad_request" };
  if (!consentAt || Number.isNaN(Date.parse(consentAt))) {
    return { ok: false, status: 400, error: "bad_request" };
  }
  if (!appVersion || appVersion.length > 32) return { ok: false, status: 400, error: "bad_request" };
  return {
    ok: true,
    lead: {
      name,
      email,
      orgType,
      jobType,
      cityArea,
      bidCount,
      flagCount,
      flagHigh,
      flagMedium,
      flagNote,
      isSample: row.isSample,
      consent: true,
      consentVersion: CONSENT_VERSION,
      consentAt: new Date(consentAt).toISOString(),
      appVersion,
      turnstileToken,
      companyWebsite,
    },
  };
}

export async function handleLeadPost(
  request: Request,
  db: D1Database,
  secret: string,
  hmacKey: string,
  now = new Date(),
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  if (request.method !== "POST") return bad(400, "bad_request");
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) return bad(415, "unsupported_media");
  const origin = request.headers.get("origin");
  let expected = "";
  try {
    expected = new URL(request.url).origin;
  } catch {
    return bad(400, "bad_request");
  }
  if (!origin || origin !== expected) return bad(403, "forbidden");
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return bad(413, "too_large");
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return bad(400, "bad_request");
  }
  const parsed = parseLead(payload);
  if (!parsed.ok) return bad(parsed.status, parsed.error);
  const lead = parsed.lead;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const limited = await enforceRateLimit(db, ip, hmacKey, now);
  if (limited === "limited") return bad(429, "too_many");
  if (lead.companyWebsite) return json(201, { ok: true });
  const turnstile = await verifyTurnstile(secret, lead.turnstileToken, undefined, fetchImpl);
  if (!turnstile.ok) return bad(403, "forbidden");
  const createdAt = now.toISOString();
  const purgeAfter = addMonths(createdAt, RETENTION_MONTHS);
  try {
    await db
      .prepare(
        `INSERT INTO leads (
          id, created_at, purge_after, name, email, org_type, job_type, city_area,
          bid_count, flag_count, flag_high, flag_medium, flag_note, is_sample,
          consent_version, consent_at, app_version
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        createdAt,
        purgeAfter,
        lead.name,
        lead.email,
        lead.orgType,
        lead.jobType,
        lead.cityArea,
        lead.bidCount,
        lead.flagCount,
        lead.flagHigh,
        lead.flagMedium,
        lead.flagNote,
        lead.isSample ? 1 : 0,
        lead.consentVersion,
        lead.consentAt,
        lead.appVersion || APP_VERSION,
      )
      .run();
  } catch {
    return bad(503, "unavailable");
  }
  return json(201, { ok: true });
}

export async function purgeExpired(db: D1Database, now: Date): Promise<void> {
  const stamp = now.toISOString();
  const hourCutoff = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString().slice(0, 13);
  const dayCutoff = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await db.prepare("DELETE FROM leads WHERE purge_after < ?").bind(stamp).run();
  await db
    .prepare("DELETE FROM rate_limits WHERE (length(window_start) = 13 AND window_start < ?) OR (length(window_start) = 10 AND window_start < ?)")
    .bind(hourCutoff, dayCutoff)
    .run();
}
