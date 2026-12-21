import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { findHits, rawTerms } from "./copy-lib.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const termsFile = path.join(root, "scripts", "banned-terms.json");

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name === "dist-sitekey" || entry.name === ".git") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const targets = [
  ...walk(path.join(root, "src")),
  ...walk(path.join(root, "public")),
  ...walk(path.join(root, "docs")),
  ...walk(path.join(root, "scripts")),
  path.join(root, "index.html"),
  path.join(root, "README.md"),
  path.join(root, "package.json"),
  path.join(root, "wrangler.jsonc"),
];

let failed = false;
for (const file of targets) {
  if (!fs.existsSync(file)) continue;
  if (path.resolve(file) === path.resolve(termsFile)) continue;
  if (!/\.(html|md|css|json|jsonc|txt|svg|ts|tsx|mjs|js)$/i.test(file)) continue;
  const hits = findHits(fs.readFileSync(file, "utf8"));
  if (hits.length) {
    failed = true;
    console.error(`copy hit in ${path.relative(root, file)}: ${hits.join(", ")}`);
  }
}

const planted = path.join(os.tmpdir(), `ffg-copy-seed-${process.pid}.txt`);
const seeded = `seed ${rawTerms.fragments[14].join("")} seed`;
fs.writeFileSync(planted, seeded);
const seededHits = findHits(fs.readFileSync(planted, "utf8"));
fs.unlinkSync(planted);
if (seededHits.length === 0) {
  console.error("seeded-failure self-test did not catch a planted term");
  failed = true;
} else {
  console.log(`seeded-failure self-test caught a planted term (${seededHits.length})`);
}

const rendered = spawnSync("npx", ["vite-node", "scripts/scan-rendered.ts"], {
  cwd: root,
  encoding: "utf8",
});
if (rendered.status !== 0) {
  console.error(rendered.stdout);
  console.error(rendered.stderr);
  console.error("rendered text scan failed");
  failed = true;
} else if (rendered.stdout.trim()) {
  console.log(rendered.stdout.trim());
}

if (failed) process.exit(1);
console.log("copy check ok");
