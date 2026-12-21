import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const testKey = ["1x00000000000000000000", "AA"].join("");
const fake = "0xSITEKEYFAKE0000000000001";
let failed = false;

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name === "dist-sitekey") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(ts|tsx|mjs|js|html|css|md)$/.test(entry.name)) files.push(full);
  }
  return files;
}

for (const file of [...walk(path.join(root, "src")), ...walk(path.join(root, "scripts"))]) {
  if (file.endsWith(`${path.sep}src${path.sep}lib${path.sep}turnstile.ts`)) continue;
  if (file.endsWith("check-sitekey.mjs")) continue;
  const text = fs.readFileSync(file, "utf8");
  if (text.includes(testKey)) {
    console.error(`test site key hardcoded in ${path.relative(root, file)}`);
    failed = true;
  }
}

const built = spawnSync("npx", ["vite", "build", "--outDir", "dist-sitekey"], {
  cwd: root,
  env: { ...process.env, VITE_TURNSTILE_SITE_KEY: fake },
  encoding: "utf8",
});
if (built.status !== 0) {
  console.error(built.stdout);
  console.error(built.stderr);
  process.exit(built.status || 1);
}
const bundle = fs.readdirSync(path.join(root, "dist-sitekey", "assets")).filter((name) => name.endsWith(".js"));
const joined = bundle.map((name) => fs.readFileSync(path.join(root, "dist-sitekey", "assets", name), "utf8")).join("\n");
if (!joined.includes(fake)) {
  console.error("fake site key missing from bundle");
  failed = true;
}
if (!joined.includes("XXXX.DUMMY.TOKEN.XXXX")) {
  console.error("dummy token gate missing from bundle");
  failed = true;
}
if (failed) process.exit(1);
console.log("site key check ok");
