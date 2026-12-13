// compare.test.mjs: the comparison with Gemini Notebook, reframed so Manualyst leads and demoted to the footer
// (the review of 12 December 2026). Checked on the production build: the top nav has no Compare entry while the
// footer keeps the link, the home page has no comparison band and its answer about NotebookLM opens with
// Manualyst, How it works does too, and on the page Manualyst's card comes first, the table opens with the
// differences that matter, has a Recordings and video row, no off-topic Google cells and none of the rows and
// details that were cut (prices, per-plan counts, Regulated work). Making audio stays apart from reading it, as
// the blog post that was folded into the page (12 December 2026) said it.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const COMPARE = "/compare/notebooklm";
// The pages with the site's layout: the ones with its main navigation.
const withNav = all.filter((p) => p.root.querySelector("nav#site-nav"));

describe("demoted: only people already comparing are sent to the comparison", () => {
  test("the top nav has no Compare entry on any page, and the footer keeps the link", () => {
    assert.ok(withNav.length > 20, `${withNav.length} pages with the main navigation`);
    for (const p of withNav) {
      const nav = p.root.querySelector("nav#site-nav");
      assert.equal(nav.querySelectorAll(`a[href="${COMPARE}"]`).length, 0, `${p.path}: the top nav links the comparison`);
      assert.ok(!nav.querySelectorAll("a").some((a) => clean(a.text) === "Compare"), `${p.path}: the top nav says Compare`);
      const foot = p.root.querySelector('footer nav[aria-label="Footer"]');
      assert.ok(foot?.querySelector(`a[href="${COMPARE}"]`), `${p.path}: the footer lost the comparison`);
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
    assert.equal(clean(main().querySelector("h1").text), "Manualyst vs Gemini Notebook: a NotebookLM alternative for Mac");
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
