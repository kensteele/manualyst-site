// semrush-content.test.mjs: the content changes from the Semrush research of 13 December 2026, on the production
// build. Each question or heading people search for is on the page that owns it, said once and true to the app:
// "NotebookLM alternative" in the comparison's title and heading, with Google's own answer to "Is NotebookLM
// free?"; "Which AI is best at reading PDFs?" on the home page without a claim to be best; Claude Code's questions on
// Your Claude plan; the manuals, recordings, interactive pages, papers, patents and legal headings and questions; the
// showcase's titles led by their topic; a published post comparing NotebookLM alternatives, linked with the comparison
// both ways and with its facts ledger; and the site audit's items: titles of at most 70 characters, thin tag pages
// noindex and out of the sitemap, no link whose text is its own address (the install page, through
// scripts/sync-docs.mjs), and the full-screen explainers kept noindex while their showcase pages stay indexable.
// Last, the final review's fixes: Elephas's two prices, "number only" by a case the check reports so, the profile or
// context in what goes to Claude, and no heading that says Manualyst cannot use a local model.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, runNode } from "../lib/build.mjs";
import { isIndexable, isNoindex, pages } from "../lib/site.mjs";
import { tagNoindex } from "../../src/lib/tags.ts";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const textOf = (path) => clean(page(path).root.querySelector("main").text);
const titleOf = (path) => clean(page(path).root.querySelector("title").text);
const graphOf = (p) => JSON.parse(p.root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const ldFaq = (p) => graphOf(p).find((n) => n["@type"] === "FAQPage")?.mainEntity.map((q) => ({ q: q.name, a: clean(q.acceptedAnswer.text) })) ?? [];
const sitemap = () => readFileSync(join(DIST, "sitemap.xml"), "utf8");
/** The questions of a docs page or post: each h3 after the "Questions" h2, with the text up to the next heading. */
function questions(path) {
  const body = page(path).root.querySelector("article.prose") ?? page(path).root.querySelector(".post-body");
  const kids = body.childNodes.filter((n) => n.nodeType === 1);
  const start = kids.findIndex((n) => n.tagName === "H2" && clean(n.text) === "Questions");
  const out = [];
  for (const n of kids.slice(start + 1)) {
    if (n.tagName === "H2") break;
    if (n.tagName === "H3") out.push({ q: clean(n.text), a: "", el: [] });
    else if (out.length) {
      out.at(-1).a = clean(`${out.at(-1).a} ${n.text}`);
      out.at(-1).el.push(n);
    }
  }
  return out;
}
const answer = (path, q) => questions(path).find((f) => f.q === q) ?? assert.fail(`${path} has no question "${q}"`);

describe("the comparison carries \"NotebookLM alternative\"", () => {
  const C = "/compare/notebooklm";
  test("in its title and its heading, which keeps both of Google's names", () => {
    // Checklist P2-3 (14 December 2026): both of Google's names, and "Manualyst" once, in the suffix.
    assert.equal(titleOf(C), "NotebookLM / Gemini Notebook alternative | Manualyst");
    assert.ok(titleOf(C).length <= 60);
    assert.equal(clean(page(C).root.querySelector("main h1").text), "Manualyst vs Gemini Notebook: a NotebookLM alternative");
    assert.equal(graphOf(page(C)).find((n) => n["@type"] === "WebPage").name, "Manualyst vs Gemini Notebook: a NotebookLM alternative");
  });

  test("its questions are the ones people ask, in its FAQPage too", () => {
    const faq = page(C).root.querySelectorAll(".faq dt").map((d) => clean(d.text));
    assert.deepEqual(faq, ["Is there an alternative to NotebookLM that runs on a Mac?", "Is Manualyst a free NotebookLM alternative?", "Is NotebookLM free?", "Is NotebookLM now called Gemini Notebook?", "What are the Gemini Notebook alternatives?", "Can I use both?"]);
    assert.deepEqual(ldFaq(page(C)).map((f) => f.q), faq);
  });

  test("\"Is NotebookLM free?\" is answered from Google's dated plans page, and Manualyst's own cost names the local model first, then the paid plan", () => {
    const dd = (q) => clean(page(C).root.querySelectorAll(".faq div").find((d) => clean(d.querySelector("dt").text) === q).querySelector("dd").text);
    const google = dd("Is NotebookLM free?");
    assert.ok(google.includes('says to "Sign up at no charge" with a Google account. The free plan takes 50 sources per notebook'), google);
    assert.ok(google.includes("(Google's plans page, read 14 December 2026)"), google);
    assert.ok(page(C).root.querySelector("#src-g-limits a[href='https://support.google.com/gemininotebook/answer/16213268']"));
    const ours = dd("Is Manualyst a free NotebookLM alternative?");
    // The owner, 2026-12-26: Claude is not required, so the answer is yes and names the local choice before the plan.
    assert.ok(ours.startsWith("Yes. The app is a free download, with no account."), ours);
    assert.ok(ours.indexOf("in LM Studio or Ollama, is enough") > 0 && ours.indexOf("in LM Studio or Ollama, is enough") < ours.indexOf("Claude Pro, Max or Ultra plan"), ours);
    assert.ok(ours.includes("Claude's free plan does not include Claude Code."), ours);
  });

  test("it links the post on other alternatives, and the post links it", () => {
    assert.ok(page(C).root.querySelector('section.more a[href="/blog/notebooklm-alternatives-mac"]'));
    assert.ok(page("/blog/notebooklm-alternatives-mac").root.querySelectorAll('.post-body a[href="/compare/notebooklm"]').length >= 2);
  });
});

describe("the home page answers \"Which AI is best at reading PDFs?\" without claiming to be best", () => {
  test("with the printed page, Check sources and the dated measurement, linked to Check sources", () => {
    const div = page("/").root.querySelectorAll(".faq div").find((d) => clean(d.querySelector("dt").text) === "Which AI is best at reading PDFs?");
    assert.ok(div, "no such question on the home page");
    const a = clean(div.querySelector("dd").text);
    assert.ok(a.includes("cites the page number printed in the PDF"), a);
    assert.ok(a.includes("Check sources then looks up each quote, and each value with a unit, on the page it cites"), a);
    assert.ok(a.includes("measured on 27 November 2026, 142 of 144, 103 of 117 and 116 of 122 values were found on their cited pages."), a);
    // The final review (13 December 2026): the question keeps the searchers' "best", and the answer's only "best" is
    // the one that says no tool has been shown to be it.
    assert.ok(a.startsWith("No single tool has been shown to be best at reading PDFs, and Manualyst has not been measured against the others."), a);
    assert.equal(a.match(/\bbest\b/gi).length, 1, a);
    assert.ok(div.querySelector('dd a[href="/docs/check-sources"]'));
    assert.ok(ldFaq(page("/")).some((f) => f.q === "Which AI is best at reading PDFs?"));
  });
});

describe("the docs pages own their questions", () => {
  test("Your Claude plan: Is Claude Code free, a Pro subscription, and reading PDFs, in five questions", () => {
    const P = "/docs/claude-plan";
    assert.deepEqual(questions(P).map((f) => f.q), [
      "Is Claude Code free?",
      "Can I use Claude Code with a Pro subscription instead of an API key?",
      "Can Claude Code read PDFs?",
      "Can the Mac app use an Anthropic API key?",
      "How much of my plan does one question use?",
    ]);
    const free = answer(P, "Is Claude Code free?").a;
    assert.ok(free.startsWith("Not on Claude's free plan."), free);
    assert.ok(free.includes("lists none in the free plan (read on 12 December 2026)"), free);
    assert.ok(free.includes("Claude Code also runs on an Anthropic API key"), free);
    assert.ok(answer(P, "Can Claude Code read PDFs?").a.includes('read a page by the number printed on it, such as "p. 251"'));
    assert.equal(titleOf(P), "Your Claude plan, an API key or a local model | Manualyst");
  });

  test("Owner's manuals is headed by the question people ask, and says the owner imports the PDF", () => {
    assert.equal(clean(page("/docs/manuals").root.querySelector("main h1").text), "Ask your owner's manual a question and get the page");
    assert.match(textOf("/docs/manuals"), /To ask about an owner's manual and get the page, import the manual's PDF/);
    assert.doesNotMatch(textOf("/docs/manuals"), /finds? (?:the|your) manual/i);
  });

  test("Recordings: a YouTube video's timestamp, as the app does it", () => {
    const a = answer("/docs/recordings", "Can I ask questions about a YouTube video and get the timestamp?").a;
    for (const s of ["Use YouTube's captions", "Open on YouTube at 12:47", "Read its comments", "one thread a page", "up to 4 hours, one video at a time"]) assert.ok(a.includes(s), s);
  });

  test("Interactive pages names a one-screen quick reference card and a step-by-step guide first, and asks how to make the card", () => {
    const first = clean(page("/docs/interactive-pages").root.querySelector("article.prose > p").text);
    assert.ok(first.includes("Create a Quick Card makes a one-screen quick reference card"), first);
    assert.ok(first.includes("Create an Interactive Guide a step-by-step guide built from the manual"), first);
    assert.ok(answer("/docs/interactive-pages", "How do I make a quick reference card from a manual?").a.startsWith("Import the manual into a project"));
  });

  test("Research papers: the heading over the four paper explainers, written for a reader", () => {
    const body = page("/docs/research-papers").root.querySelector("article.prose");
    const kids = body.childNodes.filter((n) => n.nodeType === 1);
    const at = kids.findIndex((n) => n.tagName === "H2" && clean(n.text) === "Explainers of a paper, each cited to its pages");
    assert.ok(at >= 0, "no such heading");
    const list = kids.slice(at + 1).find((n) => n.tagName === "UL");
    assert.deepEqual(list.querySelectorAll("a").map((a) => a.getAttribute("href")), ["/showcase/purcell-swimmer", "/showcase/oscillator-attention", "/showcase/bee-code", "/showcase/heat-walks"]);
  });

  test("Patents: what the claims are, from the Patent kind's own rule, with the two patent explainers", () => {
    const f = answer("/docs/patents", "What are the claims in a patent, and how does Manualyst explain them?");
    assert.ok(f.a.startsWith("The claims are the numbered sentences that define what a patent covers; the description and the drawings explain it."));
    const links = f.el.flatMap((n) => n.querySelectorAll("a").map((a) => a.getAttribute("href")));
    assert.deepEqual(links, ["/showcase/patent-self-update", "/showcase/patent-widget-profiles"]);
  });

  test("Legal: reviewing court documents privately, true to what goes to Claude", () => {
    const a = answer("/docs/legal", "Can I use AI to review court documents privately on a Mac?").a;
    assert.ok(a.startsWith("Partly, and it is worth knowing which part."), a);
    assert.ok(a.includes("The documents, their search index and your chats stay in your library on your Mac"), a);
    assert.ok(a.includes("With every question, the question, the project's context and the pages the assistant reads go to Claude"), a);
    assert.ok(a.includes("names and numbers in them are not masked"), a);
  });
});

describe("the showcase's titles lead with their topic", () => {
  const dir = join(ROOT, "src", "content", "papers");
  const papers = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
  test("each explainer page's title is its topic, then what it is; the heading stays the paper's own title", () => {
    assert.equal(papers.length, 6);
    for (const p of papers) {
      assert.ok(p.topic && p.topic !== p.shortTitle, p.slug);
      const what = p.kind === "patent" ? "patent" : "paper";
      assert.equal(titleOf(`/showcase/${p.slug}`), `${p.topic}: a ${what} explainer | Manualyst`, p.slug);
      assert.equal(clean(page(`/showcase/${p.slug}`).root.querySelector("main h1").text), p.title, p.slug);
    }
  });
});

describe("the post comparing NotebookLM alternatives", () => {
  const P = "/blog/notebooklm-alternatives-mac";
  const SLUG = "notebooklm-alternatives-mac";
  test("is published, with its own title (the plural), a short title for search, and its Open Graph image", () => {
    const front = /^---\n([\s\S]*?)\n---/.exec(readFileSync(join(ROOT, "src", "content", "blog", `${SLUG}.md`), "utf8"))[1];
    assert.match(front, /^draft: false$/m);
    // Rebuilt on 2026-12-14 (Semrush checklist P1-3): Google's new name in the heading, as people now search for it.
    assert.equal(clean(page(P).root.querySelector("main h1").text), "Gemini Notebook (formerly NotebookLM) alternatives: nine tools compared");
    assert.equal(titleOf(P), "Gemini Notebook / NotebookLM alternatives | Manualyst");
    assert.notEqual(titleOf(P), titleOf("/compare/notebooklm"));
    assert.ok(readFileSync(join(ROOT, "public", "og", `${SLUG}.png`)).length > 10000);
    assert.ok(sitemap().includes(`<loc>https://manualyst.com${P}</loc>`));
  });

  test("sets ten tools side by side, with criteria as rows, a free-tier table and a trial scorecard, says where the others are better and what it does not do, and claims no best", () => {
    const body = page(P).root.querySelector(".post-body");
    const tables = body.querySelectorAll("table");
    assert.ok(tables.length >= 4, `${tables.length} tables`);
    // The side-by-side tables put the tools in the columns and the criteria in the rows.
    const heads = tables.slice(0, 2).flatMap((t) => t.querySelectorAll("thead th").map((th) => clean(th.text)));
    for (const tool of ["Gemini Notebook", "Manualyst", "Elephas", "AnythingLLM", "Open Notebook", "Claude Projects", "ChatGPT Projects", "Perplexity Projects", "Elicit", "SciSpace"]) assert.ok(heads.includes(tool), tool);
    const h3 = body.querySelectorAll("h3").map((h) => clean(h.text));
    for (const tool of ["Manualyst", "Elephas", "AnythingLLM", "Open Notebook", "Claude Projects", "ChatGPT Projects", "Perplexity Projects", "Elicit", "SciSpace"]) assert.ok(h3.some((h) => new RegExp(`^${tool}: an? `).test(h)), tool);
    assert.ok(body.querySelectorAll("h2").some((h) => clean(h.text) === "Is Gemini Notebook (formerly NotebookLM) still the right choice?"));
    const h2 = body.querySelectorAll("h2").map((h) => clean(h.text));
    assert.ok(h2.includes("Where the others are better"));
    assert.ok(h2.includes("What this comparison does not do"));
    assert.ok(h2.includes("Which ones can answer with a model on your own computer?"));
    assert.doesNotMatch(textOf(P), /\bbest\b/i);
    assert.deepEqual(questions(P).map((f) => f.q), ["Is NotebookLM now called Gemini Notebook?", "What are Gemini Notebook alternatives?", "Is there a free NotebookLM alternative for a Mac?", "Which NotebookLM alternative keeps my documents on my Mac?", "Which one cites the page number of a PDF?"]);
  });

  test("every page it links outside the site, and every tool's claim, is in its facts ledger with the day it was read", () => {
    const ledger = readFileSync(join(ROOT, "content", "sources", `${SLUG}.md`), "utf8");
    assert.match(ledger, /^# Facts ledger: notebooklm-alternatives-mac\n\nApp commit: 528bfb3/);
    const external = page(P).root.querySelectorAll(".post-body a").map((a) => a.getAttribute("href")).filter((h) => /^https?:/.test(h));
    assert.ok(external.length >= 4);
    for (const href of external) assert.ok(ledger.includes(href), `${href} is not in the ledger`);
    for (const quote of ['"Sign up at no charge"', "the page, slide, or sheet it came from", "20+ providers", "no data leaving your device", "five projects","142 of 144"]) {
      const q = quote.replace(/^"|"$/g, "").toLowerCase();
      assert.ok(textOf(P).toLowerCase().includes(q), `the post does not say ${quote}`);
      assert.ok(ledger.toLowerCase().includes(q), `the ledger has no line for ${quote}`);
    }
    assert.doesNotMatch(ledger, /\| unverified \|/);
  });
});

describe("the final review's fixes (13 December 2026)", () => {
  const P = "/blog/notebooklm-alternatives-mac";
  const ledger = () => readFileSync(join(ROOT, "content", "sources", "notebooklm-alternatives-mac.md"), "utf8");
  const row = (name) => page(P).root.querySelectorAll(".post-body table tbody tr").map((r) => r.querySelectorAll("td").map((d) => clean(d.text))).find((c) => c[0] === name);

  test("Elephas's price is both of its Personal prices, as its pricing page and the ledger give them, with its Mac requirement", () => {
    const elephas = row("Elephas");
    assert.ok(elephas[1].startsWith("Desktop app for macOS 14 or later on Apple silicon, and Windows"), elephas[1]);
    assert.ok(elephas[2].startsWith("$19 a month, or $15 a month billed yearly;"), elephas[2]);
    assert.ok(textOf(P).includes("Elephas costs $19 a month, or $15 a month billed yearly, after a 7-day trial"));
    assert.doesNotMatch(textOf(P), /(?:from|starts at) \$19/i);
    assert.ok(ledger().includes('Personal "$19 / month", or "$15 / month" "billed $180 yearly"'));
    assert.ok(ledger().includes('Elephas on a Mac: "macOS 14 or later on Apple Silicon.'));
  });

  test("\"number only\" is explained with a unit the check does not read from a header, and says a % header counts as found", () => {
    const a = answer("/docs/check-sources", 'What does "number only" mean in the report?').a;
    assert.ok(a.includes('puts the unit in the column header, "Torque (lb-ft)", and the answer says "150 lb-ft"'), a);
    assert.ok(a.includes("A percentage is the exception: in a table whose column or row is headed with %, a plain cell counts as found."), a);
    assert.doesNotMatch(a, /unit, such as "%", in the column header/);
  });

  test("what goes to Claude names the profile or the project's context in the post's FAQ and on Recordings", () => {
    const keep = "Which NotebookLM alternative keeps my documents on my Mac?";
    const a = answer(P, keep).a;
    assert.ok(a.includes("with every question Manualyst sends the question, the project's profile and the pages it reads to Claude"), a);
    assert.equal(ldFaq(page(P)).find((f) => f.q === keep).a, a);
    const R = "/docs/recordings";
    assert.ok(textOf(R).includes("When you ask a question, your question, the project's context and the parts of the transcript the assistant reads go to Claude"));
    assert.ok(answer(R, "Is my audio sent anywhere to be transcribed?").a.includes("With every question, the question, the project's context and the parts of the transcript the assistant reads go to Claude"));
  });

  test("no heading says Manualyst cannot use a local model: from 0.1.18 one in LM Studio or Ollama can answer", () => {
    assert.ok(page(P).root.querySelectorAll(".post-body h2").every((h) => !/Manualyst cannot/.test(h.text)));
    assert.ok(textOf("/docs/claude-plan").includes("From 0.1.18 you can pick a model in LM Studio or Ollama in the model list"));
  });
});

describe("the site audit's items", () => {
  test("no indexable page's title runs past 70 characters, and a post's short title leaves its heading whole", () => {
    for (const p of all.filter(isIndexable)) assert.ok(titleOf(p.path).length <= 70, `${p.path}: ${titleOf(p.path).length} characters: ${titleOf(p.path)}`);
    const r9 = page("/blog/release-0-1-9");
    assert.equal(titleOf("/blog/release-0-1-9"), "0.1.9: photos and screenshots become documents | Manualyst");
    assert.equal(clean(r9.root.querySelector("main h1").text), "0.1.9: photos and screenshots become documents, read by OCR, stored without place or time");
    assert.equal(graphOf(r9).find((n) => n["@type"] === "BlogPosting").headline, "0.1.9: photos and screenshots become documents, read by OCR, stored without place or time");
  });

  // Checklist P2-1 (14 December 2026): every tag page, not only the thin ones, is noindex and out of the sitemap; the
  // seven that were indexable (apple-silicon, artifacts, citations, claude-code, docling, recordings, releases) too.
  test("every tag page is noindex and out of the sitemap, and still linked from its posts", () => {
    const tags = all.filter((p) => /^\/blog\/tags\/[^/]+$/.test(p.path));
    assert.ok(tags.length >= 16, `${tags.length} tag pages`);
    for (const p of tags) {
      assert.ok(isNoindex(p), `${p.path} is not noindex`);
      assert.ok(!sitemap().includes(`<loc>https://manualyst.com${p.path}</loc>`), `${p.path} is in the sitemap`);
      assert.ok(all.some((q) => /^\/blog\/[^/]+$/.test(q.path) && q.root.querySelector(`a[href="${p.path}"]`)), `${p.path} is linked from no post`);
      // noindex alone: its links are still followed, so the posts it lists are reached through it.
      assert.equal(p.root.querySelector('meta[name="robots"]').getAttribute("content"), "noindex");
    }
    for (const path of ["/blog/tags/apple-silicon", "/blog/tags/artifacts", "/blog/tags/citations", "/blog/tags/claude-code", "/blog/tags/docling", "/blog/tags/recordings", "/blog/tags/releases"]) {
      assert.ok(tags.some((p) => p.path === path), `${path} is not built`);
    }
    assert.equal(tagNoindex(1), true);
    assert.equal(tagNoindex(40), true);
    // The blog index itself stays indexable and in the sitemap.
    assert.ok(isIndexable(page("/blog")));
    assert.ok(sitemap().includes("<loc>https://manualyst.com/blog</loc>"));
  });

  test("no link on an indexable page has its own address, or nothing, for its text", () => {
    for (const p of all.filter(isIndexable)) {
      for (const a of p.root.querySelectorAll("main a[href]")) {
        const text = clean(a.text) || clean(a.getAttribute("aria-label") ?? "");
        assert.ok(text, `${p.path}: a link to ${a.getAttribute("href")} has no text`);
        assert.doesNotMatch(text, /^https?:\/\//, `${p.path}: a link whose text is its address: ${text}`);
      }
    }
    // The install page's four were the app's doc's bare addresses: its sources now link their titles.
    const install = page("/docs/install-mac").root.querySelector("article.prose");
    assert.equal(clean(install.querySelector('a[href="https://support.apple.com/en-us/102445"]').text), "Safely open apps on your Mac");
    assert.ok(install.querySelector('a[href="/download/mac"]'));
    assert.ok(install.querySelector('a[href="/guides/lm-studio-ollama-rag"]'));
    assert.equal(install.querySelector('a[href^="https://manualyst.com"]'), null, "a link to this site is written with its whole address");
  });

  test("scripts/sync-docs.mjs names a source's link by its title, and stops on an address it cannot name", () => {
    const dir = mkdtempSync(join(tmpdir(), "manualyst-site-sync-names-"));
    try {
      mkdirSync(join(dir, "app", "docs"), { recursive: true });
      mkdirSync(join(dir, "site", "src", "pages", "docs"), { recursive: true });
      const doc = (tail) => `<!-- x -->\n\n# Installing Manualyst on a Mac\n\n1. Download the \`.dmg\` (a **Chip** is Apple silicon, a\n   **Processor** is Intel.)\n2. Open it.\n\nGet it from https://manualyst.com/download/mac now, or [get it here](https://manualyst.com/download/mac). [The\nsteps](https://manualyst.com/guides/lm-studio-ollama-rag#steps), [home](https://manualyst.com), [not ours](https://manualyst.company/a).\n\n## Sources\n\n- Apple, "A page" (May 1, 2026):\n  https://example.com/a (what it says).\n${tail}`;
      const run = (text) => {
        writeFileSync(join(dir, "app", "docs", "install-macos.md"), text);
        return runNode(join(dir, "site"), [join(ROOT, "scripts", "sync-docs.mjs")], { ...process.env, MANUALYST_REV: "", MANUALYST_REPO: join(dir, "app") });
      };
      const ok = run(doc(""));
      assert.equal(ok.status, 0, ok.out);
      const out = readFileSync(join(dir, "site", "src", "pages", "docs", "install-mac.md"), "utf8");
      assert.ok(out.includes('- Apple, "[A page](https://example.com/a)" (May 1, 2026):\n  (what it says).'), out);
      assert.ok(out.includes("Get it from [the download page](/download/mac) now, or [get it here](/download/mac)."), out);
      assert.ok(out.includes("[The\nsteps](/guides/lm-studio-ollama-rag#steps), [home](/), [not ours](https://manualyst.company/a)."), out);
      const bad = run(doc("\nSee also https://example.com/b for more.\n"));
      assert.notEqual(bad.status, 0);
      assert.match(bad.out, /https:\/\/example\.com\/b would be a link with its address for text/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("the full-screen explainers stay noindex and out of the sitemap on purpose, and each showcase page is indexable with its CreativeWork", () => {
    const fulls = all.filter((p) => /^\/showcase\/[a-z-]+\/full$/.test(p.path));
    assert.equal(fulls.length, 6);
    for (const f of fulls) {
      assert.ok(isNoindex(f), f.path);
      assert.ok(!sitemap().includes(`https://manualyst.com${f.path}<`), f.path);
      const main = page(f.path.replace(/\/full$/, ""));
      assert.ok(isIndexable(main), main.path);
      assert.ok(sitemap().includes(`<loc>https://manualyst.com${main.path}</loc>`), main.path);
      assert.ok(graphOf(main).some((n) => n["@type"] === "CreativeWork" && n["@id"] === `https://manualyst.com${main.path}#explainer`), main.path);
    }
    // robots.txt blocks neither, so a crawler can read the full pages' noindex.
    const robots = readFileSync(join(DIST, "robots.txt"), "utf8");
    assert.doesNotMatch(robots, /Disallow: \/showcase/);
  });
});
