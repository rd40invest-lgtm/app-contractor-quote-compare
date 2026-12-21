import { afterEach, describe, expect, it, vi } from "vitest";
import { CONSENT_VERSION } from "../../src/content/version";
import { handleFetch, handleScheduled, routeKind } from "../../src/worker/index";
import { MemoryD1 } from "../../src/worker/memory-db";
import { TEST_SECRET_FAIL, TEST_SECRET_PASS } from "../../src/worker/turnstile";
import type { WorkerEnv } from "../../src/worker/types";

const HMAC = "test-hmac-placeholder";

function envFor(db = new MemoryD1(), secret = TEST_SECRET_PASS): WorkerEnv & { seen: string[] } {
  const seen: string[] = [];
  return {
    seen,
    DB: db,
    TURNSTILE_SECRET_KEY: secret,
    RATE_LIMIT_HMAC_KEY: HMAC,
    ASSETS: {
      fetch: async (request: Request) => {
        seen.push(new URL(request.url).pathname);
        const path = new URL(request.url).pathname;
        if (path === "/" || path.startsWith("/assets/")) {
          return new Response(path === "/" ? "home" : "file", { status: 200 });
        }
        return new Response("home", { status: 200 });
      },
    },
  };
}

function leadBody(extra: Record<string, unknown> = {}) {
  return {
    name: "Ada Treasurer",
    email: "ada@example.org",
    orgType: "community_partner",
    jobType: "roofing",
    cityArea: "Metro Atlanta",
    bidCount: 3,
    flagCount: 2,
    flagHigh: 1,
    flagMedium: 1,
    flagNote: 0,
    isSample: false,
    consent: true,
    consentVersion: CONSENT_VERSION,
    consentAt: "2026-12-21T15:00:00.000Z",
    appVersion: "1.0.0",
    turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
    companyWebsite: "",
    ...extra,
  };
}

function post(body: unknown, headers: Record<string, string> = {}, url = "https://facilityfoundationsgroup.com/tools/contractor-quote-compare/api/leads") {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://facilityfoundationsgroup.com",
      "cf-connecting-ip": "203.0.113.10",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("routing", () => {
  it("classifies the empty path and the bare base as redirects", () => {
    expect(routeKind("")).toBe("redirect");
    expect(routeKind("/")).toBe("redirect");
    expect(routeKind("/tools/contractor-quote-compare")).toBe("redirect");
  });

  it("redirects slash, empty-equivalent root, and the base path", async () => {
    const env = envFor();
    for (const url of ["https://example.com/", "https://example.com/tools/contractor-quote-compare"]) {
      const response = await handleFetch(new Request(url), env);
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/tools/contractor-quote-compare/");
      expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    }
    expect(env.seen).toEqual([]);
  });

  it("sends the lead route to the API and never to assets", async () => {
    const env = envFor();
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line) => {
      logs.push(String(line));
    });
    const response = await handleFetch(post(leadBody()), env);
    expect(response.status).toBe(201);
    expect(env.seen).toEqual([]);
    expect(logs.join("\n")).not.toContain("Ada");
    expect(logs.join("\n")).not.toContain("203.0.113.10");
    expect(logs.join("\n")).not.toContain("DUMMY");
  });

  it("strips the base path before fetching assets and adds security headers", async () => {
    const env = envFor();
    const root = await handleFetch(new Request("https://example.com/tools/contractor-quote-compare/"), env);
    const asset = await handleFetch(
      new Request("https://example.com/tools/contractor-quote-compare/assets/index-abc.js"),
      env,
    );
    expect(root.status).toBe(200);
    expect(asset.status).toBe(200);
    expect(env.seen).toEqual(["/", "/assets/index-abc.js"]);
    expect(root.headers.get("x-content-type-options")).toBe("nosniff");
    expect(root.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(root.headers.get("permissions-policy")).toContain("camera=()");
  });

  it("returns 404 outside the base path", async () => {
    const env = envFor();
    const response = await handleFetch(new Request("https://example.com/other"), env);
    expect(response.status).toBe(404);
    expect(env.seen).toEqual([]);
  });
});

describe("leads", () => {
  it("stores only the allowed lead fields", async () => {
    const db = new MemoryD1();
    const env = envFor(db);
    const response = await handleFetch(post(leadBody()), env);
    expect(response.status).toBe(201);
    expect(db.leads).toHaveLength(1);
    const row = db.leads[0];
    expect(Object.keys(row).sort()).toEqual(
      [
        "app_version",
        "bid_count",
        "city_area",
        "consent_at",
        "consent_version",
        "created_at",
        "email",
        "flag_count",
        "flag_high",
        "flag_medium",
        "flag_note",
        "id",
        "is_sample",
        "job_type",
        "name",
        "org_type",
        "purge_after",
      ].sort(),
    );
    const dump = JSON.stringify({ leads: db.leads, rates: db.rates });
    expect(dump).not.toContain("Sample Contractor");
    expect(dump).not.toContain("18000");
    expect(dump).not.toContain("203.0.113.10");
    expect(db.rates.every((rate) => rate.key_hash !== "203.0.113.10")).toBe(true);
    expect(db.rates[0]?.key_hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects bad requests and accepts a filled honeypot without storing", async () => {
    const db = new MemoryD1();
    const env = envFor(db);
    expect((await handleFetch(new Request("https://example.com/tools/contractor-quote-compare/api/leads"), env)).status).toBe(400);
    expect(
      (
        await handleFetch(
          post("{}", { "content-type": "text/plain" }),
          env,
        )
      ).status,
    ).toBe(415);
    expect((await handleFetch(post("x".repeat(5000)), env)).status).toBe(413);
    expect((await handleFetch(post(leadBody(), { origin: "https://evil.example" }), env)).status).toBe(403);
    expect((await handleFetch(post(leadBody({ price: 10 })), env)).status).toBe(400);
    expect((await handleFetch(post(leadBody({ orgType: "school" })), env)).status).toBe(400);
    expect((await handleFetch(post(leadBody({ consent: false })), env)).status).toBe(400);
    expect((await handleFetch(post(leadBody({ consentVersion: "nope" })), env)).status).toBe(400);
    const honeypot = await handleFetch(post(leadBody({ companyWebsite: "https://spam.example" })), env);
    expect(honeypot.status).toBe(201);
    expect(db.leads).toHaveLength(0);
  });

  it("refuses a failed human check and limits the 6th submit", async () => {
    const denied = new MemoryD1();
    const denyEnv = envFor(denied, TEST_SECRET_FAIL);
    const refused = await handleFetch(post(leadBody()), denyEnv);
    expect(refused.status).toBe(403);
    expect(denied.leads).toHaveLength(0);

    const db = new MemoryD1();
    const env = envFor(db);
    for (let n = 0; n < 5; n += 1) {
      const response = await handleFetch(post(leadBody({ email: `ada${n}@example.org` })), env);
      expect(response.status).toBe(201);
    }
    const limited = await handleFetch(post(leadBody({ email: "ada6@example.org" })), env);
    expect(limited.status).toBe(429);
    expect(db.leads).toHaveLength(5);
  });

  it("purges old leads and expired limit rows", async () => {
    const db = new MemoryD1();
    db.leads.push({
      id: "old",
      created_at: "2020-01-01T00:00:00.000Z",
      purge_after: "2022-01-01T00:00:00.000Z",
      name: "Old",
      email: "old@example.org",
      org_type: "commercial",
      job_type: "roofing",
      city_area: "",
      bid_count: 2,
      flag_count: 0,
      flag_high: 0,
      flag_medium: 0,
      flag_note: 0,
      is_sample: 0,
      consent_version: CONSENT_VERSION,
      consent_at: "2020-01-01T00:00:00.000Z",
      app_version: "1.0.0",
    });
    db.leads.push({
      ...db.leads[0],
      id: "new",
      email: "new@example.org",
      purge_after: "2030-01-01T00:00:00.000Z",
    });
    db.rates.push({ key_hash: "abc", window_start: "2020-01-01T00", count: 1 });
    db.rates.push({ key_hash: "def", window_start: "2030-01-01T00", count: 1 });
    await handleScheduled({ ...envFor(db) }, new Date("2026-12-21T12:00:00.000Z"));
    expect(db.leads.map((row) => row.id)).toEqual(["new"]);
    expect(db.rates.map((row) => row.key_hash)).toEqual(["def"]);
  });
});
