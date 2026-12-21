import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const assetsDir = path.join(root, "dist", "assets");
if (!fs.existsSync(assetsDir)) {
  const built = spawnSync("npx", ["vite", "build"], { cwd: root, stdio: "inherit" });
  if (built.status !== 0) process.exit(built.status || 1);
}

const files = fs.readdirSync(assetsDir).filter((name) => name.endsWith(".js"));
let initial = 0;
let pdf = 0;
const rows = [];
for (const name of files) {
  const bytes = fs.readFileSync(path.join(assetsDir, name));
  const gzip = zlib.gzipSync(bytes).length;
  const isPdf = name.includes("pdf") || bytes.includes(Buffer.from("PDFDocument"));
  rows.push({ name, gzip, isPdf });
  if (isPdf) pdf += gzip;
  else initial += gzip;
}
const limit = 120 * 1024;
console.log("js gzip bytes:");
for (const row of rows) console.log(`${row.isPdf ? "lazy" : "initial"} ${row.gzip} ${row.name}`);
console.log(`initial total ${initial}`);
console.log(`lazy pdf total ${pdf}`);
if (initial > limit) {
  console.error(`initial js ${initial} exceeds ${limit}`);
  process.exit(1);
}
if (pdf === 0) {
  console.error("pdf chunk was not split out");
  process.exit(1);
}
console.log("budget check ok");
