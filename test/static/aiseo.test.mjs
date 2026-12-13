// aiseo.test.mjs: the AI search audit's on-site fixes (12 December 2026), on the production build. The home page's
// title and first sentence name the category; four new docs pages (Your Claude plan, Interactive pages, Research papers,
// Patents) are linked from the docs, the footer, llms.txt and llms-full.txt; the showcase says what it is and each
// explainer has a CreativeWork and a visible "Made on" from its build record; the download page says its facts without
// script and has a SoftwareApplication; the comparison names the Mac and the Claude plan and has a dateModified;
// llms.txt is linked from the footer and lists the explainers; the command line page's sharing note is current; the
// README keeps no deployment identifiers; and the IndexNow key file is served, with a script that is never run by the
// build.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";
import { changedUrls, indexNowKey, payload } from "../../scripts/indexnow.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const ld = (path) => JSON.parse(page(path).root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const llms = () => readFileSync(join(DIST, "llms.txt"), "utf8");
const full = () => readFileSync(join(DIST, "llms-full.txt"), "utf8");
const src = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const config = src("src", "config.ts");
const APP_VERSION = /APP_VERSION = "([\d.]+)"/.exec(config)[1];
const APP_RELEASED = /APP_RELEASED = "([\d-]+)"/.exec(config)[1];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const long = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const NEW_DOCS = ["/docs/claude-plan", "/docs/interactive-pages", "/docs/research-papers", "/docs/patents"];
const papers = readdirSync(join(ROOT, "src", "content", "papers")).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(src("src", "content", "papers", f)));

describe("the home page names the category", () => {
  test("its title says Mac app and documents, and its first sentence is the category sentence", () => {
    const home = page("/");
    const title = home.root.querySelector("title").text;
    assert.match(title, /free Mac app/);
    assert.match(title, /manuals and documents/);
    assert.equal(
      clean(home.root.querySelector(".hero .lede").text).split(". ")[0] + ".",
      "Manualyst is a free Mac app that answers questions about your manuals, papers, patents and other documents through your own Claude plan, and cites the page number printed in the document.",
    );
    assert.match(home.root.querySelector('meta[name="description"]').getAttribute("content"), /^Manualyst is a free Mac app that answers questions about your manuals, papers, patents/);
  });

  test("its section on interactive pages links the docs page for the three buttons", () => {
    assert.ok(page("/").root.querySelector('section[aria-labelledby="art-h"] a[href="/docs/interactive-pages"]'));
  });
});

describe("the new docs pages", () => {
  test("each is in the docs' navigation, the docs index, the footer, llms.txt and llms-full.txt", () => {
    for (const path of NEW_DOCS) {
      assert.ok(page(path).root.querySelector(`nav.docs-nav a[href="${path}"][aria-current="page"]`), `${path} in the docs' navigation`);
      assert.ok(page("/docs").root.querySelector(`article.prose a[href="${path}"]`), `${path} in the docs index`);
      assert.ok(page("/").root.querySelector(`footer a[href="${path}"]`), `${path} in the footer`);
      assert.ok(llms().includes(`https://manualyst.com${path})`), `${path} in llms.txt`);
      assert.ok(full().includes(`Source: https://manualyst.com${path}\n`), `${path} in llms-full.txt`);
    }
  });

  test("Your Claude plan says what the app does with an API key and a local model, as its code does", () => {
    const t = clean(page("/docs/claude-plan").root.querySelector("article.prose").text);
    for (const s of [
      "Claude's pricing page lists Claude Code in the Pro, Max and Ultra plans, and in Team and Enterprise seats. It lists no Claude Code in the free plan, so a free Claude account cannot run Manualyst.",
      "The Mac app does not read your shell, so an exported key does not reach it.",
      "An API key with Manualyst has not been run live",
      "Manualyst has no local-model setting for its answers.",
      "A run with web lookup cannot reach a model on your Mac or your network",
      "no local model has been tried with Manualyst",
      "No built-in tools:",
      "Read-only document tools",
    ]) assert.ok(t.includes(s), `/docs/claude-plan does not say: ${s}`);
  });

  test("Interactive pages has the measured runs, and marks the new look as not released", () => {
    const t = clean(page("/docs/interactive-pages").root.querySelector("article.prose").text);
    for (const s of ["997 s", "$5.61", "1,000 s", "$6.33", "Create a Quick Card", "Create an Interactive Guide", "Create an Animated Explainer", `after ${APP_VERSION}, and not in a release yet`, "Check sources", "Share link", "Print"]) assert.ok(t.includes(s), `/docs/interactive-pages does not say: ${s}`);
    assert.ok(page("/docs/interactive-pages").root.querySelector('a[href="/showcase/purcell-swimmer"]'));
  });

  test("Research papers and Patents link their showcase explainers", () => {
    for (const p of papers) {
      const path = p.kind === "patent" ? "/docs/patents" : "/docs/research-papers";
      assert.ok(page(path).root.querySelector(`article.prose a[href="/showcase/${p.slug}"]`), `${path} links ${p.slug}`);
    }
    assert.match(clean(page("/docs/patents").root.querySelector("article.prose").text), /it gives no opinion on infringement, validity or patentability/);
  });
});

describe("the showcase", () => {
  test("its title and heading say paper and patent explainers", () => {
    const s = page("/showcase");
    assert.equal(s.root.querySelector("title").text, "Paper and patent explainers made with Manualyst | Manualyst");
    assert.equal(clean(s.root.querySelector("main h1").text), "Paper and patent explainers made with Manualyst");
    assert.ok(s.root.querySelector('main a[href="/docs/interactive-pages"]'));
  });

  test("each explainer has a CreativeWork with about, creator and dateCreated from its build record, and shows Made on", () => {
    assert.equal(papers.length, 6);
    for (const p of papers) {
      const path = `/showcase/${p.slug}`;
      const work = ld(path).find((n) => n["@type"] === "CreativeWork" && n["@id"]?.endsWith("#explainer"));
      assert.ok(work, `${path}: no CreativeWork`);
      assert.equal(work.dateCreated, p.explainer.built, path);
      assert.deepEqual(work.creator, { "@id": "https://manualyst.com/#organization" }, path);
      assert.equal(work.about.name, p.title, path);
      if (p.kind === "patent") assert.equal(work.about.identifier, p.patent.number, path);
      else {
        assert.equal(work.about["@type"], "ScholarlyArticle", path);
        assert.equal(work.about.identifier, `arXiv:${p.arxiv}${p.version}`, path);
      }
      const made = page(path).root.querySelector("[data-made-on] time");
      assert.ok(made, `${path}: no Made on`);
      assert.equal(made.getAttribute("datetime"), p.explainer.built, path);
      assert.equal(clean(made.text), long(p.explainer.built), path);
    }
  });
});

describe("the download page says its facts without script", () => {
  test("the version, the date, free and the platform are in its HTML, beside the requirements sentence", () => {
    const d = page("/download/mac");
    const facts = d.root.querySelector("section[data-downloads] [data-dl-facts]");
    assert.ok(facts, "no facts line");
    assert.equal(clean(facts.text), `Manualyst ${APP_VERSION} for Mac, released ${long(APP_RELEASED)}: free, for macOS 13 or later on Apple silicon and Intel, signed with an Apple Developer ID and notarized by Apple.`);
    assert.equal(facts.querySelector("time").getAttribute("datetime"), APP_RELEASED);
    assert.ok(!facts.closest("noscript") && !facts.getAttribute("hidden"));
  });

  test("it has a SoftwareApplication with the version and price 0, and a description with the version", () => {
    const app = ld("/download/mac").find((n) => n["@type"] === "SoftwareApplication");
    assert.ok(app);
    assert.equal(app.softwareVersion, APP_VERSION);
    assert.equal(app.offers.price, "0");
    assert.match(page("/download/mac").root.querySelector('meta[name="description"]').getAttribute("content"), new RegExp(`Manualyst ${APP_VERSION.replaceAll(".", "\\.")} for Mac, free`));
  });
});

describe("the comparison", () => {
  const CHECKED_ISO = /CHECKED_ISO = "([\d-]+)"/.exec(src("src", "lib", "compare.ts"))[1];

  test("its description and its first answer say Mac app, on your Mac and your own Claude plan", () => {
    const c = page("/compare/notebooklm");
    const desc = c.root.querySelector('meta[name="description"]').getAttribute("content");
    for (const w of ["Mac app", "on your Mac", "your own Claude plan"]) assert.ok(desc.includes(w), `description: ${w}`);
    const first = clean(c.root.querySelector("dl.faq dd").text);
    for (const w of ["Mac app", "on your Mac", "your own Claude plan"]) assert.ok(first.includes(w), `first answer: ${w}`);
  });

  test("its WebPage has the day its sources were read as dateModified, the day the page shows", () => {
    const web = ld("/compare/notebooklm").find((n) => n["@type"] === "WebPage");
    assert.ok(web);
    assert.equal(web.dateModified, CHECKED_ISO);
    assert.ok(clean(page("/compare/notebooklm").root.querySelector("main").text).includes(`Checked against Google's own pages on ${long(CHECKED_ISO)}`));
  });

  test("it stays out of the top nav", () => {
    assert.equal(page("/").root.querySelector('nav#site-nav a[href="/compare/notebooklm"]'), null);
  });
});

describe("llms.txt and llms-full.txt", () => {
  test("llms.txt is linked from the footer of every page with the site's layout", () => {
    const withNav = all.filter((p) => p.root.querySelector("nav#site-nav"));
    assert.ok(withNav.length > 20);
    for (const p of withNav) assert.ok(p.root.querySelector('footer a[href="/llms.txt"]'), `${p.path}: no llms.txt link in the footer`);
  });

  test("llms.txt's showcase line says what the showcase is, and it lists every explainer, the kinds and the buttons", () => {
    const t = llms();
    assert.doesNotMatch(t, /clips and screens of the real app/);
    assert.match(t, /\[Showcase\]\(https:\/\/manualyst\.com\/showcase\): paper and patent explainers made with Manualyst/);
    for (const p of papers) assert.ok(t.includes(`(https://manualyst.com/showcase/${p.slug})`), p.slug);
    assert.match(t, /^- Kinds of project: .*research papers, patents, recordings and legal papers/m);
    assert.match(t, /^- Interactive pages: an empty chat has three buttons, Quick Card .*Interactive Guide .*Animated Explainer/m);
    assert.ok(t.includes("(https://manualyst.com/llms-full.txt)"));
  });

  test("llms-full.txt holds every docs page and the comparison, with the comparison's table and sources", () => {
    const t = full();
    const docs = readdirSync(join(ROOT, "src", "pages", "docs")).filter((f) => f.endsWith(".md")).map((f) => (f === "index.md" ? "/docs" : `/docs/${f.replace(/\.md$/, "")}`));
    for (const path of docs) assert.ok(t.includes(`Source: https://manualyst.com${path}\n`), path);
    assert.ok(t.includes("# Manualyst vs Gemini Notebook (NotebookLM)"));
    assert.match(t, /^\| Cost \| Manualyst is free, /m);
    assert.match(t, /^1\. \[NotebookLM is now Gemini Notebook\]\(https:\/\/blog\.google\//m);
    assert.doesNotMatch(t, /%APP_VERSION%|<a |<strong>|<sup>/);
    // A shell comment in a code block keeps its single "#".
    assert.doesNotMatch(t, /^## (?:npm|manualyst|the) /m);
  });
});

test("the command line page no longer says sharing needs the project's Publish setting", () => {
  const t = clean(page("/docs/cli").root.querySelector("article.prose").text);
  assert.doesNotMatch(t, /the project setting that sharing needs/);
  assert.ok(t.includes("From 0.1.13 sharing does not depend on the project's Publish setting."));
});

describe("the public README", () => {
  const readme = src("README.md");
  test("opens with what Manualyst is and a link to manualyst.com", () => {
    const top = readme.split("\n").slice(0, 8).join(" ");
    assert.match(top, /Manualyst is a free Mac app that answers questions about your manuals, papers, patents and other documents/);
    assert.match(top, /\[manualyst\.com\]\(https:\/\/manualyst\.com\)/);
  });

  test("names no deployment identifier: Vercel team or project ids, DNS record values, the tunnel host", () => {
    for (const re of [/ringzero/i, /\bprj_[A-Za-z0-9]/, /\bteam_[A-Za-z0-9]/, /vercel-dns-\d/, /\b216\.150\.\d/, /\b76\.76\.21\.21\b/, /\b192\.64\.119/, /namecheap/i, /app\.manualyst\.com/, /--scope (?!<team>)\S+/, /--project (?!<project>)\S+/]) {
      assert.doesNotMatch(readme, re, String(re));
    }
  });
});

describe("IndexNow", () => {
  test("one key file in public/, whose content is its own name, served at the site's root", () => {
    const key = indexNowKey();
    assert.match(key, /^[0-9a-f]{32}$/);
    assert.equal(readFileSync(join(ROOT, "public", `${key}.txt`), "utf8"), key);
    assert.equal(readFileSync(join(DIST, `${key}.txt`), "utf8"), key);
  });

  test("the script's payload names the site and the key's address; changed files map to their pages", () => {
    const key = indexNowKey();
    assert.deepEqual(payload(["https://manualyst.com/docs/cli"], key), { host: "manualyst.com", key, keyLocation: `https://manualyst.com/${key}.txt`, urlList: ["https://manualyst.com/docs/cli"] });
    assert.deepEqual(changedUrls(["src/pages/docs/cli.md", "src/content/blog/check-sources.md", "src/content/papers/bee-code.json", "src/pages/index.astro", "src/pages/llms.txt.ts", "src/pages/admin.astro", "README.md"]), [
      "https://manualyst.com/",
      "https://manualyst.com/blog/check-sources",
      "https://manualyst.com/docs/cli",
      "https://manualyst.com/llms.txt",
      "https://manualyst.com/showcase/bee-code",
    ]);
    assert.deepEqual(changedUrls(["src/layouts/Base.astro"], ["https://manualyst.com/", "https://manualyst.com/docs"]), ["https://manualyst.com/", "https://manualyst.com/docs"]);
    assert.throws(() => payload([], key), /no address/);
  });

  test("nothing runs it: not the build, the tests' scripts or CI", () => {
    const pkg = JSON.parse(src("package.json"));
    for (const s of Object.values(pkg.scripts)) assert.doesNotMatch(s, /indexnow/);
    for (const f of existsSync(join(ROOT, ".github", "workflows")) ? readdirSync(join(ROOT, ".github", "workflows")) : []) assert.doesNotMatch(src(".github", "workflows", f), /indexnow/i, f);
  });
});
