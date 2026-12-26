// check-deploy.mjs: run by hand before a deploy (npm run check:deploy). A release's texts are written before its last
// numbers are measured: the post then carries <N1>, <N2> ... in their places, and a ledger, the calendar or the README
// says that they are owed. The build and npm test pass with them, on purpose, so this is what stops a deploy: it lists
// each place in src/, content/ and README.md and exits 1, or says that nothing is missing and exits 0.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const MISSING = /(?:<|&lt;|&#x3C;)N\d+(?:>|&gt;|&#x3E;)|\bowed\b/i;

/** The lines of a text that still wait for a number: [{line, text}]. */
export const waiting = (text) => text.split("\n").flatMap((t, i) => (MISSING.test(t) ? [{ line: i + 1, text: t.trim().slice(0, 140) }] : []));

const filesOf = (path) => (statSync(path).isDirectory() ? readdirSync(path).flatMap((f) => filesOf(join(path, f))) : /\.(?:md|astro|ts|js|mjs|json)$/.test(path) ? [path] : []);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const found = ["src", "content", "README.md"].flatMap((p) => filesOf(join(ROOT, p))).flatMap((f) => waiting(readFileSync(f, "utf8")).map((w) => `${relative(ROOT, f)}:${w.line}: ${w.text}`));
  if (found.length) {
    console.error(`check-deploy: do not deploy yet, ${found.length} ${found.length === 1 ? "line waits" : "lines wait"} for a number:\n${found.join("\n")}`);
    process.exit(1);
  }
  console.log("check-deploy: no text waits for a number");
}
