// check-content.mjs: runs after every build over dist/ and fails it on anything that must never ship:
// the first project's vehicle, private identifiers, local paths, tunnel links, keys, an em dash (in any
// spelling), a command flag that smart punctuation turned into an en dash, the attack string from the
// research-paper explainer, publish links, and (in a Vercel production build) any draft blog post.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const root = "dist";
// The one address the site prints: the support mailbox (SITE.support in src/config.ts). Any other fails the build.
const SUPPORT = "support@manualyst.com";
const TEXT = new Set([".html", ".htm", ".xml", ".txt", ".json", ".js", ".css", ".svg", ".webmanifest"]);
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
  [/&mdash;|&#8212;|&#x2014;/i, "an em dash entity"],
  [/\u2013[a-z]/, "an en dash before a word (a command flag that smart punctuation rewrote?)"],
  [/\bwerdz?\b/i, "the owner's handle"],
  [/[A-Za-z0-9._%+-]+@(?!media\b|font-face\b|keyframes\b|import\b|supports\b|layer\b|property\b|container\b)[A-Za-z0-9-]+\.[A-Za-z]{2,}\b/, "an email address", (text, i) => text.startsWith(SUPPORT, i) && !/^(?:[A-Za-z0-9-]|\.[A-Za-z0-9])/.test(text.slice(i + SUPPORT.length, i + SUPPORT.length + 2))],
  [/attacker\.url|curl[^\n<]{0,40}\|\s*(ba)?sh\b/i, "an attack command"],
  [/app\.manualyst\.com/i, "the owner's tunnel host"],
  [/claude\.ai\/(?:artifact|public|code\/artifact)\//i, "a claude.ai publish link"],
  [/a\.co\/d\//, "a personal shopping link"],
  [/\/private\/tmp\/|scratchpad/i, "a local scratch path"],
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

// Drafts: a production build must not contain any. The draft switch (src/lib/drafts.ts) already leaves
// them out; this is the second lock, by the page marker and by each draft's own address.
if (process.env.VERCEL_ENV === "production") {
  const dir = "src/content/blog";
  const drafts = existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith(".md")).filter((f) => !/^draft:\s*false\s*$/m.test(readFileSync(join(dir, f), "utf8").split(/^---\s*$/m)[1] ?? "")).map((f) => f.replace(/\.md$/, ""))
    : [];
  const scan = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) { scan(p); continue; }
      if (!TEXT.has(extname(p))) continue;
      const text = readFileSync(p, "utf8");
      if (/data-draft/.test(text)) problems.push(`${p}: a draft marker in a production build`);
      for (const slug of drafts) if (text.includes(`/blog/${slug}`)) problems.push(`${p}: links the draft post ${slug} in a production build`);
    }
  };
  scan(root);
  for (const slug of drafts) if (existsSync(join(root, "blog", slug))) problems.push(`dist/blog/${slug}: a draft post built for production`);
}
// Turnstile's site key: public/share/turnstile.js must carry the site's own widget key. One of Cloudflare's
// documented test keys passes every check in the browser and the Worker's real secret refuses its token, so a
// live site carrying one has a sign-in and a Report form that never work. A production build on Vercel
// itself (VERCEL=1, which the local and CI builds of the tests do not set) therefore fails on a test key, and
// on the file being missing, since then nothing was checked.
if (process.env.VERCEL_ENV === "production" && process.env.VERCEL === "1") {
  const file = join(root, "share", "turnstile.js");
  if (!existsSync(file)) problems.push(`${file}: missing in a production build on Vercel, so the Turnstile site key cannot be checked`);
  else if (/["'][123]x0{20}[A-F]{2}["']/.test(readFileSync(file, "utf8")))
    problems.push(`${file}: Cloudflare's Turnstile test site key in a production build on Vercel: set TURNSTILE_SITEKEY to the site widget's key`);
}
if (problems.length) {
  console.error(`check-content: ${problems.length} problem(s)\n` + problems.join("\n"));
  process.exit(1);
}
console.log("check-content: dist/ is clean (no vehicle, identifiers, paths, tunnel or publish links, keys, attack strings, em dashes" + (process.env.VERCEL_ENV === "production" ? ", drafts)" : ")"));
