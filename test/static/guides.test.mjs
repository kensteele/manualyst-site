// guides.test.mjs: the question pages and the rest of the Semrush checklist of 14 December 2026, on the production
// build. Every page under /compare/<question>, /claude, /use-cases, /guides and /explainers uses the Guide layout,
// is in src/lib/guides.ts (so the footer and /llms.txt link it), says who wrote it and when, carries an Article with
// the founder as author, ends with Questions that become its FAQPage, and has a facts ledger that holds every page it
// links outside the site. Then: the capabilities-and-limits page and its links (P2-9), /pricing.md, the text-to-HTML
// ratio of the pages Semrush flagged (P2-2), the AI document reader title (P2-4), the legal page (P2-8) and the
// release posts' topic links (P3-6).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { files, isIndexable, pages } from "../lib/site.mjs";
import { headersFor } from "../lib/vercel-serve.mjs";
import { GUIDES } from "../../src/lib/guides.ts";
import { RELEASE_TOPICS } from "../../src/lib/release-topics.ts";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const graph = (p) => JSON.parse(p.root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const config = readFileSync(join(ROOT, "src", "config.ts"), "utf8");
const OWNER = /owner: "([^"]+)"/.exec(config)[1];
const REQUIREMENTS = /export const REQUIREMENTS =\s*"([^"]+)"/.exec(config)[1];
const SECTIONS = ["compare", "claude", "use-cases", "guides", "explainers"];
// A ledger is content/sources/<last segment>.md, but where that name was taken by another page's ledger.
const LEDGER_NAME = { "/use-cases/research-papers": "use-cases-research-papers", "/claude/read-pdfs": "claude-read-pdfs", "/claude/upload-limits": "claude-upload-limits", "/claude/plan-and-limits": "claude-plan-and-limits", "/claude/install-claude-code-mac": "claude-install-claude-code-mac" };
const ledgerOf = (path) => join(ROOT, "content", "sources", `${LEDGER_NAME[path] ?? path.split("/").pop()}.md`);

/** The Markdown question pages in src/pages, as paths. */
function guideFiles() {
  const out = [];
  for (const dir of SECTIONS) {
    const d = join(ROOT, "src", "pages", dir);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d)) if (f.endsWith(".md")) out.push({ path: `/${dir}/${f.slice(0, -3)}`, src: readFileSync(join(d, f), "utf8") });
  }
  return out;
}

describe("the question pages", () => {
  const files = guideFiles();

  test("each one is in src/lib/guides.ts, uses the Guide layout, and every listed page is built and indexable", () => {
    assert.ok(files.length >= 10, `${files.length} pages`);
    assert.deepEqual(files.map((f) => f.path).sort(), GUIDES.map((g) => g.path).sort());
    for (const f of files) assert.match(f.src, /^---\nlayout: \.\.\/\.\.\/layouts\/Guide\.astro\n/, f.path);
    for (const g of GUIDES) assert.ok(isIndexable(page(g.path)), g.path);
  });

  for (const g of GUIDES) {
    test(`${g.path}: title, byline, Article by the founder, Questions as its FAQPage, a ledger with its outside links`, () => {
      const p = page(g.path);
      const title = p.root.querySelector("title").text;
      assert.ok(title.endsWith(" | Manualyst") && title.length <= 60, `${title} (${title.length})`);
      assert.ok(p.root.querySelector("main h1"), "no H1");
      const by = p.root.querySelector("[data-byline]");
      assert.ok(by && clean(by.text).startsWith(`By ${OWNER}, founder of Manualyst`), "no byline");
      const article = graph(p).find((n) => n["@type"] === "Article");
      assert.equal(article.author["@id"], "https://manualyst.com/#founder");
      assert.match(article.dateModified, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(by.querySelector("time").getAttribute("datetime"), article.dateModified);
      // The Questions section: four or more, each a question, as the FAQPage.
      const faq = graph(p).find((n) => n["@type"] === "FAQPage");
      assert.ok(faq && faq.mainEntity.length >= 4, "fewer than 4 questions");
      for (const q of faq.mainEntity) assert.match(q.name, /\?$/, q.name);
      // The opening answers at once: a first paragraph of at most 90 words.
      const first = p.root.querySelector("[data-guide-body] p");
      assert.ok(clean(first.text).split(" ").length <= 90, `first paragraph: ${clean(first.text).split(" ").length} words`);
      // Every outside page it links is in its ledger, and the ledger names the page.
      assert.ok(existsSync(ledgerOf(g.path)), `no ledger ${ledgerOf(g.path)}`);
      const ledger = readFileSync(ledgerOf(g.path), "utf8");
      assert.match(ledger, /^# Facts ledger: /);
      const outside = p.root.querySelectorAll("[data-guide-body] a").map((a) => a.getAttribute("href")).filter((h) => /^https?:/.test(h));
      for (const href of outside) assert.ok(ledger.includes(href.replace(/[?#].*$/, "")), `${href} is not in the ledger`);
      // Never "best" as a claim, never private or local AI (every answer goes to Claude).
      const text = clean(p.root.querySelector("main").text);
      assert.doesNotMatch(text, /\bManualyst is the best\b|\b(?:private|local) AI\b/i);
    });
  }

  test("a page that weighs tools against each other ends with the author note and the day the pages were read", () => {
    for (const path of ["/compare/is-notebooklm-free", "/compare/notebooklm-source-limits"]) {
      const note = page(path).root.querySelector("[data-author-note]");
      assert.ok(note, path);
      assert.match(clean(note.text), /read on 14 December 2026/);
    }
  });

  test("the footer's Learn column and /llms.txt link every question page", () => {
    const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
    const footer = page("/").root.querySelectorAll(".site-footer a").map((a) => a.getAttribute("href"));
    for (const g of GUIDES) {
      assert.ok(footer.includes(g.path), `footer: ${g.path}`);
      assert.ok(llms.includes(`(https://manualyst.com${g.path})`), `llms.txt: ${g.path}`);
    }
  });

  test("the sitemap lists each with its updated day", () => {
    const xml = readFileSync(join(DIST, "sitemap.xml"), "utf8");
    for (const g of GUIDES) assert.match(xml, new RegExp(`<loc>https://manualyst\\.com${g.path}</loc><lastmod>\\d{4}-\\d{2}-\\d{2}</lastmod>`), g.path);
  });
});

describe("the NotebookLM question pages say only what Google's pages say", () => {
  test("Is NotebookLM free? answers yes, with the free plan's limits and Google's US prices", () => {
    const text = clean(page("/compare/is-notebooklm-free").root.querySelector("main").text);
    for (const s of ["Sign up at no charge by using your gmail account", "up to 100 notebooks with up to 50 sources each", "$4.99", "$19.99 a month, or $199.99 a year", "Subject to Change"]) assert.ok(text.includes(s), s);
    // Google gives per-day numbers only for work and school accounts: the page never offers them as the free plan's.
    assert.doesNotMatch(text, /free plan[^.]*50 chats a day/i);
    assert.ok(text.includes(REQUIREMENTS.slice(0, 40)) || text.includes("Claude's free plan does not include Claude Code"));
  });

  test("the source limits page gives every plan's number and says where Google's pages differ", () => {
    const text = clean(page("/compare/notebooklm-source-limits").root.querySelector("main").text);
    for (const s of ["500,000 words or up to 200MB", "Up to 600 per notebook", "Each notebook is independent"]) assert.ok(text.includes(s), s);
    const cells = page("/compare/notebooklm-source-limits").root.querySelectorAll("table")[0].querySelectorAll("td").map((td) => clean(td.text));
    for (const n of ["50", "100", "300", "500", "600"]) assert.ok(cells.includes(n), n);
  });
});

describe("the research pages of 25 December 2026 say what they are and what the app does not do", () => {
  test("the literature review matrix: the filled example is not Manualyst's, every cell of a finding has its page, and there is no matrix feature", () => {
    const p = page("/guides/literature-review-matrix");
    const text = clean(p.root.querySelector("main").text);
    for (const s of ["it is not an answer or a table made by Manualyst", "Manualyst has no separate matrix feature", "how well it fills in a matrix has not been measured"]) assert.ok(text.includes(s), s);
    const tables = p.root.querySelectorAll("[data-guide-body] table").filter((t) => t.text.includes("Chrupała 2026"));
    assert.equal(tables.length, 2);
    for (const td of tables.flatMap((t) => t.querySelectorAll("tbody tr").flatMap((r) => r.querySelectorAll("td").slice(1)))) assert.match(clean(td.text), /\((?:PDF )?pp?\. \d+(?: to \d+)?\)$/, td.text);
  });

  test("the matrix template: the CSV file the page links is there, has the header of the block on the page and a page column beside each fact, and an empty row", () => {
    const p = page("/guides/literature-review-matrix");
    const links = p.root.querySelectorAll('[data-guide-body] a[href$=".csv"]');
    assert.equal(links.length, 1);
    const file = join(DIST, links[0].getAttribute("href"));
    assert.ok(existsSync(file), `${links[0].getAttribute("href")} is not in the build`);
    const csv = readFileSync(file, "utf8");
    // The link gives the type and a size that is true; plain ASCII, so no spreadsheet guesses the encoding wrong.
    assert.match(clean(links[0].text), /\(CSV, under 1 KB\)$/);
    assert.ok(Buffer.byteLength(csv) < 1000, `${Buffer.byteLength(csv)} bytes`);
    assert.match(csv, /^[\x20-\x7e\n]+$/);
    // The highlighter wraps the block's words in spans, and the parser gives a pre's content as it stands in the HTML.
    const plain = (html) => html.replace(/<[^>]+>/g, "").replace(/&(?:quot|#34|#x22);/g, '"').trim();
    const block = p.root.querySelectorAll("[data-guide-body] pre").map((e) => plain(e.innerHTML)).find((t) => t.startsWith("Paper,"));
    assert.ok(block, "no CSV block on the page");
    const rows = csv.trimEnd().split("\n");
    assert.deepEqual(rows.slice(0, 2), block.split("\n"), "the file does not start with the two lines on the page");
    const header = rows[0].split(",");
    assert.deepEqual(header, ["Paper", "Question", "Question page", "Method and data", "Method page", "Main finding", "Finding page", "Limits", "Limits page", "My notes"]);
    for (const r of rows) assert.equal(r.replace(/"[^"]*"/g, "x").split(",").length, header.length, r);
    assert.ok(rows.some((r) => /^,+$/.test(r)), "no empty row");
  });

  test("document search: one project at a time, not a company's drives, and page search has no model", () => {
    const text = clean(page("/use-cases/document-search").root.querySelector("main").text);
    for (const s of ["It searches one project at a time.", "It does not search company drives, your email or files you have not imported.", "Page search is ordinary code on your Mac"]) assert.ok(text.includes(s), s);
  });
});

describe("what Manualyst does, and its limits (P2-9)", () => {
  test("is a docs page linked from the home page, How it works, the comparison and every question page", () => {
    const limits = page("/docs/limits");
    assert.ok(isIndexable(limits));
    for (const path of ["/", "/how-it-works", "/compare/notebooklm", ...GUIDES.map((g) => g.path)]) assert.ok(page(path).root.querySelector('main a[href="/docs/limits"]'), path);
    const text = clean(limits.root.querySelector("main").text);
    for (const s of ["9 hours 45 minutes", "macOS 13 or later", "never as \"wrong\"", "The documentation gives no number"]) assert.ok(text.includes(s), s);
  });

  test("/pricing.md says the price in plain Markdown, from the site's own sentence", () => {
    const md = readFileSync(join(DIST, "pricing.md"), "utf8");
    assert.match(md, /^# Pricing: Manualyst\n/);
    assert.ok(md.includes(REQUIREMENTS));
    assert.ok(md.includes("- Price: $0."));
    assert.ok(md.includes("Claude's free plan does not include Claude Code."));
    assert.ok(readFileSync(join(DIST, "llms.txt"), "utf8").includes("(https://manualyst.com/pricing.md)"));
  });
});

describe("the site audit's text-to-HTML ratio (P2-2)", () => {
  // Semrush flagged pages at a ratio of 0.10 or less, counted as visible text against the whole HTML. The shared
  // stylesheet was inlined into every page (23 to 36 KB); it is a cached file in /_astro/ now.
  const ratio = (html) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length / html.length;
  for (const path of ["/showcase", "/showcase/bee-code", "/showcase/heat-walks", "/showcase/oscillator-attention", "/showcase/purcell-swimmer", "/docs/phone", "/docs/quick-start", "/docs/check-sources", "/download/mac", "/blog/release-0-1-12", "/blog/release-0-1-13"]) {
    test(`${path} is above 0.10`, () => {
      const r = ratio(page(path).html);
      assert.ok(r > 0.1, `${path}: ${r.toFixed(3)}`);
    });
  }

  test("the shared styles are a linked file under /_astro/, not copied into each page", () => {
    const home = page("/").html;
    assert.match(home, /<link rel="stylesheet" href="\/_astro\/[^"]+\.css"/);
    const inline = [...home.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].reduce((a, m) => a + m[1].length, 0);
    assert.ok(inline < 12000, `${inline} bytes of inline CSS on the home page`);
  });
});

describe("titles that name what people search (P2-4, P2-8, row 20)", () => {
  test("How it works is the AI document reader page", () => {
    const p = page("/how-it-works");
    assert.equal(p.root.querySelector("title").text, "AI document reader: how it works | Manualyst");
    assert.match(clean(p.root.querySelector(".lede").text), /^Manualyst is an AI document reader for your Mac\./);
    assert.match(clean(p.root.querySelector("main").text), /That is AI document analysis held to the page/);
  });

  test("the legal page is about legal document review, and still gives no legal advice", () => {
    const p = page("/docs/legal");
    assert.equal(p.root.querySelector("title").text, "Legal document review with page citations | Manualyst");
    const text = clean(p.root.querySelector("main").text);
    assert.match(text, /For legal document review on your Mac/);
    assert.match(text, /it gives no legal advice/);
    assert.doesNotMatch(text, /\bAI lawyer\b/i);
  });
});

describe("release posts link the pages that own what they added (P3-6)", () => {
  // A release's post is written ahead of it as a draft, with its topics; a draft is in no production build.
  const isDraft = (id) => /^draft: true$/m.test(readFileSync(join(ROOT, "src", "content", "blog", `${id}.md`), "utf8"));
  for (const [id, topics] of Object.entries(RELEASE_TOPICS)) {
    test(`/blog/${id}`, { skip: isDraft(id) && "a draft" }, () => {
      const nav = page(`/blog/${id}`).root.querySelector("[data-release-topics]");
      assert.ok(nav, "no topic links");
      for (const t of topics) {
        assert.ok(nav.querySelector(`a[href="${t.href}"]`), t.href);
        assert.ok(isIndexable(page(t.href)), `${t.href} is not an indexable page`);
      }
    });
  }

  test("every release post has its topics", () => {
    const releases = all.filter((p) => /^\/blog\/release-\d+-\d+-\d+$/.test(p.path)).map((p) => p.path.slice(6));
    assert.deepEqual(releases.sort(), Object.keys(RELEASE_TOPICS).filter((id) => !isDraft(id)).sort());
  });
});

describe("the explainer files themselves stay out of search", () => {
  // Semrush's offline audit (audit local, 14 December 2026) found the raw explainer files, the pages the app wrote as
  // they were made, with long titles and no description. They are shown framed on /showcase/<paper>/full, which is
  // noindex; the files get the same answer from a header, and stay as the app made them.
  test("every /showcase/<paper>/explainer.htm is sent with X-Robots-Tag: noindex, and its showcase page is not", () => {
    const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
    const htm = files(DIST).filter((f) => /^showcase\/[a-z-]+\/explainer\.htm$/.test(f));
    assert.ok(htm.length >= 6, `${htm.length} explainer files`);
    for (const f of htm) {
      assert.deepEqual(headersFor(VERCEL, `/${f}`).filter((h) => h.key === "X-Robots-Tag").map((h) => h.value), ["noindex"], f);
      const main = `/${f.replace(/\/explainer\.htm$/, "")}`;
      assert.deepEqual(headersFor(VERCEL, main).filter((h) => h.key === "X-Robots-Tag"), [], main);
    }
  });
});
