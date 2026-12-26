// compare.test.mjs: the comparison with Gemini Notebook, reframed so Manualyst leads (the review of 12 December
// 2026, which also took it out of the top nav; back in the top nav, 2026-12-16, to an index). Checked on the
// production build: the top bar's Compare leads to /compare and never to the one comparison, the footer links both,
// the home page has no comparison band and its answer about NotebookLM opens with Manualyst, How it works does too,
// and on the page Manualyst's card comes first, the table opens with the differences that matter, has a Recordings
// and video row, no off-topic Google cells and none of the rows and details that were cut (prices, per-plan counts,
// Regulated work). Making audio stays apart from reading it, as the blog post that was folded into the page
// (12 December 2026) said it. Last, the index at /compare (16 December 2026): it lists every comparison page and both
// comparison posts by what they say of themselves, it is their parent in the breadcrumbs, the sitemap and /llms.txt
// have it, and a post that is a draft is not on it.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, buildSite, copyProject } from "../lib/build.mjs";
import { files, isIndexable, pages } from "../lib/site.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { GUIDES } from "../../src/lib/guides.ts";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const COMPARE = "/compare/notebooklm";
const ALTERNATIVES_POST = "/blog/notebooklm-alternatives-mac";
const ASKING_POST = "/blog/apple-intelligence-notion-evernote-alternatives-mac";
const graph = (p) => JSON.parse(p.root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const crumbs = (p) => graph(p).find((n) => n["@type"] === "BreadcrumbList").itemListElement;
// The pages with the site's layout: the ones with its main navigation.
const withNav = all.filter((p) => p.root.querySelector("nav#site-nav"));

describe("where the comparison is linked: the top bar leads to the index, the home page has no band", () => {
  test("the top bar leads to the index on every page, third, and the footer keeps both links", () => {
    assert.ok(withNav.length > 20, `${withNav.length} pages with the main navigation`);
    for (const p of withNav) {
      const nav = p.root.querySelector("nav#site-nav").querySelectorAll("a").map((a) => [a.getAttribute("href"), clean(a.text)]);
      assert.deepEqual(nav.filter(([, t]) => t === "Compare"), [["/compare", "Compare"]], p.path);
      assert.equal(nav.findIndex(([h]) => h === "/compare"), nav.findIndex(([h]) => h === "/showcase") + 1, p.path);
      assert.ok(!nav.some(([h]) => h === COMPARE), p.path);
      // Without JavaScript the phone menu cannot open, so the footer is a phone's only way to the index.
      const foot = p.root.querySelector('footer nav[aria-label="Footer"]');
      for (const h of ["/compare", COMPARE]) assert.ok(foot.querySelector(`a[href="${h}"]`), `${p.path}: ${h}`);
    }
  });

  test("the home page has no comparison band; its one link is in the answer about NotebookLM, which opens with Manualyst", () => {
    const home = page("/");
    const main = home.root.querySelector("main");
    assert.equal(main.querySelector('[aria-labelledby="cmp-h"]'), null);
    assert.equal(main.querySelector("#cmp-h"), null);
    assert.doesNotMatch(clean(main.text), /Manualyst or Gemini Notebook\?|Gemini Notebook fits|Read the sourced comparison/);
    const links = main.querySelectorAll(`a[href="${COMPARE}"]`);
    assert.equal(links.length, 1, "one link to the comparison in the home page's main");
    const dd = links[0].closest("dd");
    assert.ok(dd, "the link is in an answer of the FAQ");
    assert.equal(clean(dd.previousElementSibling?.text ?? ""), "How is it different from NotebookLM?");
    assert.match(clean(dd.text), /^Manualyst answers with the page number printed in your document/);
  });

  test("How it works' \"Is it the right tool for you?\" opens with Manualyst and links the comparison", () => {
    const fit = page("/how-it-works").root.querySelector("section.fit");
    const first = clean(fit.querySelector("p").text);
    assert.match(first, /^Manualyst is for answers you will act on/);
    assert.ok(first.indexOf("Gemini Notebook") > first.indexOf("Manualyst"), first);
    assert.ok(fit.querySelector(`a[href="${COMPARE}"]`));
  });
});

describe("reframed: Manualyst leads the comparison", () => {
  const main = () => page(COMPARE).root.querySelector("main");
  const rows = () => main().querySelectorAll("table.cmp tbody tr").map((tr) => ({
    topic: clean(tr.querySelector("th").text),
    m: clean(tr.querySelectorAll("td")[0].text),
    g: clean(tr.querySelectorAll("td")[1].text),
  }));
  const row = (topic) => rows().find((r) => r.topic === topic) ?? assert.fail(`no row ${topic}`);

  test("the title keeps both names, the intro opens with Manualyst, and the trademark line stays", () => {
    assert.equal(clean(main().querySelector("h1").text), "Manualyst vs Gemini Notebook: a NotebookLM alternative that cites the page");
    assert.match(clean(main().querySelector(".intro p").text), /^Manualyst answers from your documents with the page number printed in them/);
    assert.ok(clean(main().text).includes("Gemini Notebook and NotebookLM are trademarks of Google LLC; this page is not affiliated with Google."));
  });

  test("Manualyst's card comes first, with the download button; Gemini Notebook's second, each bullet with its source", () => {
    const cards = main().querySelectorAll(".pick .pick-card");
    assert.equal(cards.length, 2);
    assert.equal(cards[0].getAttribute("data-pick"), "manualyst");
    assert.equal(clean(cards[0].querySelector("h2").text), "Choose Manualyst when you want");
    assert.ok(cards[0].querySelector('a[href="/download/mac"]'));
    assert.equal(cards[1].getAttribute("data-pick"), "gemini");
    assert.equal(clean(cards[1].querySelector("h2").text), "Choose Gemini Notebook when you want");
    const google = cards[1].querySelectorAll("li");
    assert.equal(google.length, 4);
    for (const li of google) assert.ok(li.querySelector('a[href^="#src-"]'), `no source: ${clean(li.text)}`);
  });

  test("the table opens with the differences that matter, and where it runs comes after them", () => {
    const topics = rows().map((r) => r.topic);
    assert.deepEqual(topics.slice(0, 3), ["Citations", "Checking numbers and quotes", "Recordings and video"]);
    for (const late of ["Cost", "Where it runs", "Sources", "How many"]) assert.ok(topics.indexOf(late) > topics.indexOf("Where your documents live"), late);
  });

  test("a Recordings and video row: transcribed on the Mac and cited by the moment, against Google's public videos with captions", () => {
    const r = row("Recordings and video");
    assert.ok(r.m.includes("transcribed on your Mac"), r.m);
    assert.ok(r.m.includes("Answers cite the moment"), r.m);
    assert.ok(r.m.includes("A YouTube video's comments can be read as a document of their own"), r.m);
    assert.ok(r.g.includes('"Only public YouTube videos with captions, either user-uploaded or auto-generated, are supported."'), r.g);
  });

  test("Citations says what Google's help page does not mention", () => {
    assert.ok(row("Citations").g.includes("The help page does not mention page numbers."));
  });

  test("the off-topic Google cells are gone: chat styles under Your exact item, audio languages under Other languages", () => {
    const item = row("Your exact item").g;
    assert.doesNotMatch(item, /Learning Guide|chat styles|response length/i);
    assert.ok(item.startsWith("No profile of an item; you can pick which sources answer a question."), item);
    const lang = row("Other languages").g;
    assert.doesNotMatch(lang, /Audio Overview|80\+|interactive/i);
    assert.equal(lang, "Not described for sources in other languages on the Google pages cited here.");
    // The 80+ languages moved to what Google makes.
    assert.ok(row("What it makes from your sources").g.includes('Audio Overviews in "80+ languages"'));
  });

  test("what was cut stays cut: prices, per-plan counts, the Regulated work row and their sources", () => {
    const text = clean(main().text);
    assert.ok(!rows().some((r) => r.topic === "Regulated work"));
    assert.doesNotMatch(text, /\$\d/);
    assert.doesNotMatch(text, /up to 600|100 to 500 notebooks|Plus \$|Ultra \$/);
    const ids = main().querySelectorAll(".sources li").map((li) => li.id);
    for (const id of ["src-g-usage", "src-g-plans", "src-g-video"]) assert.ok(!ids.includes(id), id);
    // One line in Google's card and the prose say it instead.
    assert.ok(text.includes("an Enterprise edition for a regulated field"));
  });

  test("the iOS minimum cites Apple's App Store listing, and Google's own name is used for the unauthorized edition", () => {
    const where = main().querySelectorAll("table.cmp tbody tr").find((tr) => clean(tr.querySelector("th").text) === "Where it runs");
    const store = main().querySelector("#src-a-ios a");
    assert.equal(store.getAttribute("href"), "https://apps.apple.com/us/app/gemini-notebook/id6737527615");
    assert.ok(where.querySelector('a[href="#src-a-ios"]'));
    assert.ok(clean(where.text).includes("iOS 17 or later"));
    assert.ok(clean(main().text).includes("Standalone Gemini Notebook Enterprise"));
    assert.doesNotMatch(clean(main().text), /the standalone edition/);
  });

  test("the prose puts Manualyst first, and the FAQ hands Google no unsourced advice", () => {
    const heads = main().querySelectorAll(".more h3").map((h) => clean(h.text));
    assert.deepEqual(heads, ["Manualyst", "Gemini Notebook"]);
    const faq = clean(main().querySelector(".faq").text);
    assert.doesNotMatch(faq, /Many people will/);
    assert.match(faq, /Is there an alternative to NotebookLM that runs on a Mac\?\s*Yes, when you need the answer's page and its numbers checked/);
    assert.doesNotMatch(clean(main().text), /has no study features/);
  });
});

describe("the page keeps making audio apart from reading it", () => {
  // Said once in the folded blog post's trade-offs; the page says both halves (test/static/owner-decisions.test.mjs has the fold).
  test("no audio or video overviews, and recordings and YouTube read as sources", () => {
    const main = page(COMPARE).root.querySelector("main");
    const text = clean(main.text);
    assert.doesNotMatch(text, /\(update:/i);
    assert.ok(text.includes("it makes no audio or video overviews"));
    const rec = main.querySelectorAll("table.cmp tbody tr").find((tr) => clean(tr.querySelector("th").text) === "Recordings and video");
    assert.ok(clean(rec.querySelectorAll("td")[0].text).includes("transcribed on your Mac"));
  });
});

describe("/compare lists every comparison", () => {
  const index = page("/compare");
  const main = index.root.querySelector("main");
  const hrefs = main.querySelectorAll("a").map((a) => a.getAttribute("href"));
  // Read from the source: src/lib/compare-index.ts imports its neighbors without an extension, which Node cannot load.
  const INDEX_MODIFIED = /INDEX_MODIFIED = "(\d{4}-\d{2}-\d{2})"/.exec(readFileSync(join(ROOT, "src", "lib", "compare-index.ts"), "utf8"))[1];

  test("every page under src/pages/compare, and the two posts", () => {
    const built = readdirSync(join(ROOT, "src/pages/compare")).map((f) => f.replace(/\.(astro|md)$/, "")).filter((f) => f !== "index").map((f) => `/compare/${f}`);
    assert.ok(built.length >= 4);
    for (const p of [...built, ALTERNATIVES_POST, ASKING_POST]) assert.equal(hrefs.filter((h) => h === p).length, 1, p);
  });

  test("each line is the page's own title and words from its own description, so neither drifts from the page", () => {
    const items = main.querySelectorAll("li");
    assert.equal(items.length, 6);
    for (const li of items) {
      const path = li.querySelector("a").getAttribute("href");
      const guide = GUIDES.find((g) => g.path === path);
      const own = page(path);
      const title = clean(li.querySelector("a").text);
      assert.ok([clean(own.root.querySelector("h1").text), guide?.label].includes(title), `${path}: ${title}`);
      const said = [own.root.querySelector('meta[name="description"]').getAttribute("content"), `${guide?.summary}.`].map((t) => t.toLowerCase());
      const text = clean(li.querySelector("p").text);
      assert.ok(text.length > 20 && said.some((t) => t.includes(text.toLowerCase())), `${path}: ${text}`);
    }
  });

  test("its own sentences are the approved ones, word for word", () => {
    assert.equal(clean(main.querySelector("h1").text), "Manualyst compared");
    assert.equal(
      clean(main.querySelector("h1 + p").text),
      "Manualyst answers from your documents with the page number printed in them, and checks the numbers and quotes against that page, on your Mac. These pages set it beside other tools. Every fact about another tool is from its maker's own pages, linked where it is used, with the day the pages were read.",
    );
    assert.deepEqual(main.querySelectorAll("h2").map((h) => clean(h.text)), ["Side by side", "Questions about NotebookLM", "More tools, on the blog"]);
    assert.equal(clean(main.querySelector(".end p").text), "Each side-by-side page says where the other tool is the better pick.");
  });

  test("it makes no claim of its own", () => {
    assert.ok(hrefs.every((h) => h.startsWith("/")), "no outside link");
    assert.doesNotMatch(clean(main.text), /\$|\bbest\b/i);
  });

  test("it is each comparison's parent", () => {
    for (const p of all.filter((x) => x.path.startsWith("/compare/"))) assert.equal(crumbs(p)[1].item, "https://manualyst.com/compare", p.path);
    // Only theirs: a question page of another section has no such parent.
    assert.deepEqual(crumbs(page("/claude/read-pdfs")).map((c) => c.item), ["https://manualyst.com/", "https://manualyst.com/claude/read-pdfs"]);
  });

  test("it is indexable, and its JSON-LD adds a WebPage and a BreadcrumbList to the site's own nodes, nothing else", () => {
    assert.ok(isIndexable(index));
    assert.equal(index.root.querySelector("title").text, "Compare: NotebookLM, Gemini Notebook, ChatPDF | Manualyst");
    assert.equal(index.root.querySelector('meta[name="description"]').getAttribute("content"), "Manualyst beside Gemini Notebook (formerly NotebookLM) and ChatPDF: sourced, dated comparisons, and where each other tool is the better pick.");
    const everywhere = ["Organization", "Person", "WebSite"];
    assert.deepEqual(graph(index).map((n) => n["@type"]).filter((t) => !everywhere.includes(t)).sort(), ["BreadcrumbList", "WebPage"]);
    assert.equal(graph(index).find((n) => n["@type"] === "WebPage").dateModified, INDEX_MODIFIED);
    assert.deepEqual(crumbs(index).map((c) => c.item), ["https://manualyst.com/", "https://manualyst.com/compare"]);
  });

  test("the sitemap has it with the day it last changed, and /llms.txt after the comparison with Gemini Notebook", () => {
    const xml = readFileSync(join(DIST, "sitemap.xml"), "utf8");
    assert.ok(xml.includes(`<loc>https://manualyst.com/compare</loc><lastmod>${INDEX_MODIFIED}</lastmod>`));
    const lines = readFileSync(join(DIST, "llms.txt"), "utf8").split("\n");
    const at = lines.indexOf("- [Compare](https://manualyst.com/compare): every comparison on the site, each from the other tool's own pages");
    assert.ok(at > 0, "no line in llms.txt");
    assert.ok(lines[at - 1].includes(`(https://manualyst.com${COMPARE})`), lines[at - 1]);
  });

  test("its day is not older than the last change of a page it lists", () => {
    // From the sources, like INDEX_MODIFIED: a new day on one of these pages means the list was looked at again too.
    const read = (...parts) => readFileSync(join(ROOT, ...parts), "utf8");
    const days = { [COMPARE]: /MODIFIED_ISO = "(\d{4}-\d{2}-\d{2})"/.exec(read("src", "lib", "compare.ts"))?.[1] };
    const listed = hrefs.filter((h) => GUIDES.some((g) => g.path === h));
    assert.equal(listed.length, 3, "the question pages on the list");
    for (const path of listed) days[path] = /^updated: "(\d{4}-\d{2}-\d{2})"$/m.exec(read("src", "pages", `${path}.md`))?.[1];
    for (const [path, day] of Object.entries(days)) {
      assert.ok(day, `${path} has no day`);
      assert.ok(INDEX_MODIFIED >= day, `${path} changed on ${day}, INDEX_MODIFIED is ${INDEX_MODIFIED}: move it`);
    }
  });

  test("served, /compare answers 200 and /compare/ ends there", async () => {
    const site = await startSite();
    try {
      assert.equal((await fetch(`${site.url}/compare`, { redirect: "manual" })).status, 200);
      const slash = await fetch(`${site.url}/compare/`, { redirect: "manual" });
      assert.deepEqual([slash.status, slash.headers.get("location")], [308, "/compare"]);
    } finally {
      await site.stop();
    }
  });
});

describe("/compare in a build where one of the two posts is a draft", () => {
  let copy;
  before(() => {
    copy = copyProject();
    // The post no other page links: a link to a draft from anywhere fails a production build by itself.
    const file = join(copy.dir, "src", "content", "blog", `${ASKING_POST.split("/").pop()}.md`);
    const text = readFileSync(file, "utf8");
    assert.match(text, /^draft: false$/m);
    writeFileSync(file, text.replace(/^draft: false$/m, "draft: true"));
  });
  after(() => copy?.remove());

  test("its line is absent, the other post's stays, and nothing built names it", () => {
    const r = buildSite(copy.dir);
    assert.ok(r.ok, `${r.step} failed:\n${r.out.slice(-4000)}`);
    const dist = join(copy.dir, "dist");
    const hrefs = pages(dist).find((p) => p.path === "/compare").root.querySelectorAll("main a").map((a) => a.getAttribute("href"));
    assert.ok(!hrefs.includes(ASKING_POST), "the draft is linked");
    assert.ok(hrefs.includes(ALTERNATIVES_POST), "the published post lost its line");
    const naming = files(dist).filter((f) => /\.(html|xml|txt)$/.test(f) && readFileSync(join(dist, f), "utf8").includes(ASKING_POST));
    assert.deepEqual(naming, []);
  });
});
