// negatives.test.mjs: each static check fails on the defect it is for. Every test copies the production
// build's dist/ to a temporary folder, breaks one thing in the copy, and expects the check to name it.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { checkJsonLd, checkLinks, checkMeta, checkRss, checkSitemap } from "../lib/site.mjs";

let dist;
beforeEach(() => {
  dist = join(mkdtempSync(join(tmpdir(), "manualyst-site-neg-")), "dist");
  cpSync(join(ROOT, "dist"), dist, { recursive: true });
});
afterEach(() => rmSync(join(dist, ".."), { recursive: true, force: true }));

const edit = (file, fn) => writeFileSync(join(dist, file), fn(readFileSync(join(dist, file), "utf8")));
const addToBody = (file, html) => edit(file, (s) => s.replace("</main>", `${html}</main>`));
const hasProblem = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `expected a problem matching ${re}, got:\n${problems.join("\n")}`);

test("a broken internal link is caught", () => {
  addToBody("index.html", '<a href="/how-it-work">typo</a>');
  hasProblem(checkLinks(dist).problems, /^\/: <a href> \/how-it-work: no built file/);
});

test("a link to a missing anchor is caught", () => {
  addToBody("showcase/index.html", '<a href="/how-it-works#no-such-section">x</a><a href="#nowhere">y</a>');
  const { problems } = checkLinks(dist);
  hasProblem(problems, /no id "no-such-section" on \/how-it-works/);
  hasProblem(problems, /no id "nowhere" on \/showcase/);
});

test("a missing image, poster or srcset entry is caught", () => {
  addToBody("index.html", '<img src="/media/stills/gone.webp" alt=""><img data-src="/media/clips/gone-poster.webp" alt=""><picture><source srcset="/og/gone.png 1x, /og.png 2x"></picture>');
  const { problems } = checkLinks(dist);
  for (const f of ["gone.webp", "gone-poster.webp", "/og/gone.png"]) hasProblem(problems, new RegExp(f.replace(/[.]/g, "\\.")));
});

test("a link to www or a removed page in llms.txt is caught", () => {
  addToBody("docs/index.html", '<a href="https://www.manualyst.com/docs">www</a>');
  edit("llms.txt", (s) => s + "\n- [Gone](https://manualyst.com/gone)\n");
  const { problems } = checkLinks(dist);
  hasProblem(problems, /not the canonical origin/);
  hasProblem(problems, /^llms\.txt: https:\/\/manualyst\.com\/gone/);
});

test("a second canonical, a wrong canonical and a missing Open Graph image are caught", () => {
  edit("showcase/index.html", (s) => s.replace("</head>", '<link rel="canonical" href="https://manualyst.com/showcase/"></head>'));
  edit("how-it-works/index.html", (s) => s.replace('href="https://manualyst.com/how-it-works"', 'href="https://manualyst.com/how-it-works/"'));
  edit("compare/notebooklm/index.html", (s) => s.replaceAll(/content="https:\/\/manualyst\.com\/og\/[^"]+\.png"/g, 'content="https://manualyst.com/og/missing.png"'));
  const problems = checkMeta(dist);
  hasProblem(problems, /^\/showcase: 2 canonical link/);
  hasProblem(problems, /^\/how-it-works: canonical https:\/\/manualyst\.com\/how-it-works\/, want/);
  hasProblem(problems, /^\/compare\/notebooklm: og:image .*missing\.png: no such file/);
});

test("JSON-LD that does not parse, lacks a required property or has a non-canonical URL is caught", () => {
  const ld = (file, fn) => edit(file, (s) => s.replace(/(<script type="application\/ld\+json">)(.*?)(<\/script>)/s, (_, a, j, b) => a + fn(j) + b));
  ld("showcase/index.html", (j) => j.slice(0, -2));
  ld("index.html", (j) => {
    const d = JSON.parse(j);
    const org = d["@graph"].find((n) => n["@type"] === "Organization");
    delete org.logo;
    const site = d["@graph"].find((n) => n["@type"] === "WebSite");
    site.url = "https://manualyst.com/download/mac/";
    return JSON.stringify(d);
  });
  ld("how-it-works/index.html", (j) => j.replace('"item":"https://manualyst.com/how-it-works"', '"item":"https://manualyst.com/how-it-works?ref=x"'));
  const { problems } = checkJsonLd(dist);
  hasProblem(problems, /^\/showcase: JSON-LD does not parse/);
  hasProblem(problems, /^\/: .*Organization.*missing logo/);
  hasProblem(problems, /^\/: .*url https:\/\/manualyst\.com\/download\/mac\/: has a trailing slash/);
  hasProblem(problems, /^\/how-it-works: .*has a query string/);
});

test("a sitemap without an indexable page, or with a noindex page, is caught", () => {
  // The site has no noindex page in production once the blog is published, so the copy gets one: the
  // compare page turned noindex while the sitemap still lists it, and the showcase dropped from the sitemap.
  edit("compare/notebooklm/index.html", (s) => s.replace("</head>", '<meta name="robots" content="noindex"></head>'));
  edit("sitemap.xml", (s) => s.replace("<url><loc>https://manualyst.com/showcase</loc></url>", ""));
  const problems = checkSitemap(dist);
  hasProblem(problems, /missing the indexable page https:\/\/manualyst\.com\/showcase/);
  hasProblem(problems, /https:\/\/manualyst\.com\/compare\/notebooklm is noindex/);
});

test("RSS that does not parse is caught", () => {
  edit("rss.xml", (s) => s.replace("</channel>", "<item><title>x</item></channel>"));
  hasProblem(checkRss(dist).problems, /rss\.xml does not parse/);
});
