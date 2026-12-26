// owner-decisions.test.mjs: the owner's decisions on the site of 12 December 2026, on the production build.
// 1. The comparison post (manualyst-vs-gemini-notebook) is folded into /compare/notebooklm: the post, its image and
//    its calendar row are gone, no built file names it (blog index, tag pages, RSS, sitemap, llms.txt, llms-full.txt,
//    every link), the facts the page lacked are on the page, its ledger says it was folded, and its address answers
//    a permanent redirect to the comparison (vercel.json, served by test/lib/vercel-serve.mjs), with or without a
//    trailing slash.
// 2. The graphify post is published, its stale claims (document graphs "not built yet", the map "still open", the
//    setup screen's Fix) replaced by what 0.1.5 shipped, with a ledger, and it and Document graphs link each other.
// 3. /download/windows is hidden from search until Windows launches: noindex, out of the sitemap and the llms
//    files, no link from the nav, the footer or the home page, still served, and not disallowed in robots.txt.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { files, isIndexable, isNoindex, pages } from "../lib/site.mjs";
import { redirectFor, startSite } from "../lib/vercel-serve.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const textOf = (path) => clean(page(path).root.querySelector("main").text);
const built = (f) => readFileSync(join(DIST, f), "utf8");
const graphOf = (p) => JSON.parse(p.root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const CALENDAR = readFileSync(join(ROOT, "content", "calendar.md"), "utf8");
const TEXT = /\.(html|xml|txt|json|js|css|svg|webmanifest)$/;
// The calendar's entries (calendar.test.mjs checks the table itself; importing it here would run its tests twice).
const COLUMNS = ["slug", "kind", "trigger", "sources", "target", "status", "branch", "preview", "post", "notes"];
const parseCalendar = (text) => text.split(/^## Entries\s*$/m)[1].split("\n").filter((l) => l.trim().startsWith("|")).slice(2)
  .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim())).map((c) => Object.fromEntries(COLUMNS.map((k, i) => [k, c[i]])));

describe("the comparison post, folded into the comparison", () => {
  const SLUG = "manualyst-vs-gemini-notebook";
  const OLD = `/blog/${SLUG}`;
  const COMPARE = "/compare/notebooklm";

  test("the post, its image and its page are gone", () => {
    assert.equal(existsSync(join(ROOT, "src", "content", "blog", `${SLUG}.md`)), false);
    assert.equal(existsSync(join(ROOT, "public", "og", `${SLUG}.png`)), false);
    assert.equal(existsSync(join(DIST, "blog", SLUG)), false);
    // It was the Comparison tag's only post. The tag came back on 13 December 2026 with the post on NotebookLM
    // alternatives (test/static/semrush-content.test.mjs), and its page does not name the folded post.
    assert.ok(!existsSync(join(DIST, "blog", "tags", "comparison")) || !built("blog/tags/comparison/index.html").includes(SLUG));
  });

  test("no built file names it: blog index, tags, RSS, sitemap, llms.txt, llms-full.txt and every link", () => {
    const naming = files(DIST).filter((f) => TEXT.test(f) && built(f).includes(SLUG));
    assert.deepEqual(naming, []);
    for (const f of ["blog/index.html", "rss.xml", "sitemap.xml", "llms.txt", "llms-full.txt"]) assert.ok(!built(f).includes(SLUG), f);
    for (const p of all) assert.equal(p.root.querySelectorAll(`a[href^="${OLD}"]`).length, 0, p.path);
  });

  test("what the page lacked is on it now: the use-both examples, no phone app, and the links the post gave", () => {
    const main = page(COMPARE).root.querySelector("main");
    const both = main.querySelectorAll(".faq dt").find((dt) => clean(dt.text) === "Can I use both?").nextElementSibling;
    assert.ok(clean(both.text).endsWith("A study notebook for a course fits Gemini Notebook well; the papers, reports and records you will be held to, and the owner's manuals of your car, your dishwasher and your drill, fit Manualyst."));
    const ld = graphOf(page(COMPARE)).find((n) => n["@type"] === "FAQPage").mainEntity.find((q) => q.name === "Can I use both?");
    assert.ok(ld.acceptedAnswer.text.includes("A study notebook for a course fits Gemini Notebook well"));
    const row = (topic) => main.querySelectorAll("table.cmp tbody tr").find((tr) => clean(tr.querySelector("th").text) === topic).querySelectorAll("td")[0];
    assert.ok(clean(row("Where it runs").text).startsWith("A Mac app (macOS 13 or later, Apple silicon and Intel), with no phone app."));
    assert.ok(row("Your exact item").querySelector('a[href="/docs/manuals"]'));
    assert.ok(row("What it makes from your sources").querySelector('a[href="/docs/interactive-pages"]'));
    assert.ok(row("Checking numbers and quotes").querySelector('a[href="/docs/check-sources"]'));
    const full = built("llms-full.txt");
    assert.ok(full.includes("with no phone app"));
    assert.ok(full.includes("A study notebook for a course fits Gemini Notebook well"));
  });

  test("its ledger is kept and says it was folded; the calendar has no row for it, only the note", () => {
    const ledger = readFileSync(join(ROOT, "content", "sources", `${SLUG}.md`), "utf8");
    assert.match(ledger, /^# Facts ledger: manualyst-vs-gemini-notebook\n\n\*\*Folded \(2026-12-12\)\.\*\*/);
    assert.ok(ledger.includes("| What moved | Where it is now | Source |"));
    assert.ok(!parseCalendar(CALENDAR).some((e) => e.slug === SLUG));
    assert.match(CALENDAR.split(/^## Entries\s*$/m)[0], /## Folded posts[\s\S]*`manualyst-vs-gemini-notebook` \(comparison, published 2026-11-30\): folded into `\/compare\/notebooklm`/);
  });

  test("vercel.json redirects its address permanently to the comparison", () => {
    assert.deepEqual(VERCEL.redirects, [{ source: OLD, destination: COMPARE, permanent: true }]);
    assert.deepEqual(redirectFor(VERCEL, OLD), { status: 308, location: COMPARE });
    assert.equal(redirectFor(VERCEL, `${OLD}x`), null);
    assert.equal(redirectFor(VERCEL, COMPARE), null);
    // The stand-in's rules: 307 when not permanent, an entry's own statusCode wins, parameters are refused.
    assert.equal(redirectFor({ redirects: [{ source: "/a", destination: "/b", permanent: false }] }, "/a").status, 307);
    assert.equal(redirectFor({ redirects: [{ source: "/a", destination: "/b", statusCode: 301 }] }, "/a").status, 301);
    assert.throws(() => redirectFor({ redirects: [{ source: "/a/:id", destination: "/b/:id" }] }, "/a/1"), /not modelled/);
  });

  test("served, the address answers 308 to the comparison, with or without a trailing slash, and the comparison answers 200", async () => {
    const site = await startSite();
    try {
      const get = (path) => fetch(site.url + path, { redirect: "manual" });
      const bare = await get(OLD);
      assert.deepEqual([bare.status, bare.headers.get("location")], [308, COMPARE]);
      const slash = await get(`${OLD}/`);
      assert.deepEqual([slash.status, slash.headers.get("location")], [308, OLD]);
      const end = await fetch(site.url + `${OLD}/`);
      assert.equal(end.status, 200);
      assert.ok(end.url.endsWith(COMPARE), end.url);
      assert.match(await end.text(), /<h1[^>]*>Manualyst vs Gemini Notebook/);
    } finally {
      await site.stop();
    }
    // Without the redirect the address is the 404 page: the 308 above is what vercel.json buys.
    const plain = await startSite({ config: { ...VERCEL, redirects: [] } });
    try {
      assert.equal((await fetch(plain.url + OLD, { redirect: "manual" })).status, 404);
    } finally {
      await plain.stop();
    }
  });
});

describe("the graphify post, fixed and published", () => {
  const SLUG = "graphify-code-and-document-graphs";
  const PATH = `/blog/${SLUG}`;
  const front = () => /^---\n([\s\S]*?)\n---/.exec(readFileSync(join(ROOT, "src", "content", "blog", `${SLUG}.md`), "utf8"))[1];

  test("is published on the day it went out, never before, so with no Updated date", () => {
    assert.match(front(), /^draft: false$/m);
    assert.match(front(), /^pubDate: 2026-12-13$/m);
    assert.doesNotMatch(front(), /^updated:/m);
    const p = page(PATH);
    assert.ok(isIndexable(p), "the post is noindex or a draft");
    assert.ok(p.root.querySelector('time[datetime="2026-12-13"]'));
    assert.ok(!clean(p.root.querySelector(".meta").text).includes("Updated"));
    assert.ok(existsSync(join(ROOT, "public", "og", `${SLUG}.png`)));
    for (const f of ["blog/index.html", "rss.xml", "llms.txt"]) assert.ok(built(f).includes(PATH), f);
    assert.ok(built("sitemap.xml").includes(`<loc>https://manualyst.com${PATH}</loc><lastmod>2026-12-13</lastmod>`));
    const row = parseCalendar(CALENDAR).find((e) => e.slug === SLUG);
    assert.deepEqual([row.status, row.target, row.post], ["published", "2026-12-13", `https://manualyst.com${PATH}`]);
  });

  test("its stale claims are gone, and what 0.1.5 shipped is said instead", () => {
    const t = textOf(PATH);
    assert.doesNotMatch(t, /It is not built yet|is still open as well|setup screen's Fix|what comes next for documents/);
    for (const s of [
      "the 0.1.5 release added a document graph: Claude reads each page once, and every relation in the graph keeps the page it came from and a quote from that page",
      "Install graphify in Setup and Checks..., on an Apple silicon Mac with macOS 14 or later",
      "Every relation must quote its page word for word and name at least one of its two ends in that quote, or it is dropped.",
      "kept 76 of the 78 relations Claude proposed; every one of the 76 quotes was found on its page",
      "the claude it calls is a two-line shim that never runs Claude",
      "In your own chats the assistant gets four read-only graph tools",
      "The Map of the documents in the project menu draws the same graph",
      "A relation whose quote is on its page can still be wrong",
    ]) assert.ok(t.includes(s), s);
    assert.equal(clean(page(PATH).root.querySelector("h1").text), "Graphify in Manualyst: code graphs with no model, document graphs that cite each page");
  });

  test("it links Document graphs, and Document graphs links it", () => {
    assert.ok(page(PATH).root.querySelector('.post-body a[href="/docs/document-graphs"]'));
    assert.ok(page("/docs/document-graphs").root.querySelector(`article.prose a[href="${PATH}"]`));
  });

  test("has a facts ledger at the app commit it was checked against, with each fix", () => {
    const ledger = readFileSync(join(ROOT, "content", "sources", `${SLUG}.md`), "utf8");
    assert.match(ledger, /^# Facts ledger: graphify-code-and-document-graphs\n\nApp commit: 528bfb3/);
    assert.ok(ledger.includes("| Old (draft) | New (published) | Source |"));
    assert.ok(ledger.includes("verified by re-run"));
  });
});

describe("/download/windows, hidden from search until Windows launches", () => {
  const PATH = "/download/windows";

  test("is built, says Windows is coming, and is noindex", () => {
    const p = page(PATH);
    assert.equal(clean(p.root.querySelector("h1").text), "Manualyst for Windows");
    assert.ok(isNoindex(p));
    assert.equal(p.root.querySelector('meta[name="robots"]').getAttribute("content"), "noindex");
  });

  test("is not in the sitemap, llms.txt or llms-full.txt, and robots.txt does not disallow it", () => {
    for (const f of ["sitemap.xml", "llms.txt", "llms-full.txt"]) assert.ok(!built(f).includes(PATH), f);
    assert.doesNotMatch(built("robots.txt"), /Disallow: \/download/);
  });

  test("no page's nav or footer links it, nor the home page", () => {
    for (const p of all) {
      for (const sel of ["header", "nav", "footer"]) assert.equal(p.root.querySelectorAll(`${sel} a[href="${PATH}"]`).length, 0, `${p.path} ${sel}`);
    }
    assert.equal(page("/").root.querySelectorAll(`a[href="${PATH}"]`).length, 0);
  });

  test("still answers 200 at its address", async () => {
    const site = await startSite();
    try {
      const r = await fetch(site.url + PATH, { redirect: "manual" });
      assert.equal(r.status, 200);
      assert.ok((await r.text()).includes("Manualyst for Windows"));
    } finally {
      await site.stop();
    }
  });
});
