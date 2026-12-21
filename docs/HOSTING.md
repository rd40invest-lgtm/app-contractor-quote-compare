# Hosting

This Worker can run on its own `*.workers.dev` URL and, later, at `facilityfoundationsgroup.com/tools/contractor-quote-compare/`.

Attaching it to the main site changes DNS or a Worker route. That needs Rob's written approval. This repo does not change the website, DNS, or any Cloudflare account.

## Secrets and the site key

- Worker secret `TURNSTILE_SECRET_KEY` = `replace-with-worker-secret`
- Worker secret `RATE_LIMIT_HMAC_KEY` = `replace-with-long-random-string`
- Build variable `VITE_TURNSTILE_SITE_KEY` = `replace-with-turnstile-site-key`

Local builds with an empty site-key variable use Cloudflare's published test site key. The dummy token fallback runs only when that test key is the key in use. A real site key with no token blocks the export and shows a plain message.

`wrangler.jsonc` has a placeholder D1 database id `00000000-0000-0000-0000-000000000000`. Replace it when the database exists. Do not commit real ids if they are treated as account secrets; the id itself is not a secret, but keep the placeholder until the resource is created.

`ALLOW_FRAME` must stay unset in production. It exists only so a local framed preview can show the tool. Production responses send `frame-ancestors 'none'`.

## Option A (recommended)

1. Create a D1 database named `quote-compare-leads`.
2. Apply `migrations/0001_leads.sql`.
3. Create a Turnstile widget and store the secret as `TURNSTILE_SECRET_KEY`.
4. Generate a long random string and store it as `RATE_LIMIT_HMAC_KEY`.
5. Build with `VITE_TURNSTILE_SITE_KEY` set to the real site key: `npm run build`.
6. Deploy this Worker with Wrangler. `run_worker_first` is true so `handleFetch` strips the base path before static assets are read.
7. Add a Worker Route for `facilityfoundationsgroup.com/tools/contractor-quote-compare/*` pointing at this Worker.
8. Confirm the daily cron `15 8 * * *` is active. It deletes leads past `purge_after` and expired rate-limit rows.

## Option B

Copy `dist/` into the website repo at `tools/contractor-quote-compare/` and keep this Worker only for `POST /tools/contractor-quote-compare/api/leads`.

Extra work that option A does not need:

- The website host must serve the folder at that path, including the font and script files.
- The lead route must still reach this Worker. A route of `/tools/contractor-quote-compare/api/*` can do that, while the rest of the folder stays on the website origin.
- The browser calls the API as same-origin. If the API is on another host, the Worker must allow that origin on purpose. The current check accepts only the request's own origin.
- CSP on the website must allow `https://challenges.cloudflare.com` for the export form.

## Not verified without an account

These need a real Cloudflare account and were not exercised here:

- Worker Route matching on `facilityfoundationsgroup.com`
- D1 in production, including the cron firing on Cloudflare's scheduler
- Turnstile siteverify against a real secret (local and tests use the published test secrets and do not call the network)
- Cache and asset behavior on the Cloudflare edge
