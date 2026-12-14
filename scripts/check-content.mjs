// check-content.mjs: runs after every build over dist/ and fails it on anything that must never ship:
// the first project's vehicle, private identifiers, local paths, tunnel links, keys, an em dash (in any
// spelling), a command flag that smart punctuation turned into an en dash, the attack string from the
// research-paper explainer, publish links, and (in a Vercel production build) any draft blog post.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import { createHash } from "node:crypto";
import { findPrivate } from "./private-tokens.mjs";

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
  [/trycloudflare\.com/i, "a tunnel link"],
  [/[?&]k=[A-Za-z0-9_-]{16,}/, "a key in a link"],
  [/\u2014/, "an em dash"],
  [/&mdash;|&#8212;|&#x2014;/i, "an em dash entity"],
  [/\u2013[a-z]/, "an en dash before a word (a command flag that smart punctuation rewrote?)"],
  [/[A-Za-z0-9._%+-]+@(?!media\b|font-face\b|keyframes\b|import\b|supports\b|layer\b|property\b|container\b)[A-Za-z0-9-]+\.[A-Za-z]{2,}\b/, "an email address", (text, i) => text.startsWith(SUPPORT, i) && !/^(?:[A-Za-z0-9-]|\.[A-Za-z0-9])/.test(text.slice(i + SUPPORT.length, i + SUPPORT.length + 2))],
  [/attacker\.url|curl[^\n<]{0,40}\|\s*(ba)?sh\b/i, "an attack command"],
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
    // The username, the handle and the tunnel host, by their hashes (scripts/private-tokens.mjs). The excerpt
    // is left out so the build log does not print them either.
    const hit = findPrivate(text, { build: true })[0];
    if (hit) problems.push(`${p}: ${hit.what} (at character ${hit.index})`);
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
// The download page's policy (#192): vercel.json serves /download/mac under a Content-Security-Policy that
// allows inline scripts by sha256 hash only, and scripts from named hosts only. The hashes are of the bytes a
// build emits, so they go stale with any change to an inline script of the layout, and a page that ships a
// script its policy refuses loses its theme, its menu or its download without a word. So every build holds
// the page it made to the policy beside it: each inline script's hash and each outside script's host must be
// in script-src, or the build fails and prints what to add. This is also what stops a new script of the
// layout from shipping before the policy knows it. A script's own requests (connect-src) cannot be read
// from the markup; those stay a matter for the tests and a look at the console, with one exception: the
// analytics loader names what it adds and where that reports to, so both are checked here (below).
{
  const page = join(root, "download", "mac", "index.html");
  if (existsSync(page)) {
    const entry = existsSync("vercel.json") ? (JSON.parse(readFileSync("vercel.json", "utf8")).headers ?? []).find((e) => /download\/mac/.test(e.source) && e.headers.some((h) => h.key.toLowerCase() === "content-security-policy")) : null;
    const csp = entry?.headers.find((h) => h.key.toLowerCase() === "content-security-policy").value;
    if (!csp) problems.push(`${page}: no vercel.json with a Content-Security-Policy for /download/mac beside the build, so the page's scripts cannot be checked against it`);
    else {
      const allowed = new Set((csp.split(";").map((d) => d.trim().split(/\s+/)).find((d) => d[0] === "script-src") ?? []).slice(1));
      const html = readFileSync(page, "utf8");
      const missing = [];
      for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        const attr = (name) => m[1].match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find((v) => v !== undefined);
        const src = attr("src");
        if (src !== undefined) {
          // The site's own files are 'self'; anything else must name its origin in the policy.
          if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(src)) {
            const origin = new URL(src, "https://manualyst.com").origin;
            if (!allowed.has(origin)) missing.push(origin);
          }
          continue;
        }
        const type = (attr("type") ?? "").toLowerCase();
        // Data blocks (JSON-LD) are never run, so no policy has to allow them.
        if (type && type !== "module" && type !== "text/javascript") continue;
        const hash = `'sha256-${createHash("sha256").update(m[2], "utf8").digest("base64")}'`;
        if (!allowed.has(hash)) missing.push(hash);
      }
      if (missing.length) problems.push(`${page}: ${missing.length} script(s) the page's policy in vercel.json refuses. Add to script-src of the /download/mac entry: ${[...new Set(missing)].join(" ")}`);
      // The analytics loader (public/analytics.js, #203) is a file of the site's own, so the markup shows
      // only 'self': the script it adds and the address that script reports to are named in the loader. A
      // page that carries the loader must allow both, or the live page logs a refusal on every visit. The
      // pages load it minified under a hashed name in /_astro/ (scripts/fingerprint-assets.mjs), built from
      // the same source as dist/analytics.js, which is read here.
      if (/<script\b[^>]*\bsrc\s*=\s*["']?\/(?:_astro\/site-analytics\.[A-Za-z0-9]+|analytics)\.js\b/i.test(html)) {
        const loader = existsSync(join(root, "analytics.js")) ? readFileSync(join(root, "analytics.js"), "utf8") : "";
        const named = (name) => loader.match(new RegExp(`\\b${name}\\s*=\\s*"(https://[^"/]+)`))?.[1];
        const connect = new Set((csp.split(";").map((d) => d.trim().split(/\s+/)).find((d) => d[0] === "connect-src") ?? []).slice(1));
        const script = named("BEACON_SRC");
        const endpoint = named("BEACON_ENDPOINT");
        if (!script || !endpoint) problems.push(`${page}: loads /analytics.js, but dist/analytics.js does not name BEACON_SRC and BEACON_ENDPOINT, so the page's policy cannot be checked for them`);
        else {
          if (!allowed.has(script)) problems.push(`${page}: loads /analytics.js, which adds a script from ${script}. Add it to script-src of the /download/mac entry in vercel.json`);
          if (!connect.has(endpoint)) problems.push(`${page}: loads /analytics.js, whose beacon reports to ${endpoint}. Add it to connect-src of the /download/mac entry in vercel.json`);
        }
      }
    }
  }
}
// The analytics token (#203): public/analytics.js carries the token of the site in Cloudflare Web Analytics.
// With the placeholder (or anything that is not a token) the live site would load the beacon and count
// nothing, without a word. As for Turnstile's key above: a production build on Vercel itself fails on it,
// and on the file being missing; local builds, CI and previews are not stopped (and never load the beacon).
if (process.env.VERCEL_ENV === "production" && process.env.VERCEL === "1") {
  const file = join(root, "analytics.js");
  if (!existsSync(file)) problems.push(`${file}: missing in a production build on Vercel, so the analytics token cannot be checked`);
  else {
    const token = readFileSync(file, "utf8").match(/\bANALYTICS_TOKEN\s*=\s*"([^"]*)"/)?.[1];
    if (token === undefined || !/^[0-9a-f]{32}$/.test(token) || /^(.)\1{31}$/.test(token))
      problems.push(`${file}: ANALYTICS_TOKEN is the placeholder, or not a token, in a production build on Vercel: set it to the token of the site in Cloudflare Web Analytics`);
  }
}
// Downloads behind sign-in (#192): from 0.1.11 the site's text says that the download and the app's updates
// need a Manualyst account, on pages that are not behind PUBLIC_DOWNLOADS. A production build on Vercel
// without PUBLIC_DOWNLOADS=signin would put that text above a page that offers no download, without a
// word. So that build fails unless the page it made is the sign-in one. Local builds, CI and previews are
// not stopped: the tests build the page without the switch on purpose.
if (process.env.VERCEL_ENV === "production" && process.env.VERCEL === "1") {
  const page = join(root, "download", "mac", "index.html");
  if (!existsSync(page)) problems.push(`${page}: missing in a production build on Vercel, so the download page cannot be checked for sign-in`);
  else if (!/\bdata-downloads="signin"/.test(readFileSync(page, "utf8")))
    problems.push(`${page}: not the sign-in download page in a production build on Vercel: set PUBLIC_DOWNLOADS=signin for Production in the Vercel project`);
}
if (problems.length) {
  console.error(`check-content: ${problems.length} problem(s)\n` + problems.join("\n"));
  process.exit(1);
}
console.log("check-content: dist/ is clean (no vehicle, identifiers, paths, tunnel or publish links, keys, attack strings, em dashes" + (process.env.VERCEL_ENV === "production" ? ", drafts)" : ")"));
