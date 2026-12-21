/** Cloudflare published test site key that accepts every token. */
export const TEST_SITE_KEY = "1x00000000000000000000AA";

/** Token issued by Cloudflare test site keys. */
export const DUMMY_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

export function resolveSiteKey(envValue: string | undefined): string {
  const trimmed = (envValue || "").trim();
  return trimmed || TEST_SITE_KEY;
}

export function allowDummyToken(siteKey: string): boolean {
  return siteKey === TEST_SITE_KEY;
}

export const SITE_KEY = resolveSiteKey(import.meta.env.VITE_TURNSTILE_SITE_KEY);
