# Contractor Quote Side-by-Side

A free planning aid from Facility Foundations Group. A visitor enters 2 or 3 contractor bids for one job, compares them side by side, and downloads a board-ready PDF summary. The comparison runs in the browser. Export is the only step that asks for contact details.

Draft content: rules, thresholds, question templates, and the sample bids are marked for review before launch. Do not treat them as final operating policy.

## Run locally

```bash
npm ci
npm run dev
```

The dev server listens on port 8080. Open `/tools/contractor-quote-compare/`.

```bash
npm test
npm run build
npm run serve
npm run test:e2e
```

`npm run serve` hosts the production build with the Worker routing and a local database. Set `PORT` if 8080 is busy. Set `ALLOW_FRAME=1` only for a framed local preview. Do not set `ALLOW_FRAME` on the production Worker.

## Secrets

Worker secrets are never committed. Create them in Cloudflare as Worker secrets:

- `TURNSTILE_SECRET_KEY` = `replace-with-worker-secret`
- `RATE_LIMIT_HMAC_KEY` = `replace-with-long-random-string`

Build-time site key:

- `VITE_TURNSTILE_SITE_KEY` = `replace-with-turnstile-site-key`

When the variable is empty, the app uses Cloudflare's published test site key. See `docs/HOSTING.md`.

## Copy rules

User-facing words are checked by `scripts/check-copy.mjs`. Banned fragments are stored only in `scripts/banned-terms.json` and are joined when the check runs. The official offer name "Contractor Quote & Scope Audit" is the one allowed use of that offer name. Insurance is always written as "general liability and workers' compensation insurance".

## Operator scripts

These do nothing unless you run them, and they need your own Wrangler login:

```bash
node scripts/leads-export.mjs --local
node scripts/delete-lead.mjs person@example.org --local
```

Use `--remote` only when you intend to read or delete production rows.

## What stays on the device

Contractor names, prices, notes, warranties, adjustments, and questions stay in the browser. The server stores only the export contact record described in `docs/PRIVACY-NOTES.md`.
