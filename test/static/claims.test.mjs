// claims.test.mjs: two content rules the review of 2026-11-30 found broken, checked on the production build.
// 1. A feature that works only from the source (a tunnel, guest links, the terminal client and its
//    --no-web; the phone link is in the app from 0.1.15) is never presented as part of the Mac app: every paragraph, list item or cell that names one also
//    says "source", except on the pages that are about running from the source as a whole (each says so at the
//    top, which is checked too) and What's new's development log (its lede says so).
// 2. Where the site lists what leaves the computer (Privacy, How it works), it names the Mac app's update check
//    and whom it asks: from 0.1.11 Manualyst's own service, as the signed-in Manualyst account (before, GitHub,
//    which the pages now name only for older copies). Privacy had left it out, and How it works called it
//    "Setup's".
// 3. The Mac app needs macOS 13: its Electron does, whatever an older Info.plist said (app issue #207). No page
//    asks for less, and each page that states the requirement states this one.
// Negatives on a mutated copy of dist/ must each be caught.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const SOURCE_ONLY = /\btunnel|guest link|--no-web|terminal client/i;
// Pages about running from the source as a whole; their first paragraph must say so.
const SOURCE_PAGES = ["/docs/cli", "/docs/quick-start"];
// /docs/phone is about the app's phone link, a quick tunnel, and says itself which part is from the source.
const MIXED_PAGES = ["/docs/phone"];
const UPDATE_PAGES = ["/privacy", "/how-it-works"];
// Where the requirement is stated; /llms.txt is read as a file. Recordings need macOS 14, so 14 is said too.
const MACOS_PAGES = ["/", "/download/mac", "/compare/notebooklm", "/docs/recordings", "/whats-new"];
const TOO_OLD = /macOS (?:10|11|12)\b/;

const blocks = (page) =>
  page.root
    .querySelectorAll("main p, main li, main td, main dd")
    .filter((el) => !el.querySelector("p, li"))
    .map((el) => el.text.replace(/\s+/g, " ").trim());

export function claimProblems(dist) {
  const problems = [];
  const all = pages(dist);
  const by = new Map(all.map((p) => [p.path, p]));
  for (const page of all) {
    if (SOURCE_PAGES.includes(page.path) || MIXED_PAGES.includes(page.path) || page.path === "/whats-new") continue;
    for (const t of blocks(page)) if (SOURCE_ONLY.test(t) && !/\bsource\b/i.test(t)) problems.push(`${page.path}: a source-only feature without "from the source": "${t.slice(0, 140)}"`);
  }
  for (const path of SOURCE_PAGES) {
    // The first paragraph of the page's own text, after the title block.
    const first = by.get(path)?.root.querySelectorAll("article.prose > p").map((p) => p.text.replace(/\s+/g, " "))[0];
    if (!first || !/\bsource\b/i.test(first)) problems.push(`${path}: the first paragraph does not say it is from the source`);
  }
  for (const path of MIXED_PAGES) {
    const text = by.get(path)?.root.querySelector("article.prose")?.text.replace(/\s+/g, " ") ?? "";
    if (!text.includes("From 0.1.15 the Mac app can make a link to itself for your phone.") || !text.includes("Guest links are from the source only.")) problems.push(`${path}: does not say what is in the app and what is from the source only`);
  }
  const lede = by.get("/whats-new")?.root.querySelector(".lede")?.text ?? "";
  if (!/from the source/i.test(lede)) problems.push(`/whats-new: the lede does not say the tunnel and guest links are from the source`);
  for (const path of UPDATE_PAGES) {
    const named = by.get(path) ? blocks(by.get(path)).filter((t) => /Check for Updates/.test(t) && !/\bSetup's\b/.test(t)) : [];
    const hit = named.some((t) => /asks (?:our|Manualyst's own) service whether a newer release is out/.test(t) && /Manualyst account|account's sign-in/.test(t));
    if (!hit) problems.push(`${path}: does not name the Mac app's update check (Check for Updates, the service, the account)`);
    // GitHub is where copies up to 0.1.10 ask: a block that names it must say it is the older ones.
    for (const t of named) if (/GitHub/.test(t) && !/Older versions|0\.1\.10 or earlier/.test(t)) problems.push(`${path}: says the update check asks GitHub without saying that only older copies do`);
  }
  const llms = readFileSync(join(dist, "llms.txt"), "utf8");
  for (const { path, html } of [...all, { path: "/llms.txt", html: llms }]) if (TOO_OLD.test(html)) problems.push(`${path}: says the app runs on a macOS older than 13`);
  for (const path of MACOS_PAGES) if (!/macOS 13\b/.test(by.get(path)?.html ?? "")) problems.push(`${path}: does not say macOS 13`);
  if (!llms.includes("macOS 13 or later")) problems.push("/llms.txt: does not say macOS 13 or later");
  return problems;
}

test("source-only features say so, and the pages about what leaves name the app's update check", () => {
  const problems = claimProblems(DIST);
  assert.deepEqual(problems, [], "\n" + problems.join("\n"));
});

test("negatives: a tunnel line without its qualifier, a lost update check and a source page that stops saying so are caught", () => {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-site-claims-"));
  try {
    const dist = join(dir, "dist");
    cpSync(DIST, dist, { recursive: true });
    const edit = (f, fn) => writeFileSync(join(dist, f), fn(readFileSync(join(dist, f), "utf8")));
    edit("privacy/index.html", (s) => s.replace("</main>", "<ul><li>If you share the web UI through a tunnel link, anyone with it can use the app.</li></ul></main>"));
    edit("how-it-works/index.html", (s) => s.replaceAll("Check for Updates", "Setup's check"));
    edit("docs/quick-start/index.html", (s) => s.replace(/source/gi, "app"));
    edit("docs/phone/index.html", (s) => s.replace(/source/gi, "app"));
    const problems = claimProblems(dist);
    const has = (re) => assert.ok(problems.some((p) => re.test(p)), `expected ${re} in:\n${problems.join("\n")}`);
    has(/^\/privacy: a source-only feature without "from the source": "If you share the web UI through a tunnel/);
    has(/^\/how-it-works: does not name the Mac app's update check/);
    has(/^\/docs\/quick-start: the first paragraph does not say/);
    has(/^\/docs\/phone: does not say what is in the app/);
    // The sentence as it was before 0.1.11 (the app asks GitHub, no account) is no longer true of the app.
    cpSync(DIST, dist, { recursive: true });
    edit("privacy/index.html", (s) => s.replace(/<li[^>]*>Once a day at launch, and when you choose Check for Updates[\s\S]*?<\/li>/, "<li>Once a day at launch, and when you choose Check for Updates..., the Mac app asks GitHub whether a newer release is out. The request carries nothing about you or your library.</li>"));
    const old = claimProblems(dist);
    assert.ok(old.some((p) => /^\/privacy: does not name the Mac app's update check/.test(p)), old.join("\n"));
    assert.ok(old.some((p) => /^\/privacy: says the update check asks GitHub without saying that only older copies do/.test(p)), old.join("\n"));
    // The requirement as it was: too old a macOS, on a page and in llms.txt.
    cpSync(DIST, dist, { recursive: true });
    for (const f of ["index.html", "llms.txt"]) edit(f, (s) => s.replaceAll("macOS 13", "macOS 12"));
    const mac = claimProblems(dist);
    for (const p of ["/: says the app runs on a macOS older than 13", "/: does not say macOS 13", "/llms.txt: says the app runs on a macOS older than 13", "/llms.txt: does not say macOS 13 or later"]) assert.ok(mac.includes(p), `expected ${p} in:\n${mac.join("\n")}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
