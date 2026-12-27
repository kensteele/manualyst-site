// requirements.test.mjs: what Manualyst costs and what its answers run on is one sentence (REQUIREMENTS in src/config.ts),
// word for word the same on every page that says it, in the JSON-LD and in llms.txt and llms-full.txt; no page says
// "no free tier" any more; llms.txt says "Price: free"; and the default description says the app is free and names the
// paid plans. The sentence was checked against the app's code and Claude's pricing page (content/sources/claude-plan.md).
// The same for what needs a Manualyst account (ACCOUNT) and for the free download (FREE_DOWNLOAD), from 0.1.16.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { files, pages } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const config = readFileSync(join(ROOT, "src", "config.ts"), "utf8");
const REQUIREMENTS = /export const REQUIREMENTS =\s*"([^"]+)";/.exec(config)?.[1];
const clean = (s) => s.replace(/\s+/g, " ").trim();
const text = (path, sel = "main") => clean(page(path).root.querySelector(sel).text);
const ld = (path) => JSON.parse(page(path).root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];

test("the sentence says the app is free, names Pro, Max and Ultra and the API key, and that Claude's free plan has no Claude Code", () => {
  assert.ok(REQUIREMENTS, "no REQUIREMENTS in src/config.ts");
  assert.match(REQUIREMENTS, /^Manualyst is free, /);
  assert.match(REQUIREMENTS, /Claude Code/);
  assert.match(REQUIREMENTS, /Claude Pro, Max or Ultra plan/);
  assert.match(REQUIREMENTS, /Anthropic API key/);
  assert.match(REQUIREMENTS, /Claude's free plan does not include Claude Code\.$/);
});

test("the install page says a key of one's own is new and not yet tried, and names no service for it", () => {
  // The rest of the page is the app's own text (scripts/sync-docs.mjs): a sync that brings the old sentence back fails here.
  const install = text("/docs/install-mac");
  assert.match(install, /a service that you have an API key for \(new, and not yet tried by us on a live account\)/);
  assert.doesNotMatch(install, /OpenAI/);
});

test("every page that states the requirements states them in the one sentence", () => {
  const where = {
    "/": ["main .cta-note", "main dl.faq"],
    "/download/mac": ["main [data-dl-needs]"],
    "/compare/notebooklm": ["main table.cmp", "main dl.faq"],
    "/docs": ["article.prose"],
    "/docs/claude-plan": ["article.prose"],
    "/how-it-works": ["main section.fit"],
  };
  for (const [path, sels] of Object.entries(where)) for (const sel of sels) {
    const el = page(path).root.querySelector(sel);
    assert.ok(el, `${path}: no ${sel}`);
    assert.ok(clean(el.text).includes(REQUIREMENTS), `${path} ${sel} does not say the requirements sentence`);
  }
  // The comparison's Cost row, by its heading.
  const cost = page("/compare/notebooklm").root.querySelectorAll("table.cmp tbody tr").find((tr) => clean(tr.querySelector("th").text) === "Cost");
  assert.ok(clean(cost.querySelectorAll("td")[0].text).startsWith(REQUIREMENTS), "the Cost row does not open with the sentence");
  // Both home answers about it, in the page and in the FAQPage.
  for (const q of ["What do I need to run Manualyst?", "Does it cost anything?"]) {
    const dd = page("/").root.querySelectorAll("dl.faq dt").find((dt) => clean(dt.text) === q)?.nextElementSibling;
    assert.ok(dd && clean(dd.text).includes(REQUIREMENTS), `the home answer "${q}"`);
    const faq = ld("/").find((n) => n["@type"] === "FAQPage").mainEntity.find((e) => e.name === q);
    assert.ok(faq.acceptedAnswer.text.includes(REQUIREMENTS), `the FAQPage answer "${q}"`);
  }
});

// The SoftwareApplication that carried the sentence as softwareRequirements is gone (Semrush checklist P1-6): the
// sentence is in the visible text of the home page and the download page instead, and in /llms.txt (next test).
test("the requirement sentence is in the visible text of the home page and the download page", () => {
  for (const path of ["/", "/download/mac"]) {
    const p = pages(DIST).find((x) => x.path === path);
    assert.ok(p.root.querySelector("main").text.replace(/\s+/g, " ").includes(REQUIREMENTS), path);
    assert.equal(ld(path).find((n) => n["@type"] === "SoftwareApplication"), undefined, path);
  }
});

test("llms.txt says Price: free and the sentence; llms-full.txt opens with it", () => {
  const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
  assert.match(llms, /^- Price: free\. /m);
  assert.ok(llms.includes(`- Price: free. ${REQUIREMENTS}`));
  assert.ok(llms.includes(`- Requires: ${REQUIREMENTS}`));
  const full = readFileSync(join(DIST, "llms-full.txt"), "utf8");
  assert.ok(full.split("\n").slice(0, 4).join("\n").includes(REQUIREMENTS));
});

test("no page, text file or post says there is no free tier, or that the app needs a paid Claude subscription in the old words", () => {
  const OLD = /free tier|own paid Claude subscription|Claude subscription \(a paid plan\)/i;
  const problems = [];
  // What's new is a dated log: its entry of 30 November says what the first release needed, in that day's words.
  for (const f of files(DIST).filter((f) => /\.(html|txt|xml)$/.test(f) && f !== "whats-new/index.html")) if (OLD.test(readFileSync(join(DIST, f), "utf8"))) problems.push(f);
  assert.doesNotMatch(readFileSync(join(DIST, "whats-new", "index.html"), "utf8"), /free tier/i);
  for (const f of files(join(ROOT, "src", "content", "blog"))) if (/free tier/i.test(readFileSync(join(ROOT, "src", "content", "blog", f), "utf8"))) problems.push(`src/content/blog/${f}`);
  assert.deepEqual(problems, []);
});

const constant = (name) => new RegExp(`export const ${name} =\\s*"([^"]+)";`).exec(config)?.[1] ?? assert.fail(`no ${name} in src/config.ts`);
const file = (name) => clean(readFileSync(join(DIST, name), "utf8"));

test("what needs a Manualyst account is one sentence, and it is true of a copy at 0.1.15 too", () => {
  const ACCOUNT = constant("ACCOUNT");
  // "From 0.1.16" is for updating alone: a copy at 0.1.11 to 0.1.15 still updates through the account, and is downloaded and run without one.
  assert.equal(ACCOUNT, "Downloading and running the app need no Manualyst account, and from 0.1.16 neither does updating it; sharing a page through a private link does.");
  for (const p of all) assert.doesNotMatch(p.html, /From 0\.1\.16,? downloading/i, p.path);
  for (const path of ["/", "/how-it-works", "/compare/notebooklm", "/privacy"]) assert.ok(text(path).includes(ACCOUNT), path);
  assert.ok(text("/").split(ACCOUNT).length - 1 >= 2, "the home page says it in the answer about cost and beside the library");
  for (const f of ["llms.txt", "llms-full.txt", "pricing.md"]) assert.ok(file(f).includes(ACCOUNT), f);
});

test("the free download is one sentence, with no account in it, wherever the cost is said", () => {
  const FREE = constant("FREE_DOWNLOAD");
  assert.equal(FREE, "The app is a free download, with no account.");
  const where = ["/", "/compare/notebooklm", "/compare/chatpdf", "/compare/is-notebooklm-free", "/docs/limits", "/guides/ai-pdf-summarizer", "/guides/owners-manual", "/claude/plan-and-limits"];
  for (const path of where) assert.ok(text(path).includes(FREE), path);
  for (const f of ["llms.txt", "llms-full.txt", "pricing.md"]) assert.ok(file(f).includes(FREE), f);
  // In the structured answers too: the FAQPage of the home page and of the comparison.
  for (const [path, q] of [["/", "Does it cost anything?"], ["/compare/notebooklm", "Is Manualyst a free NotebookLM alternative?"]]) {
    const answer = ld(path).find((n) => n["@type"] === "FAQPage").mainEntity.find((e) => e.name === q);
    assert.ok(answer.acceptedAnswer.text.includes(FREE), `${path}: ${q}`);
  }
});

test("the default description says the app is free and names the paid plans", () => {
  const m = /description:\s*\n?\s*"([^"]+)"/.exec(config.slice(config.indexOf("export const SITE")));
  assert.ok(m, "no SITE.description");
  assert.match(m[1], /free download for Mac/);
  assert.match(m[1], /paid Claude plan \(Pro, Max or Ultra\)/);
  // A page without a description of its own carries it.
  const users = all.filter((p) => p.root.querySelector('meta[name="description"]')?.getAttribute("content") === m[1]);
  assert.ok(users.length > 0, "no page uses the default description");
});
