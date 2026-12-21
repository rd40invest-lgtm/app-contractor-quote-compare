#!/usr/bin/env node
/**
 * Delete lead rows for one email address.
 * This file does not call the network unless you run it.
 *
 * Usage: node scripts/delete-lead.mjs person@example.org --local
 */
import { spawnSync } from "node:child_process";

const email = process.argv[2] || "";
if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)) {
  console.error("Usage: node scripts/delete-lead.mjs person@example.org [--local|--remote]");
  process.exit(1);
}
const mode = process.argv.includes("--remote") ? "--remote" : "--local";
const database = process.env.D1_NAME || "quote-compare-leads";
const sql = `DELETE FROM leads WHERE email = '${email}'`;
const result = spawnSync(
  "npx",
  ["wrangler", "d1", "execute", database, mode, "--command", sql, "--json"],
  { stdio: "inherit" },
);
process.exit(result.status || 0);
