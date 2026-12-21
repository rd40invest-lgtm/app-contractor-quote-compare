import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const raw = JSON.parse(fs.readFileSync(path.join(root, "scripts", "banned-terms.json"), "utf8"));
const join = (parts) => parts.join("");
export const terms = [...raw.fragments.map(join), ...raw.phrases.map(join), ...raw.soft.map(join)];
export const allowExact = raw.allowExact || [];
export const rawTerms = raw;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findHits(text) {
  let cleaned = text;
  for (const allowed of allowExact) cleaned = cleaned.split(allowed).join(" ");
  const hits = [];
  for (const term of terms) {
    const pattern = new RegExp(`\\b${escapeRegExp(term)}\\b`, "i");
    if (pattern.test(cleaned)) hits.push(term);
  }
  return hits;
}

export function extractPdfText(bytes) {
  const latin = Buffer.from(bytes).toString("latin1");
  const streams = [];
  const streamPattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let streamMatch;
  while ((streamMatch = streamPattern.exec(latin))) {
    const raw = Buffer.from(streamMatch[1], "latin1");
    try {
      streams.push(zlib.inflateSync(raw).toString("latin1"));
    } catch {
      streams.push(raw.toString("latin1"));
    }
  }
  const source = streams.join("\n");
  const found = [];
  const hexPattern = /<([0-9A-Fa-f]+)>\s*Tj/g;
  let match;
  while ((match = hexPattern.exec(source))) {
    let text = "";
    for (let i = 0; i < match[1].length; i += 2) {
      text += String.fromCharCode(parseInt(match[1].slice(i, i + 2), 16));
    }
    found.push(text);
  }
  const pattern = /\((?:\\.|[^\\)])*\)\s*Tj/g;
  while ((match = pattern.exec(source))) {
    const inner = match[0].replace(/\)\s*Tj$/, "").slice(1);
    found.push(inner.replace(/\\([()\\])/g, "$1").replace(/\\n/g, " "));
  }
  return found.join("\n");
}
