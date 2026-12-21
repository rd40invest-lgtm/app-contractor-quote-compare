# Privacy notes

For review before launch. This is not the public privacy notice.

## Stored on the server

Only after a visitor checks the consent box and the server accepts the export:

- name
- email
- organization type
- job type, if sent
- city or area, if sent
- bid count (2 or 3)
- total flag count and counts by severity
- whether the sample scenario was loaded
- consent version and consent time
- app version
- created time and purge time (24 months later)

Rows are kept in Cloudflare D1 table `leads`. A daily cron deletes rows whose `purge_after` time has passed.

## Not stored

Contractor names, prices, adjustments, exclusion notes, warranty terms, questions, and the PDF stay on the device. The server does not receive them. IP addresses are used only to build an HMAC-SHA256 rate-limit key and are not stored or written to logs. User-agent strings are not stored. Logs contain a route name, a status code, and a request id.

Rate-limit rows store the hash and a window start, then expire.

## How long

Lead rows are kept for 24 months. A person can ask for deletion at rob@facilityfoundationsgroup.com. `scripts/delete-lead.mjs` deletes by email when Rob runs it.

## What the public privacy notice needs before launch

The page at `https://facilityfoundationsgroup.com/privacy` should say, in words Rob approves:

- the export form collects the fields listed above
- the purpose is to prepare the summary and to follow up about FFG services
- bid details are not received
- records are kept for 24 months
- deletion requests go to rob@facilityfoundationsgroup.com
- the human check is Cloudflare Turnstile on the export form only
- there are no cookies and no analytics in this tool

No server email is sent in v1. `EmailSender` is a no-op slot for a later provider.
