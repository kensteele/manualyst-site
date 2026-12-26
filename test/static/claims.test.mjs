// claims.test.mjs: content rules the review of 2026-11-30 and the releases since asked for, checked on the production build.
// 1. A feature that works only from the source (a tunnel, the guest links it once made, the terminal client and
//    its --no-web; the phone link is in the app from 0.1.15) is never presented as part of the Mac app: every paragraph, list item or cell that names
//    one also says "source", except on the pages that are about running from the source as a whole (each says so at
//    the top, which is checked too) and What's new's development log (its lede says so).
// 2. Where the site lists what leaves the computer (Privacy, How it works), it names the Mac app's update check
//    and whom it asks: Manualyst's own service, from 0.1.16 with no account, and as the signed-in account in a copy
//    at 0.1.11 to 0.1.15 (before, GitHub, which the pages name only for older copies). Privacy had left it out, and
//    How it works called it "Setup's".
// 3. The Mac app needs macOS 13: its Electron does, whatever an older Info.plist said (app issue #207). No page
//    asks for less, and each page that states the requirement states this one.
// 4. Guest links are gone from 0.1.16 (app issue #261): where a page names one, it says so.
// 5. A download needs no account, and from 0.1.16 neither does an update: a sentence that puts one beside an account
//    says that none is needed, or that it is about a copy at 0.1.11 to 0.1.15. The text files and the
//    answers in a page's structured data (its FAQPage) are read too.
// Rules 4 and 5 leave out the blog and What's new, whose entries say what was true on their day.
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

const GUEST_GONE = /\bremoved\b|\bgone\b|makes none/i;
// An account of ours beside a download or an update. Another maker's account (Hugging Face's for the speaker labels,
// Claude's) and the Mac's own, which must be allowed to replace the app, are not ours, unless the sentence names ours.
const GETS = /\b(?:download|updat)(?:e|es|ed|ing|s)?\b/i;
const ACCOUNT = /\baccounts?\b|\bsign(?:ed)? in\b/i;
const OTHERS = /Hugging Face|Google|Claude|Anthropic|ChatPDF|macOS account|one your account cannot replace/;
const NO_ACCOUNT = /\bno (?:Manualyst )?account|without an account|\bno sign-in\b|0\.1\.11 to 0\.1\.15/i;
// "Running the app needs no Manualyst account; downloading it, updating it and sharing a page do." passes by its first half.
const DO_NEED = /\b(?:downloading|updating)\b[^.]*\bdo(?:es)?(?: need one)?\b/i;

/** The sentences of `text` that still say a download or an update needs a Manualyst account. */
const needsAccount = (text) =>
  text.split(/(?<=[.?!])\s+(?=[A-Z])/).filter((s) => {
    if (!GETS.test(s) || !ACCOUNT.test(s) || (OTHERS.test(s) && !/Manualyst account/.test(s))) return false;
    return !NO_ACCOUNT.test(s) || (DO_NEED.test(s) && !/(?:downloading|updating)\b[^.]*\bneeds? no\b/i.test(s));
  });

/** The answers of a page's FAQPage, which a search engine reads instead of the page. */
const answers = (p) =>
  p.root.querySelectorAll('script[type="application/ld+json"]')
    .flatMap((s) => JSON.parse(s.textContent)["@graph"] ?? [])
    .filter((n) => n["@type"] === "FAQPage")
    .flatMap((n) => n.mainEntity.map((q) => q.acceptedAnswer.text));

/** What rules 4 and 5 read: each page's blocks, description and structured answers, and each paragraph or line of the text files. */
function readings(dist, all) {
  const out = [];
  for (const p of all) {
    // The owner's page counts downloads by account; nobody else is shown it.
    if (p.path.startsWith("/blog") || p.path === "/whats-new" || p.path === "/admin") continue;
    // What an account keeps of its own downloads is Privacy's to say; test/static/privacy.test.mjs holds that part, word for word.
    if (p.path === "/privacy") p.root.querySelector('section[aria-labelledby="sharing-h"] ul')?.remove();
    for (const text of [...blocks(p), ...answers(p), p.root.querySelector('meta[name="description"]')?.getAttribute("content") ?? ""]) out.push({ path: p.path, text });
  }
  for (const f of ["llms.txt", "llms-full.txt", "pricing.md"]) {
    for (const part of readFileSync(join(dist, f), "utf8").split(/\n\s*\n|\n(?=- )/)) {
      // A post's own title and description, as the list of posts has them.
      if (!part.includes("https://manualyst.com/blog/")) out.push({ path: `/${f}`, text: part.replace(/\*\*|\]\([^)]*\)/g, "").replace(/\s+/g, " ").trim() });
    }
  }
  return out;
}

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
    if (!text.includes("From 0.1.15 the Mac app can make a link to itself for your phone.") || !text.includes("From the source") || !text.includes("there is no second one for another person")) problems.push(`${path}: does not say what is in the app, and that its link is for the owner alone`);
  }
  const lede = by.get("/whats-new")?.root.querySelector(".lede")?.text ?? "";
  if (!/from the source/i.test(lede)) problems.push(`/whats-new: the lede does not say that some entries, such as the tunnel, are from the source`);
  for (const path of UPDATE_PAGES) {
    const named = by.get(path) ? blocks(by.get(path)).filter((t) => /Check for Updates/.test(t) && !/\bSetup's\b/.test(t)) : [];
    const hit = named.some((t) => /asks (?:our|Manualyst's own) service whether a newer release is out/.test(t) && /From 0\.1\.16 the request (?:needs no account|carries no sign-in)/.test(t) && /0\.1\.11 to 0\.1\.15 asks? as your Manualyst account/.test(t));
    if (!hit) problems.push(`${path}: does not name the Mac app's update check (Check for Updates, the service, no account from 0.1.16, the account before it)`);
    // GitHub is where copies up to 0.1.10 ask: a block that names it must say it is the older ones.
    for (const t of named) if (/GitHub/.test(t) && !/Older versions|0\.1\.10 or earlier/.test(t)) problems.push(`${path}: says the update check asks GitHub without saying that only older copies do`);
  }
  const llms = readFileSync(join(dist, "llms.txt"), "utf8");
  for (const { path, html } of [...all, { path: "/llms.txt", html: llms }]) if (TOO_OLD.test(html)) problems.push(`${path}: says the app runs on a macOS older than 13`);
  for (const path of MACOS_PAGES) if (!/macOS 13\b/.test(by.get(path)?.html ?? "")) problems.push(`${path}: does not say macOS 13`);
  if (!llms.includes("macOS 13 or later")) problems.push("/llms.txt: does not say macOS 13 or later");
  for (const { path, text } of readings(dist, all)) {
    if (/guest links?\b/i.test(text) && !GUEST_GONE.test(text)) problems.push(`${path}: names a guest link without saying that they are gone: "${text.slice(0, 140)}"`);
    for (const s of needsAccount(text)) problems.push(`${path}: a download or an update that needs an account: "${s.slice(0, 200)}"`);
  }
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
    // Nor is the one from 0.1.11 to 0.1.15, with nothing about a copy that needs no account.
    cpSync(DIST, dist, { recursive: true });
    edit("privacy/index.html", (s) => s.replace(/<li[^>]*>Once a day at launch, and when you choose Check for Updates[\s\S]*?<\/li>/, "<li>Once a day at launch, and when you choose Check for Updates..., the Mac app asks our service whether a newer release is out. The request carries your Manualyst account's sign-in and nothing about your library.</li>"));
    const before = claimProblems(dist);
    assert.ok(before.some((p) => /^\/privacy: does not name the Mac app's update check/.test(p)), before.join("\n"));
    // The requirement as it was: too old a macOS, on a page and in llms.txt.
    cpSync(DIST, dist, { recursive: true });
    for (const f of ["index.html", "llms.txt"]) edit(f, (s) => s.replaceAll("macOS 13", "macOS 12"));
    const mac = claimProblems(dist);
    for (const p of ["/: says the app runs on a macOS older than 13", "/: does not say macOS 13", "/llms.txt: says the app runs on a macOS older than 13", "/llms.txt: does not say macOS 13 or later"]) assert.ok(mac.includes(p), `expected ${p} in:\n${mac.join("\n")}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negatives: a guest link offered, and a download or an update said to need an account, are caught in the words the pages had", () => {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-site-claims-"));
  try {
    const dist = join(dir, "dist");
    cpSync(DIST, dist, { recursive: true });
    const add = (f, text) => writeFileSync(join(dist, f), readFileSync(join(dist, f), "utf8").replace("</main>", `<p>${text}</p></main>`));
    const GUEST = "From the source only: someone using a guest link reads that copy and cannot download the file you imported.";
    add("privacy/index.html", GUEST);
    const SAID = [
      "Running the app needs no Manualyst account; downloading it, updating it and sharing a page do.",
      "The app is a free download for a free Manualyst account.",
      "Downloading it and getting its updates need a free Manualyst account: an email address and the 6-digit code sent to it.",
      "The download and the app's updates need a free Manualyst account; apart from Share link, everything else works without one.",
      "The download page asks you to sign in.",
      "Updates come through a free Manualyst account.",
      "One free account for updating Manualyst and sharing a page through a private link.",
      "Updating it and sharing a page through a private link do need an account.",
    ];
    for (const s of SAID) add("how-it-works/index.html", s);
    writeFileSync(join(dist, "pricing.md"), `${readFileSync(join(dist, "pricing.md"), "utf8")}\n- Price: $0. A free download for a free Manualyst account.\n`);
    // In the structured data alone: the visible answer is right.
    const home = readFileSync(join(dist, "index.html"), "utf8");
    const stale = home.replace(/("acceptedAnswer":\{"@type":"Answer","text":")/, "$1Updates come through a free Manualyst account. ");
    assert.notEqual(stale, home, "no structured answer on the home page to change");
    writeFileSync(join(dist, "index.html"), stale);
    const problems = claimProblems(dist);
    assert.ok(problems.includes('/: a download or an update that needs an account: "Updates come through a free Manualyst account."'), "the structured data");
    assert.ok(problems.some((p) => p.startsWith("/privacy: names a guest link without saying that they are gone")), problems.join("\n"));
    for (const s of SAID) assert.ok(problems.includes(`/how-it-works: a download or an update that needs an account: "${s}"`), `not caught: ${s}`);
    assert.ok(problems.some((p) => p.startsWith("/pricing.md: a download or an update that needs an account")), "pricing.md");
    // Another maker's account is not ours: the speaker labels' download needs one of Hugging Face's.
    assert.deepEqual(needsAccount("They are an optional download of about 290 MB that needs a free Hugging Face account."), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
