import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const skip = new Set(["node_modules", "dist", "dist-sitekey", ".git", "test-results", "playwright-report"]);
const allow = new Set([
  ["1x0000000000000000000000000000000", "AA"].join(""),
  ["2x0000000000000000000000000000000", "AA"].join(""),
  ["XXXX.DUMMY.", "TOKEN.XXXX"].join(""),
]);

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const patterns = [
  ["-----BEGIN", " PRIVATE KEY-----"].join(""),
  /AKIA[0-9A-Z]{16}/,
];

let failed = false;
for (const file of walk(root)) {
  if (!/\.(md|json|jsonc|ts|tsx|mjs|js|html|css|txt|yml|yaml)$/.test(file)) continue;
  const text = fs.readFileSync(file, "utf8");
  if (text.includes(patterns[0])) {
    console.error(`private key block in ${path.relative(root, file)}`);
    failed = true;
  }
  if (patterns[1].test(text)) {
    console.error(`cloud key id in ${path.relative(root, file)}`);
    failed = true;
  }
  for (const key of ["TURNSTILE_SECRET_KEY", "RATE_LIMIT_HMAC_KEY"]) {
    const match = text.match(new RegExp(`${key}\\s*[:=]\\s*["']([^"']+)["']`));
    if (!match) continue;
    const value = match[1];
    if (allow.has(value)) continue;
    if (/replace-with|placeholder|not-a-secret|local-dev/i.test(value)) continue;
    console.error(`unexpected secret assignment in ${path.relative(root, file)}`);
    failed = true;
  }
}

const ignore = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
for (const needed of [".dev.vars", ".wrangler/", "node_modules/", "dist/"]) {
  if (!ignore.includes(needed)) {
    console.error(`gitignore missing ${needed}`);
    failed = true;
  }
}
if (failed) process.exit(1);
console.log("secret scan ok");
