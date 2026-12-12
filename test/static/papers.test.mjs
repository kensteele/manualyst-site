// papers.test.mjs: the showcase's paper explainers in the production build. Every paper in src/content/papers
// has its page, its full-screen page and its explainer file built; the pages are in the link check (each
// links its explainer, poster and clip files, which resolve); every iframe on the site has exactly
// sandbox="allow-scripts" (never allow-same-origin, which would give a model-written page this site's
// origin); each explainer file carries the CSP that lets nothing load and the guard that leaves the top
// level, and references nothing outside itself. The content check covers the .htm files too
// (scripts/check-content.mjs). Each check is also shown to fail on a mutated copy of the HTML.
// Also here: the Check sources table of quotations adds up the same way on every page, and a patent page's
// text names the table's numbers (app issue #207, item 35).
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT } from "../lib/build.mjs";
import { checkLinks, pages, resolveFile } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const PAPERS = join(ROOT, "src", "content", "papers");
const entries = existsSync(PAPERS) ? readdirSync(PAPERS).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(PAPERS, f), "utf8"))) : [];
const slugs = entries.map((e) => e.slug);
const isPatent = (s) => entries.find((e) => e.slug === s)?.kind === "patent";

/** Problems with the iframes of one page's HTML: each needs exactly sandbox="allow-scripts" and a title. */
export function iframeProblems(html, at) {
  const out = [];
  for (const f of parse(html).querySelectorAll("iframe")) {
    const sb = f.getAttribute("sandbox");
    if (sb === undefined || sb === null) out.push(`${at}: an iframe without sandbox`);
    else if (sb.trim().split(/\s+/).join(" ") !== "allow-scripts") out.push(`${at}: iframe sandbox="${sb}", want exactly "allow-scripts"`);
    if (!f.getAttribute("title")) out.push(`${at}: an iframe without a title`);
    if (f.getAttribute("allow")) out.push(`${at}: an iframe with allow="${f.getAttribute("allow")}"`);
  }
  return out;
}

/** Problems with one explainer file: its CSP, its top-level guard, and anything it would load. */
export function explainerProblems(html, slug) {
  const out = [];
  const root = parse(html, { comment: false });
  const csp = root.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") ?? "";
  if (!/default-src 'none'/.test(csp)) out.push(`${slug}: no CSP with default-src 'none'`);
  if (/https?:|\*/.test(csp)) out.push(`${slug}: the CSP allows a host: ${csp}`);
  const first = root.querySelector("head script");
  if (!first || !first.text.includes("window.top === window.self") || !first.text.includes(`/showcase/${slug}`)) out.push(`${slug}: the top-level guard is not the first script in <head>`);
  for (const el of root.querySelectorAll("script[src], link[href], img[src], source[src], source[srcset], video[src], audio[src], iframe, object, embed")) {
    const ref = el.getAttribute("src") ?? el.getAttribute("href") ?? el.getAttribute("srcset") ?? "";
    if (el.rawTagName === "link" && !/stylesheet|preload|modulepreload|icon/i.test(el.getAttribute("rel") ?? "")) continue;
    if (!/^(data|blob):/i.test(ref) || /^(iframe|object|embed)$/i.test(el.rawTagName)) out.push(`${slug}: <${el.rawTagName}> loads ${ref.slice(0, 80) || "(nothing named)"}`);
  }
  if (/@import\s+url\(\s*['"]?https?:/i.test(html) || /url\(\s*['"]?https?:/i.test(html)) out.push(`${slug}: CSS loads from a host`);
  return out;
}

/**
 * Problems with one entry's quotations: "Quotations checked" is the sum of the outcomes and leaves out the ones
 * too short to check, as the app's own summary counts them; where the text gives the number compared with
 * another copy of the document, it is the table's, and the matches and the exceptions add up to it. The counts
 * themselves come from the app's check on the published file; its counting rules are not copied here.
 */
export function quotationProblems(entry) {
  const out = [];
  const OUTCOMES = ["Found word for word on the cited page", "Found, running over a page break", "Found on another page", "Wording differs", "Not found"];
  const labels = ["Quotations checked", ...OUTCOMES, "Too short to check"];
  const rows = entry.check.quotes;
  if (rows.map(([k]) => k).join("|") !== labels.join("|")) out.push(`${entry.slug}: the rows are ${rows.map(([k]) => k).join(", ")}`);
  const n = Object.fromEntries(rows.map(([k, v]) => [k, Number(v)]));
  const sum = OUTCOMES.reduce((s, k) => s + n[k], 0);
  if (n["Quotations checked"] !== sum) out.push(`${entry.slug}: ${n["Quotations checked"]} quotations checked, but the outcomes add up to ${sum}`);
  const said = /(\d+) quotations of four words or more/.exec(entry.check.note);
  if (said) {
    if (Number(said[1]) !== n["Quotations checked"]) out.push(`${entry.slug}: the text says ${said[1]} quotations, the table ${n["Quotations checked"]}`);
    const match = /: (?:all )?(\d+) match word for word(, and the other,)?/.exec(entry.check.note);
    if (!match) out.push(`${entry.slug}: the text does not say how many match`);
    else if (Number(match[1]) + (match[2] ? 1 : 0) !== Number(said[1])) out.push(`${entry.slug}: ${match[1]} match${match[2] ? " and one other" : ""}, of ${said[1]}`);
  } else if (entry.kind === "patent") out.push(`${entry.slug}: the text does not say how many quotations were compared`);
  return out;
}

describe("paper explainers", () => {
  before(() => assert.ok(existsSync(join(DIST, "index.html")), "dist/ is missing: run npm test"));

  test("there are papers, and each has its page, full-screen page, explainer and posters built", () => {
    assert.ok(slugs.filter((s) => !isPatent(s)).length >= 3, `only ${slugs.length} papers in src/content/papers`);
    assert.ok(slugs.filter(isPatent).length >= 2, "the patent explainers");
    for (const s of slugs) {
      for (const f of [`showcase/${s}/index.html`, `showcase/${s}/full/index.html`, `showcase/${s}/explainer.htm`, `showcase/${s}/poster-light.webp`, `showcase/${s}/poster-dark.webp`, `showcase/${s}/poster-wide-light.webp`, `showcase/${s}/poster-wide-dark.webp`])
        assert.ok(existsSync(join(DIST, f)), `${f} is not built`);
    }
  });

  test("each paper page is in the link check, links its explainer and clip, and the showcase links it", () => {
    const { problems } = checkLinks(DIST);
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
    const all = pages(DIST);
    const index = all.find((p) => p.path === "/showcase");
    for (const s of slugs) {
      const page = all.find((p) => p.path === `/showcase/${s}`);
      assert.ok(page, `/showcase/${s} is not a built page`);
      assert.ok(index.root.querySelector(`a[href="/showcase/${s}"]`), `/showcase does not link /showcase/${s}`);
      const frame = page.root.querySelector("iframe");
      assert.equal(frame?.getAttribute("data-src"), `/showcase/${s}/explainer.htm`);
      assert.ok(resolveFile(DIST, `/showcase/${s}/explainer.htm`));
      const media = page.root.querySelectorAll(".device-phone video source").map((e) => e.getAttribute("src").split("?")[0]);
      for (const t of ["light", "dark"]) for (const x of ["mp4", "webm"]) assert.ok(media.includes(`/media/papers/${s}-${t}.${x}`), `/showcase/${s}: no ${t} ${x} clip`);
      if (isPatent(s)) {
        // A patent: its number linked to a public page without a session token, the USPTO's words on
        // reuse, the request that made it, and never a USPTO download link (they carry a token).
        assert.match(page.html, /href="https:\/\/patents\.google\.com\/patent\/US\d+B\d\/en"/);
        assert.match(page.html, /typically not subject to copyright restrictions/);
        assert.match(page.html, /What it was asked/);
        assert.doesNotMatch(page.html, /ppubs\.uspto\.gov|requestToken/);
      } else {
        assert.match(page.html, /CC BY 4\.0/);
        assert.match(page.html, new RegExp(`arxiv\\.org/abs/\\d{4}\\.\\d{4,5}v\\d`));
      }
    }
  });

  test("every iframe on the site has exactly sandbox=\"allow-scripts\"", () => {
    // But the viewer of a private link at /s: its frame has the app's five tokens, pinned by share.test.mjs.
    const problems = pages(DIST).filter((p) => p.path !== "/s").flatMap((p) => iframeProblems(p.html, p.path));
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
    const framed = pages(DIST).filter((p) => /<iframe/.test(p.html)).length;
    assert.ok(framed >= slugs.length * 2, `only ${framed} pages with an iframe`);
  });

  test("each explainer has the CSP and the guard, and loads nothing from anywhere", () => {
    const problems = slugs.flatMap((s) => explainerProblems(readFileSync(join(DIST, "showcase", s, "explainer.htm"), "utf8"), s));
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
  });

  test("the quotations are counted the same way on all six pages, and the text and the table agree", () => {
    assert.ok(entries.length >= 6);
    assert.deepEqual(entries.flatMap(quotationProblems), []);
    const all = pages(DIST);
    for (const e of entries) {
      const table = all.find((p) => p.path === `/showcase/${e.slug}`).root.querySelectorAll("table").find((t) => t.querySelector("caption")?.text.startsWith("Quotations"));
      assert.deepEqual(table.querySelectorAll("tr").map((r) => [r.querySelector("th").text, r.querySelector("td").text]), e.check.quotes, e.slug);
    }
    // What was published until 12 December 2026: short ones counted as checked, and 67 for 66.
    const was = structuredClone(entries.find((e) => e.slug === "patent-widget-profiles"));
    was.check.quotes[0][1] = "72";
    assert.match(quotationProblems(was).join("\n"), /72 quotations checked, but the outcomes add up to 66/);
    was.check.quotes[0][1] = "66";
    was.check.note = was.check.note.replace("The 66 quotations", "The 67 quotations");
    assert.match(quotationProblems(was).join("\n"), /the text says 67 quotations, the table 66/);
  });

  test("the checks fail on what they are for", () => {
    const s = slugs[0];
    const page = readFileSync(join(DIST, "showcase", s, "index.html"), "utf8");
    assert.ok(iframeProblems(page.replace('sandbox="allow-scripts"', 'sandbox="allow-scripts allow-same-origin"'), "x").length > 0, "allow-same-origin not caught");
    assert.ok(iframeProblems(page.replace(' sandbox="allow-scripts"', ""), "x").length > 0, "a missing sandbox not caught");
    const ex = readFileSync(join(DIST, "showcase", s, "explainer.htm"), "utf8");
    assert.ok(explainerProblems(ex.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ""), s).length > 0, "a missing CSP not caught");
    assert.ok(explainerProblems(ex.replace("</head>", '<script src="https://cdn.example.com/x.js"></script></head>'), s).length > 0, "an external script not caught");
    assert.ok(explainerProblems(ex.replace("</head>", '<link rel="stylesheet" href="https://fonts.example.com/a.css"></head>'), s).length > 0, "an external stylesheet not caught");
    assert.ok(explainerProblems(ex.replace("window.top === window.self", "false"), s).length > 0, "a missing guard not caught");
  });
});
