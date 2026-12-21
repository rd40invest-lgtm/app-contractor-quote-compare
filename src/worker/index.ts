import { applySecurityHeaders, BASE_PATH } from "./headers";
import { handleLeadPost, purgeExpired } from "./leads";
import type { WorkerEnv } from "./types";
import { createEmailSender } from "./email";

export function routeKind(pathname: string): "redirect" | "api" | "asset" | "outside" {
  if (pathname === "" || pathname === "/" || pathname === BASE_PATH) return "redirect";
  if (pathname === `${BASE_PATH}/api/leads` || pathname.startsWith(`${BASE_PATH}/api/`)) return "api";
  if (pathname === `${BASE_PATH}/` || pathname.startsWith(`${BASE_PATH}/`)) return "asset";
  return "outside";
}

export interface FetchContext {
  waitUntil(promise: Promise<unknown>): void;
}

function requestId(): string {
  return crypto.randomUUID();
}

function logLine(route: string, status: number, id: string): void {
  console.log(JSON.stringify({ route, status, requestId: id }));
}

export async function handleFetch(request: Request, env: WorkerEnv, _ctx?: FetchContext): Promise<Response> {
  const id = requestId();
  const allowFrame = env.ALLOW_FRAME === "1";
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    const response = applySecurityHeaders(new Response("Bad request", { status: 400 }), allowFrame);
    logLine("bad-url", 400, id);
    return response;
  }
  const path = url.pathname;
  if (path === "" || path === "/" || path === BASE_PATH) {
    const response = applySecurityHeaders(
      new Response(null, { status: 302, headers: { Location: `${BASE_PATH}/` } }),
      allowFrame,
    );
    logLine("redirect", 302, id);
    return response;
  }
  if (path === `${BASE_PATH}/api/leads` || path.startsWith(`${BASE_PATH}/api/`)) {
    let response: Response;
    if (path === `${BASE_PATH}/api/leads`) {
      response = await handleLeadPost(
        request,
        env.DB,
        env.TURNSTILE_SECRET_KEY || "",
        env.RATE_LIMIT_HMAC_KEY || "",
      );
    } else {
      response = new Response(JSON.stringify({ ok: false, error: "not_found" }), {
        status: 404,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const secured = applySecurityHeaders(response, allowFrame, true);
    logLine("api", secured.status, id);
    return secured;
  }
  if (path === `${BASE_PATH}/` || path.startsWith(`${BASE_PATH}/`)) {
    const stripped = path.slice(BASE_PATH.length) || "/";
    const rewritten = new URL(request.url);
    rewritten.pathname = stripped;
    const assetResponse = await env.ASSETS.fetch(new Request(rewritten.toString(), request));
    const secured = applySecurityHeaders(assetResponse, allowFrame);
    logLine("asset", secured.status, id);
    return secured;
  }
  const missing = applySecurityHeaders(new Response("Not found", { status: 404 }), allowFrame);
  logLine("outside", 404, id);
  return missing;
}

export async function handleScheduled(env: WorkerEnv, now = new Date()): Promise<void> {
  await purgeExpired(env.DB, now);
}

const worker = {
  async fetch(request: Request, env: WorkerEnv, ctx: FetchContext): Promise<Response> {
    createEmailSender();
    return handleFetch(request, env, ctx);
  },
  async scheduled(_event: unknown, env: WorkerEnv): Promise<void> {
    await handleScheduled(env, new Date());
  },
};

export default worker;
