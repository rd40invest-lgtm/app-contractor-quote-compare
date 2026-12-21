import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const css = fs.readFileSync(path.join(root, "src", "styles.css"), "utf8");
const pairs = JSON.parse(fs.readFileSync(path.join(root, "scripts", "contrast-pairs.json"), "utf8"));
const vars = {};
for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)) {
  vars[match[1]] = match[2].toLowerCase();
}

function lin(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
function ratio(a, b) {
  const high = Math.max(luminance(a), luminance(b));
  const low = Math.min(luminance(a), luminance(b));
  return (high + 0.05) / (low + 0.05);
}

const lines = ["# Contrast pairs", "", "Text pairs need 4.5:1. Graphic and focus pairs need 3:1.", ""];
let failed = false;
function check(group, minimum) {
  lines.push(`## ${group}`, "", "| Pair | Ratio | Minimum | Result |", "| --- | --- | --- | --- |");
  for (const [left, right] of pairs[group]) {
    const a = vars[left];
    const b = vars[right];
    if (!a || !b) {
      failed = true;
      lines.push(`| ${left} / ${right} | missing | ${minimum} | not met |`);
      continue;
    }
    const value = ratio(a, b);
    const ok = value >= minimum;
    if (!ok) failed = true;
    lines.push(`| ${left} ${a} on ${right} ${b} | ${value.toFixed(2)} | ${minimum} | ${ok ? "met" : "not met"} |`);
  }
  lines.push("");
}
check("text", 4.5);
check("graphic", 3);
const brandAmber = vars["--ffg-amber"];
lines.push("## Notes", "");
lines.push(`Brand amber ${brandAmber} is used only for large decorative bars. It is not used for text, icons, or controls.`);
lines.push("The focus ring uses --ffg-focus, a darker shade of the same hue, so the outer ring meets 3:1 on concrete, white, and soft surfaces.");
lines.push("Olive is used for borders and decorative blocks, not for small text.");
fs.mkdirSync(path.join(root, "docs"), { recursive: true });
fs.writeFileSync(path.join(root, "docs", "contrast.md"), lines.join("\n"));
if (failed) {
  console.error("contrast check not met");
  process.exit(1);
}
console.log("contrast check ok");
