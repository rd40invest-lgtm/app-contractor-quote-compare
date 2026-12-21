export const TEST_SECRET_PASS = "1x0000000000000000000000000000000AA";
export const TEST_SECRET_FAIL = "2x0000000000000000000000000000000AA";

export interface TurnstileResult {
  ok: boolean;
}

/**
 * Test secrets are the published Cloudflare test keys and are decided locally.
 * Any other secret is checked with Cloudflare siteverify.
 */
export async function verifyTurnstile(
  secret: string,
  token: string,
  remoteip: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileResult> {
  if (!token) return { ok: false };
  if (secret === TEST_SECRET_PASS) return { ok: true };
  if (secret === TEST_SECRET_FAIL) return { ok: false };
  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);
  if (remoteip) body.set("remoteip", remoteip);
  const response = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) return { ok: false };
  const payload = (await response.json()) as { success?: boolean };
  return { ok: payload.success === true };
}
