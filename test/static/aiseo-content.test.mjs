// aiseo-content.test.mjs: the content review for AI search (12 December 2026), on the production build. Pages with
// real questions end with a visible "Questions" section, and their FAQPage holds exactly those questions and answers
// (src/lib/faq.ts reads them back from the page's own HTML), while no other page but the home page and the comparison
// has one; the claims the review found wrong or out of date stay corrected (each with the sentence that replaced it);
// the new Owner's manuals page is in the docs' navigation, the index, the footer, the sitemap, llms.txt and
// llms-full.txt; one Person (@id) is the Organization's founder and every owner's post's author, on every page; and a
// post's "Updated" date moved only where this review changed the post. Negatives on made-up HTML must each be caught.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { isIndexable, pages } from "../lib/site.mjs";
import { faqFromHtml, htmlText } from "../../src/lib/faq.ts";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const graphOf = (p) => JSON.parse(p.root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const textOf = (path) => clean(page(path).root.querySelector("main").text);
const llms = () => readFileSync(join(DIST, "llms.txt"), "utf8");
const full = () => readFileSync(join(DIST, "llms-full.txt"), "utf8");

// The owning pages of real questions (REVIEW: section 2). The home page and the comparison keep their own lists.
const FAQ_PAGES = [
  "/docs/manuals",
  "/docs/claude-plan",
  "/docs/install-mac",
  "/docs/interactive-pages",
  "/docs/research-papers",
  "/docs/patents",
  "/docs/legal",
  "/docs/other-apps",
  "/docs/recordings",
  "/docs/check-sources",
  "/blog/check-sources",
];
const OWN_LISTS = ["/", "/compare/notebooklm"];

/** The questions a reader sees: each h3 of the "Questions" section and the text after it, up to the next heading. */
function visibleFaq(p) {
  const body = p.root.querySelector("article.prose") ?? p.root.querySelector(".post-body");
  if (!body) return [];
  const kids = body.childNodes.filter((n) => n.nodeType === 1);
  const start = kids.findIndex((n) => n.tagName === "H2" && clean(n.text) === "Questions");
  if (start === -1) return [];
  const out = [];
  for (const n of kids.slice(start + 1)) {
    if (n.tagName === "H2") break;
    if (n.tagName === "H3") out.push({ q: clean(n.text), a: "" });
    else if (out.length) out.at(-1).a = clean(`${out.at(-1).a} ${n.text}`);
  }
  return out;
}
const ldFaq = (p) => graphOf(p).find((n) => n["@type"] === "FAQPage")?.mainEntity.map((q) => ({ q: q.name, a: clean(q.acceptedAnswer.text) })) ?? null;

describe("questions on the page and in its FAQPage", () => {
  test("each owning page ends its text with a Questions section of three to five real questions", () => {
    for (const path of FAQ_PAGES) {
      const faq = visibleFaq(page(path));
      assert.ok(faq.length >= 3 && faq.length <= 5, `${path}: ${faq.length} questions`);
      for (const { q, a } of faq) {
        assert.match(q, /\?$/, `${path}: "${q}" is not a question`);
        assert.ok(a.split(" ").length >= 15, `${path}: the answer to "${q}" is too short to stand alone`);
      }
    }
  });

  test("its FAQPage holds exactly the visible questions and answers, in order", () => {
    for (const path of FAQ_PAGES) {
      const p = page(path);
      assert.deepEqual(ldFaq(p), visibleFaq(p), path);
    }
  });

  test("no other page has an FAQPage, and the home page and the comparison keep theirs", () => {
    for (const p of all.filter(isIndexable)) {
      if (FAQ_PAGES.includes(p.path)) continue;
      const has = ldFaq(p) !== null;
      assert.equal(has, OWN_LISTS.includes(p.path), `${p.path}: FAQPage ${has ? "present" : "missing"}`);
      assert.deepEqual(visibleFaq(p), [], `${p.path}: a Questions section without its FAQPage`);
    }
  });

  test("llms-full.txt carries the docs' questions too", () => {
    assert.ok(full().includes("### Can AI read my car's owner's manual and tell me the page?"));
    assert.ok(full().includes("### Can I use my Claude subscription for my PDFs instead of an API key?"));
  });

  test("negatives: the reader of the HTML stops at the next section, decodes entities, and finds nothing without the heading", () => {
    const html = `<h2 id="x">Limits</h2><p>One.</p><h2 id="questions">Questions</h2><h3 id="a">Is it &#x26; it?</h3><p>Yes, &quot;p. 31&quot;.</p><p>And <a href="/">more</a>.</p><h3>Two?</h3><p>No.</p><h2>Sources</h2><h3>Not a question?</h3><p>Out.</p>`;
    assert.deepEqual(faqFromHtml(html), [{ q: "Is it & it?", a: 'Yes, "p. 31". And more.' }, { q: "Two?", a: "No." }]);
    assert.deepEqual(faqFromHtml(html.replace("Questions</h2>", "Questions asked</h2>")), []);
    assert.deepEqual(faqFromHtml("<p>No section.</p>"), []);
    assert.equal(htmlText("a&nbsp;b &amp; c&#39;s <b>d</b>"), "a b & c's d");
    // A page whose FAQPage lost a question, or got one the page does not show, is caught by the comparison above.
    const p = page("/docs/manuals");
    const seen = visibleFaq(p);
    assert.notDeepEqual(seen.slice(1), seen);
    assert.notDeepEqual([...seen, { q: "Extra?", a: "x" }], seen);
  });
});

describe("the corrected claims stay corrected", () => {
  // [page, what must not come back, what replaced it]. App evidence is in REVIEW.md; each row is a sentence the
  // review found wrong or out of date against the app at 528bfb3 (0.1.13).
  const rows = [
    ["/", /cuts out and describes every figure|stored with their page and described, so/, "cuts out every figure and describes the ones search needs"],
    ["/", /with the network fenced off/, "with the network held to the page's own folder and a few public script and font hosts"],
    ["/", null, "measured on 27 November 2026, these values were found on their cited pages"],
    ["/how-it-works", /A description of each figure by Claude/, "A description by Claude of every figure in a document with fewer than 20, else of those on pages with little text"],
    ["/how-it-works", null, "between 21 and 28 November 2026, with Docling 2.148.0 and 2.151.1"],
    ["/compare/notebooklm", /figures are cut out of PDFs, described by Claude and searchable/, "Claude describes them for search: every figure of a document with fewer than 20, else those on pages with little text."],
    ["/compare/notebooklm", /graphify, on Apple silicon\)/, "graphify, set up from the app on Apple silicon"],
    ["/blog/check-sources", /46 of its 54/, "found only 28 of its 54 values with a unit on the cited pages"],
    ["/blog/check-sources", null, "in the translation, when the value is only in the page's stored machine translation into English"],
    ["/blog/check-sources", null, "\"100 lb-ft\" is a torque, never \"100 lb\""],
    ["/blog/recordings-cited-transcripts", /A recording may run up to one hour for now|Recordings stop at one hour|Speaker labels cannot be set up from the Mac app yet/, "Both were lifted in 0.1.5."],
    ["/blog/interactive-artifacts-claude-code", /sandbox="allow-scripts" and the server/, "sandbox=\"allow-scripts allow-forms allow-modals allow-popups allow-downloads\""],
    ["/blog/interactive-artifacts-claude-code", null, "Since 0.1.11 a page can also be passed on without claude.ai"],
    ["/blog/building-on-docling", /has not been measured on a real scanned manual yet/, "Docling read the 91 pages in 69 seconds"],
    ["/blog/building-on-docling", /After an import, Manualyst asks Claude to describe the figures/, "After a small document is imported, Manualyst asks Claude to describe its figures by itself"],
    ["/blog/manualyst-vs-gemini-notebook", /using your own Claude subscription/, "using your own Claude plan or API key"],
    ["/docs/document-graphs", /the app has no setting to pick Sonnet/, "from the command line, manualyst manual graph takes --model"],
    ["/docs/share-link", /before this release/, "before 0.1.11, sharing was tested against stand-ins only"],
    ["/docs/share-link", /Share link is beside Publish in the viewer/, "beside Publish, when the project offers it"],
    ["/docs/recordings", /before this release|your Claude subscription/, "Reading comments has been tested against a stand-in, not yet against YouTube itself."],
    ["/docs/quick-start", /signed in with your Claude subscription/, "signed in with your Claude plan or set up with an Anthropic API key"],
    ["/docs/legal", /your Claude subscription/, "use your Claude plan or API key"],
    ["/docs/document-graphs", /Your Claude subscription/, "Your Claude plan or API key"],
    ["/docs/interactive-pages", /with the network fenced off/, "A quick reference card: one screen to take in at a glance"],
    ["/whats-new", /Claude subscription \(a paid plan\)/, "signed in with your own Claude Pro, Max or Ultra plan or set up with an Anthropic API key"],
    ["/whats-new", null, "and (until 0.1.13) the project's Publish setting turned on"],
    ["/whats-new", null, "From the source: install the web UI as an app"],
    ["/showcase/purcell-swimmer", /made the other three explainers\./, "the two patent explainers were made with Fable 5.2"],
    ["/showcase/purcell-swimmer", null, "Check sources stopped reading a page's drawing code in 0.1.2."],
  ];
  for (const [path, gone, now] of rows) {
    test(`${path}: ${now.slice(0, 70)}`, () => {
      const t = textOf(path);
      if (gone) assert.doesNotMatch(t, gone, path);
      assert.ok(t.includes(now), `${path} does not say: ${now}`);
    });
  }

  test("the six explainers say where their advisor was set", () => {
    for (const p of all.filter((x) => /^\/showcase\/[a-z-]+$/.test(x.path))) {
      const t = clean(p.root.querySelector("main").text);
      assert.doesNotMatch(t, /the Claude Code setting the app runs with/, p.path);
      assert.ok(t.includes("set in the owner's Claude Code settings, which the app's runs use"), p.path);
    }
  });

  test("llms.txt states the figure rule, the Fable 5.2 Quick Card and the manuals page", () => {
    const t = llms();
    assert.doesNotMatch(t, /Figures in PDFs are described by Claude and searchable/);
    assert.ok(t.includes("every figure of a document with fewer than 20, else those on pages with fewer than 40 words of text"));
    assert.ok(t.includes("$2.52 to $3.68 on Opus 5.5 (one on Fable 5.2, $5.19)"));
  });

  test("a release post keeps its words and says, dated, which of its limits a later release lifted", () => {
    const since = "Since then (December 12, 2026):";
    const notes = {
      "/blog/release-0-1-4": ["from 0.1.5 a recording may run up to 9 hours 45 minutes", "voice input came in 0.1.8."],
      "/blog/release-0-1-5": ["voice input came in 0.1.8."],
      "/blog/release-0-1-6": ["fixed in 0.1.8.", "fixed in 0.1.8 for Check sources and the page buttons under an answer, and in 0.1.9", "voice input came in 0.1.8."],
      "/blog/release-0-1-7": ["fixed in 0.1.8 for Check sources", "voice input came in 0.1.8."],
      "/blog/release-0-1-8": ["the page fix came in 0.1.9."],
      "/blog/release-0-1-11": ["from 0.1.13 Share link works with the project's Publish setting off."],
    };
    for (const [path, says] of Object.entries(notes)) {
      const t = textOf(path);
      for (const s of says) assert.ok(t.includes(`${since} ${s}`) || (t.includes(since) && t.includes(s)), `${path}: ${s}`);
    }
    // The limits stay as they were written: news is not rewritten.
    assert.ok(textOf("/blog/release-0-1-11").includes("Sharing needs more than a download does: an account that has been approved, and the project's Publish setting turned on"));
    assert.ok(textOf("/blog/release-0-1-5").includes("Voice input does not work in the app, and Windows and Linux come later."));
  });
});

describe("the Owner's manuals page", () => {
  const path = "/docs/manuals";
  test("is in the docs' navigation, the docs index, the footer, the sitemap, llms.txt and llms-full.txt", () => {
    assert.ok(page(path).root.querySelector(`nav.docs-nav a[href="${path}"][aria-current="page"]`));
    assert.ok(page("/docs").root.querySelector(`article.prose a[href="${path}"]`));
    assert.ok(page("/").root.querySelector(`footer a[href="${path}"]`));
    assert.ok(readFileSync(join(DIST, "sitemap.xml"), "utf8").includes(`<loc>https://manualyst.com${path}</loc>`));
    assert.ok(llms().includes(`https://manualyst.com${path})`));
    assert.ok(full().includes(`Source: https://manualyst.com${path}\n`));
  });

  test("is linked from the home page and two posts", () => {
    assert.ok(page("/").root.querySelector(`section[aria-labelledby="try-h"] a[href="${path}"]`));
    assert.ok(page("/blog/building-on-docling").root.querySelector(`.post-body a[href="${path}"]`));
  });

  test("answers first, with question headings, five steps and a table of the item kinds", () => {
    const p = page(path);
    const first = clean(p.root.querySelectorAll("article.prose > p")[0].text);
    assert.match(first, /^To ask about an owner's manual and get the page, import the manual's PDF/);
    assert.ok(first.includes('cites the page number printed in the manual, such as "p. 251"'));
    const h2 = p.root.querySelectorAll("article.prose h2").map((h) => clean(h.text));
    assert.ok(h2.includes("How do I ask about my manual and get the page?"));
    assert.ok(h2.includes('Which page does "p. 31" mean?'));
    assert.equal(p.root.querySelectorAll("article.prose > ol > li").length, 5);
    const kinds = p.root.querySelectorAll("article.prose table tbody tr").map((r) => clean(r.querySelector("td").text));
    assert.deepEqual(kinds, ["Vehicle", "Appliance", "Electronics", "Tool"]);
  });

  test("never says a VIN is sent, and states the figure rule as the app does", () => {
    const t = textOf(path);
    assert.ok(t.includes("never a VIN or serial number"));
    assert.ok(t.includes("Claude describes every figure of a manual with fewer than 20"));
  });

  test("has a facts ledger", () => {
    const ledger = readFileSync(join(ROOT, "content", "sources", "manuals.md"), "utf8");
    assert.match(ledger, /^# Facts ledger: docs\/manuals/);
    assert.ok(ledger.includes("App commit: 528bfb3"));
  });
});

describe("the author and the organization are one entity each", () => {
  const PERSON = "https://manualyst.com/#founder";
  test("every page has the Person, the Organization's founder is it, and every owner's post names it as author", () => {
    for (const p of all) {
      const g = graphOf(p);
      const person = g.find((n) => n["@id"] === PERSON);
      assert.ok(person && person["@type"] === "Person" && person.name === "Ken Steele", `${p.path}: no Person node`);
      const org = g.find((n) => n["@type"] === "Organization");
      assert.deepEqual(org.founder, { "@id": PERSON }, p.path);
      const post = g.find((n) => n["@type"] === "BlogPosting");
      if (post) {
        assert.equal(post.author["@id"], PERSON, p.path);
        assert.equal(post.author.name, "Ken Steele", p.path);
        assert.ok(clean(p.root.querySelector(".meta").text).startsWith(`By ${post.author.name}`), `${p.path}: the byline is not the author`);
      }
    }
  });
});

describe("Updated only where the content changed", () => {
  // The posts this review changed carry its day; the others keep theirs (none, or an earlier one).
  const CHANGED = ["check-sources", "recordings-cited-transcripts", "interactive-artifacts-claude-code", "building-on-docling", "release-0-1-4", "release-0-1-5", "release-0-1-6", "release-0-1-7", "release-0-1-8", "release-0-1-11", "manualyst-vs-gemini-notebook"];
  const UNCHANGED = ["docling-mlx-whisper", "release-0-1-9", "release-0-1-10", "release-0-1-12", "release-0-1-13"];
  const front = (slug) => /^---\n([\s\S]*?)\n---/.exec(readFileSync(join(ROOT, "src", "content", "blog", `${slug}.md`), "utf8"))[1];
  test("a changed post shows Updated December 12, 2026 and has it as dateModified; an unchanged one has no Updated", () => {
    for (const slug of CHANGED) {
      assert.match(front(slug), /^updated: 2026-12-12$/m, slug);
      const p = page(`/blog/${slug}`);
      assert.ok(clean(p.root.querySelector(".meta").text).includes("Updated December 12, 2026"), slug);
      assert.equal(graphOf(p).find((n) => n["@type"] === "BlogPosting").dateModified.slice(0, 10), "2026-12-12", slug);
    }
    for (const slug of UNCHANGED) {
      assert.doesNotMatch(front(slug), /^updated:/m, slug);
      assert.ok(!clean(page(`/blog/${slug}`).root.querySelector(".meta").text).includes("Updated"), slug);
    }
  });
});
