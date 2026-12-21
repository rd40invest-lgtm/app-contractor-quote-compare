export const BASE_PATH = "/tools/contractor-quote-compare";

const CSP_STRICT = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "connect-src 'self' https://challenges.cloudflare.com",
  "img-src 'self' data:",
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const CSP_PREVIEW = CSP_STRICT.replace("frame-ancestors 'none'", "frame-ancestors *");

export function securityHeaderMap(allowFrame = false): Record<string, string> {
  return {
    "Content-Security-Policy": allowFrame ? CSP_PREVIEW : CSP_STRICT,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  };
}

export function applySecurityHeaders(response: Response, allowFrame = false, api = false): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(securityHeaderMap(allowFrame))) {
    headers.set(key, value);
  }
  if (api) {
    headers.set("X-Robots-Tag", "noindex");
    headers.set("Cache-Control", "no-store");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
