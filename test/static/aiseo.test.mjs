// aiseo.test.mjs: the AI search audit's on-site fixes (12 December 2026), on the production build. The home page's
// title and first sentence name the category; four new docs pages (Your Claude plan, Interactive pages, Research papers,
// Patents) are linked from the docs, the footer, llms.txt and llms-full.txt; the showcase says what it is and each
// explainer has a CreativeWork and a visible "Made on" from its build record; the download page says its facts without
// script and has a SoftwareApplication; the comparison names the Mac and the Claude plan and has a dateModified;
// llms.txt is linked from the footer and lists the explainers; the command line page's sharing note is current; the
// README and every other tracked file keep no deployment identifiers, and the owner's blog skill stays untracked; and
// the IndexNow key file is served, with a script that is never run by the build.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";
import { changedUrls, indexNowKey, payload } from "../../scripts/indexnow.mjs";
import { PRIVATE_TOKENS, findPrivate } from "../../scripts/private-tokens.mjs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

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
  // From 25 December 2026 the site speaks first to people who do research with their own sources, so the title names
  // that category; the platform and the Claude plan stay beside the download button.
  test("its title says AI research assistant, its first sentence is the definition, and the download has its requirements beside it", () => {
    const home = page("/");
    const title = home.root.querySelector("title").text;
    assert.equal(title, "AI research assistant that cites the exact page | Manualyst");
    assert.ok(title.length <= 60, `${title.length} characters`);
    assert.equal(
      clean(home.root.querySelector(".hero .lede").text).split(". ")[0] + ".",
      "Manualyst is a research app that answers questions from the papers, reports, recordings and other sources you import, cites the page number printed in the document, and can look up an answer's numbers and quotes on the pages they cite.",
    );
    assert.match(home.root.querySelector('meta[name="description"]').getAttribute("content"), /^Ask questions across your papers, reports, recordings and other sources\. Manualyst cites the printed page/);
    assert.equal(clean(home.root.querySelector("h1").text), "Ask your documents. Check every citation.");
    assert.match(clean(home.root.querySelector(".hero .cta-note").text), /for macOS 13 or later, Apple silicon or Intel\. .*Claude Pro, Max or Ultra plan or an Anthropic API key/);
  });

  test("every page of the layout links home with the words \"research your own documents\"", () => {
    const linked = all.filter((p) => p.root.querySelector(".site-footer")).map((p) => p.root.querySelectorAll('.site-footer a[href="/"]').map((a) => clean(a.text)));
    assert.ok(linked.length > 50, `${linked.length} pages`);
    for (const texts of linked) assert.deepEqual(texts, ["research your own documents"]);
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
      "Claude's pricing page lists Claude Code in the Pro, Max and Ultra plans, and in Team and Enterprise seats. It lists no Claude Code in the free plan, so a free Claude account cannot run Manualyst's answers through Claude.",
      "A key you export in your shell is no longer passed on to Claude Code.",
      "Manualyst keeps only the variable's name.",
      "A project's own choice always wins.",
      "If your default cannot answer, Manualyst says so and asks nobody else.",
      "It is off after the update to 0.1.19 if you finished Setup in 0.1.18 with a local model and without a signed-in Claude Code.",
      "An API key with Manualyst has not been run live",
      'From 0.1.18 you can pick a model in LM Studio or Ollama in the model list, beside Claude Code\'s models. It searches your documents with read-only tools, reads pages and cites them, and a page it cites but did not read is marked "not read".',
      "What runs after an import, such as the suggested questions and the figure descriptions, stays with Claude Code.",
      "LM Studio can pass them to a computer you linked with LM Link, and Ollama goes online by itself for its updates.",
      "We have not tried a model this way.",
      "No built-in tools:",
      "Read-only document tools",
      "Manualyst's own service sees downloads and update checks. A download from this website goes with no account, and from 0.1.16 so does an update; a copy at 0.1.11 to 0.1.15 asks for its updates as your Manualyst account.",
    ]) assert.ok(t.includes(s), `/docs/claude-plan does not say: ${s}`);
  });

  test("Interactive pages has the measured runs, and marks the new look as not released", () => {
    const t = clean(page("/docs/interactive-pages").root.querySelector("article.prose").text);
    for (const s of ["997 s", "$5.61", "1,000 s", "$6.33", "Create a Quick Card", "Create an Interactive Guide", "Create an Animated Explainer", "From 0.1.14 the pages have a new default look", "Check sources", "Share link", "Print"]) assert.ok(t.includes(s), `/docs/interactive-pages does not say: ${s}`);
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
  // Content plan row 20 (Semrush, 14 December 2026): "animated explainer" is the phrase people search; the page says
  // what one is, in the words of /docs/interactive-pages, which also lifts its text-to-HTML ratio (checklist P2-2).
  test("its title and heading say animated explainers made from real documents, and it says what one is", () => {
    const s = page("/showcase");
    assert.equal(s.root.querySelector("title").text, "Animated explainers made from real documents | Manualyst");
    assert.equal(clean(s.root.querySelector("main h1").text), "Interactive and animated explainers made from real documents");
    assert.match(clean(s.root.querySelector("main .head").text), /An animated explainer here is a story in scenes that Manualyst writes from the documents you imported/);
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

  // Semrush checklist P1-6 (14 December 2026): no SoftwareApplication, since Google's software rich result needs a
  // rating or a review the app does not have and the site never makes up; the version and price stay in the text.
  test("it has no SoftwareApplication, and its description names the version and says free", () => {
    for (const path of ["/", "/download/mac"]) assert.equal(ld(path).find((n) => n["@type"] === "SoftwareApplication"), undefined, path);
    assert.ok(all.every((p) => !p.html.includes('"SoftwareApplication"')), "a page still carries a SoftwareApplication");
    assert.match(page("/download/mac").root.querySelector('meta[name="description"]').getAttribute("content"), new RegExp(`Manualyst ${APP_VERSION.replaceAll(".", "\\.")} for Mac, free`));
  });
});

describe("the comparison", () => {
  const CHECKED_ISO = /CHECKED_ISO = "([\d-]+)"/.exec(src("src", "lib", "compare.ts"))[1];
  const MODIFIED_ISO = /MODIFIED_ISO = "([\d-]+)"/.exec(src("src", "lib", "compare.ts"))[1];

  test("its description and its first answer say Mac app, on your Mac and your own Claude plan", () => {
    const c = page("/compare/notebooklm");
    const desc = c.root.querySelector('meta[name="description"]').getAttribute("content");
    for (const w of ["Mac app", "on your Mac", "your own Claude plan"]) assert.ok(desc.includes(w), `description: ${w}`);
    const first = clean(c.root.querySelector("dl.faq dd").text);
    for (const w of ["Mac app", "on your Mac", "your own Claude plan"]) assert.ok(first.includes(w), `first answer: ${w}`);
  });

  test("its WebPage has the day its content last changed as dateModified, and the page shows the day its sources were read", () => {
    const web = ld("/compare/notebooklm").find((n) => n["@type"] === "WebPage");
    assert.ok(web);
    // Google's pages were read again on 2026-12-14 (every quote still matched), the day the title, two questions,
    // the byline and the author note changed (Semrush checklist P1-1 and P2-3). With 0.1.16 Manualyst's side changed
    // and Google's pages were not read again: so one day moved and the other did not.
    assert.ok(MODIFIED_ISO >= "2026-12-16", MODIFIED_ISO);
    assert.equal(CHECKED_ISO, "2026-12-14");
    assert.equal(web.dateModified, MODIFIED_ISO);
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
    assert.ok(t.includes("# Manualyst vs Gemini Notebook: a NotebookLM alternative\n"));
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
    assert.match(top, /Manualyst is a research app that answers questions from the papers, reports, recordings and other sources you import/);
    assert.match(top, /\[manualyst\.com\]\(https:\/\/manualyst\.com\)/);
  });

  test("names no deployment identifier: Vercel team or project ids, DNS record values, the tunnel host", () => {
    assert.deepEqual(identifiers(readme), []);
    for (const re of [/\b76\.76\.21\.21\b/, /--scope (?!<team>)\S+/, /--project (?!<project>)\S+/]) assert.doesNotMatch(readme, re, String(re));
  });
});

// Every tracked file of this public repository, not only the README: no deployment identifier (Vercel team or
// project names and ids, preview or deployment addresses, DNS values, a Supabase project's ref, tunnel hosts),
// no address but the public ones and the tests' invented ones, no personal path. The private values themselves
// are compared by hash (scripts/private-tokens.mjs), so this file does not name them. An untracked file (the
// owner's local blog skill) is not read; a tracked one is, wherever it is.
const IDENTIFIERS = [
  [/\bprj_[A-Za-z0-9]{6,}/, "a Vercel project id"],
  [/\bteam_[A-Za-z0-9]{6,}/, "a Vercel team id"],
  [/\b[a-z0-9-]+\.vercel\.app\b/i, "a Vercel preview or deployment address", (m) => m === "example-abc123.vercel.app"],
  [/vercel-dns(?:-\d+)?\.com/i, "a Vercel DNS value"],
  [/\b[a-z]{20}\.supabase\.co\b/, "a Supabase project's address"],
  [/supabase\.com\/dashboard\/project\/[a-z]/, "a Supabase project's dashboard"],
  [/--scope (?!<)[\w-]+/, "a Vercel team in a command"],
  [/\bvercel [a-z][^\n"'`]*--project (?!<)[\w-]+/, "a Vercel project in a command"],
  [/[a-z0-9-]+\.trycloudflare\.com/i, "a tunnel link"],
  [/\bcfargotunnel\.com/i, "a tunnel's DNS value"],
  [/\/Users\/[A-Za-z]|\/home\/[a-z][\w-]*\/|\/private\/(?:tmp|var)\/[\w-]/, "a personal path"],
  // Public on purpose: the support mailbox the site prints and the sender of its emails. Invented ones: the
  // reserved example and test domains, the throwaway-mail fixtures, a common provider for "not throwaway"
  // (workers/api/test/node/files.test.mjs) and a look-alike of the support address (test/static/support.test.mjs).
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/, "an email address", (m) =>
    ["support@manualyst.com", "no-reply@mail.manualyst.com", "a@gmail.com", "support@manualyst.org"].includes(m) ||
    /@(?:[\w-]+\.)*(?:example\.(?:com|org|net)|example|invalid|test|mailinator\.com|yopmail\.com)$/i.test(m)],
];

/**
 * Every identifier in `text`, as "what: excerpt" (the private tokens without an excerpt). `file` is the path:
 * package-lock.json, which npm writes, may name the packages' authors' addresses.
 */
function identifiers(text, file = "") {
  const out = [];
  for (const [re, what, allowed] of IDENTIFIERS) {
    if (file === "package-lock.json" && what === "an email address") continue;
    for (const m of text.matchAll(new RegExp(re.source, re.flags + "g"))) {
      if (allowed?.(m[0])) continue;
      out.push(`${what}: ${m[0].slice(0, 80)}`);
      break;
    }
  }
  for (const hit of findPrivate(text)) out.push(`${hit.what} (at character ${hit.index})`);
  // A value spelled as a regular expression (/\bname\b/, /host\.example\.com/) counts too.
  if (!out.some((x) => x.includes(" (at character "))) {
    const hit = findPrivate(text.replace(/\\[bBsSwWdD]/g, " ").replace(/\\(?=[^\s])/g, ""))[0];
    if (hit) out.push(`${hit.what} (in a regular expression)`);
  }
  return out;
}

const tracked = () => execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 }).split("\0").filter(Boolean);

describe("no deployment identifier in any tracked file", () => {
  test("every tracked text file is clean", () => {
    const problems = [];
    let read = 0;
    for (const f of tracked()) {
      const p = join(ROOT, f);
      if (!existsSync(p)) continue;
      const bytes = readFileSync(p);
      if (bytes.subarray(0, 8000).includes(0)) continue; // a binary file
      read++;
      for (const x of identifiers(bytes.toString("utf8"), f)) problems.push(`${f}: ${x}`);
    }
    assert.ok(read > 200, `only ${read} tracked text files were read`);
    assert.deepEqual(problems, []);
  });

  test("the owner's blog skill is not tracked, and is ignored, so it stays a local file", () => {
    assert.deepEqual(tracked().filter((f) => f.startsWith(".claude/skills/manualyst-blog/")), []);
    assert.match(src(".gitignore"), /^\.claude\/skills\/manualyst-blog\/$/m);
  });

  test("negatives: each kind is found, and the private values by their hashes", () => {
    // Written backwards, so this file does not hold what the scan above refuses.
    const planted = [
      "654321fEdCbA_jrp", "654321fEdCbA_maet", "ppa.lecrev.maet-3z2y1x-etis-emos//:sptth", "moc.610-snd-lecrev.cba",
      "oc.esabapus.tsrqponmlkjihgfedcba//:sptth", "maetemos epocs-- yolped lecrev", "tcejorpemos tcejorp-- knil lecrev",
      "moc.eralfduolcyrt.c-b-a//:sptth", "moc.lennutografc.x", "x/enoemos/sresU/", "x/pmt/etavirp/", "x/enoemos/emoh/",
      "moc.liamg@enoemos",
    ].map((s) => [...s].reverse().join(""));
    for (const s of planted) assert.notDeepEqual(identifiers(s), [], s);
    // npm's lock file may name a package author's address, and nothing else.
    assert.deepEqual(identifiers(planted.at(-1), "package-lock.json"), []);
    assert.notDeepEqual(identifiers(planted[0], "package-lock.json"), []);
    // Not found: placeholders, the invented ones, the public addresses.
    for (const s of ["--scope <team>", "vercel link --project <project>", "https://<project>.supabase.co", "https://project.supabase.test",
      "https://example-abc123.vercel.app/", "support@manualyst.com", "person@example.com", "a `/Users/` path", "manualyst manual graph --project kitchen"]) {
      assert.deepEqual(identifiers(s), [], s);
    }
    // The hashed list finds a listed value whole, inside a longer host and in any case, and in a regular
    // expression's spelling; the hashes below are of invented values, put in the list for this check only.
    const fake = (v) => [createHash("sha256").update(v).digest("hex"), v.length, "a planted value", false];
    PRIVATE_TOKENS.push(fake("zzqtest"), fake("zzq.qzz.org"));
    try {
      for (const s of ["zzqtest", "a ZZQTEST b", "https://x-zzqtest.example.org", "/x/zzqtest/", "zzqtest.example.org", "https://a.zzq.qzz.org/"]) assert.equal(findPrivate(s)[0]?.what, "a planted value", s);
      for (const s of ["zzqtests", "xzzqtest", "zzq test", "zzq.qzz.org2"]) assert.deepEqual(findPrivate(s), [], s);
      for (const s of ["[/\\bzzqtest\\b/i, \"x\"]", "/zzq\\.qzz\\.org/"]) assert.match(identifiers(s).join(), /a planted value/, s);
      assert.match(identifiers("/zzq\\.qzz\\.org/").join(), /in a regular expression/);
      assert.deepEqual(findPrivate("zzqtest", { build: true }), []);
    } finally {
      PRIVATE_TOKENS.splice(-2);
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
