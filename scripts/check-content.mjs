// check-content.mjs: runs after every build over dist/ and fails it on anything that must never ship:
// the first project's vehicle, private identifiers, local paths, tunnel links, keys, or an em dash.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const root = "dist";
const TEXT = new Set([".html", ".xml", ".txt", ".json", ".js", ".css", ".svg", ".webmanifest"]);
const rules = [
  [/\bford\b/i, "Ford"],
  [/bronco/i, "Bronco"],
  [/order[- ]guide/i, "order guide"],
  // "VIN" may appear only in the sentences that say one is never sent
  [/\bVIN\b/g, "VIN outside a 'never sent' sentence", (text, i) => /never/i.test(text.slice(Math.max(0, i - 60), i + 20))],
  [/\/Users\//, "a local path"],
  [/\bwerd\b/i, "a username"],
  [/trycloudflare\.com/i, "a tunnel link"],
  [/[?&]k=[A-Za-z0-9_-]{16,}/, "a key in a link"],
  [/\u2014/, "an em dash"],
  [/sk-ant-[A-Za-z0-9]/, "an API key"],
];

const problems = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!TEXT.has(extname(p))) continue;
    const text = readFileSync(p, "utf8");
    for (const [re, what, allowed] of rules) {
      const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
      for (const m of text.matchAll(new RegExp(re.source, flags))) {
        if (allowed && allowed(text, m.index)) continue;
        const at = Math.max(0, m.index - 40);
        problems.push(`${p}: ${what}: ...${text.slice(at, m.index + 60).replace(/\s+/g, " ")}...`);
        break;
      }
    }
  }
}
walk(root);
if (problems.length) {
  console.error(`check-content: ${problems.length} problem(s)\n` + problems.join("\n"));
  process.exit(1);
}
console.log("check-content: dist/ is clean (no vehicle, identifiers, paths, tunnel links, keys or em dashes)");
