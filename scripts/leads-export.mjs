#!/usr/bin/env node
/**
 * Export lead rows to CSV on your own machine.
 * This file does not call the network unless you run it.
 *
 * Usage:
 *   node scripts/leads-export.mjs --local
 *   node scripts/leads-export.mjs --remote
 */
import { spawnSync } from "node:child_process";

const mode = process.argv.includes("--remote") ? "--remote" : "--local";
const database = process.env.D1_NAME || "quote-compare-leads";
const sql =
  "SELECT id, created_at, purge_after, name, email, org_type, job_type, city_area, bid_count, flag_count, flag_high, flag_medium, flag_note, is_sample, consent_version, consent_at, app_version FROM leads ORDER BY created_at";
const result = spawnSync(
  "npx",
  ["wrangler", "d1", "execute", database, mode, "--command", sql, "--json"],
  { stdio: "inherit" },
);
process.exit(result.status || 0);
