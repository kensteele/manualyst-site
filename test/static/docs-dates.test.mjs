// docs-dates.test.mjs: a docs page's date is real. src/lib/doc-dates.ts must match git log for each page's file (first
// and last commit; a page changed in the working tree counts as changed today), and the built page shows that date
// ("Updated" only when the content changed after it was published), carries it as the TechArticle's datePublished and
// dateModified with a BreadcrumbList, and the sitemap gives it as lastmod. Negatives: a date moved by a day, a page
// without an entry and an entry without a page are each caught.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";
import { docDateProblems, docDates, docPaths, gitHistory } from "../lib/docdates.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const dates = docDates();
const ld = (p) => JSON.parse(p.root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const long = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

describe("the dates are git's", { skip: gitHistory() ? false : "no full git history here (a shallow clone)" }, () => {
  test("every docs page's published and modified days in src/lib/doc-dates.ts are its file's first and last commit", () => {
    const problems = docDateProblems();
    assert.deepEqual(problems, [], problems.join("\n"));
  });

  test("negatives: a day moved, a page without an entry and an entry without a page are caught", () => {
    const moved = { ...dates, "/docs/cli": { ...dates["/docs/cli"], modified: "2026-01-01" } };
    assert.ok(docDateProblems(ROOT, moved).some((p) => p.startsWith("/docs/cli: modified 2026-01-01")));
    const { ["/docs/patents"]: _gone, ...without } = dates;
    assert.ok(docDateProblems(ROOT, without).includes("/docs/patents: no entry in src/lib/doc-dates.ts"));
    assert.ok(docDateProblems(ROOT, { ...dates, "/docs/nothing": { published: "2026-12-12", modified: "2026-12-12" } }).includes("/docs/nothing: in src/lib/doc-dates.ts, but there is no such page"));
  });
});

describe("the built docs pages carry them", () => {
  test("every docs page has an entry, and only docs pages", () => {
    assert.deepEqual(Object.keys(dates).sort(), docPaths());
  });

  test("each page shows its date: Updated when the content changed after it was published, else Published", () => {
    for (const path of docPaths()) {
      const d = dates[path];
      const el = page(path).root.querySelector("article.prose [data-doc-date]");
      assert.ok(el, `${path}: no date`);
      const text = el.text.replace(/\s+/g, " ").trim();
      if (d.modified !== d.published) {
        assert.equal(text, `Updated ${long(d.modified)}`, path);
        assert.equal(el.querySelector("time").getAttribute("datetime"), d.modified, path);
      } else {
        assert.equal(text, `Published ${long(d.published)}`, path);
        assert.equal(el.querySelector("time").getAttribute("datetime"), d.published, path);
      }
    }
  });

  test("each page has a TechArticle with those dates and a BreadcrumbList under Docs", () => {
    for (const path of docPaths()) {
      const p = page(path);
      const g = ld(p);
      const art = g.find((n) => n["@type"] === "TechArticle");
      assert.ok(art, `${path}: no TechArticle`);
      assert.equal(art.datePublished, dates[path].published, path);
      assert.equal(art.dateModified, dates[path].modified, path);
      assert.equal(art.url, `https://manualyst.com${path}`, path);
      assert.equal(art.headline, p.root.querySelector("article.prose h1").text.trim(), path);
      const crumbs = g.find((n) => n["@type"] === "BreadcrumbList");
      assert.ok(crumbs, `${path}: no BreadcrumbList`);
      assert.deepEqual(crumbs.itemListElement.slice(0, 2).map((i) => i.name), ["Home", "Docs"], path);
      assert.equal(crumbs.itemListElement.at(-1).item, `https://manualyst.com${path}`, path);
    }
  });

  test("the sitemap gives each docs page's modified day as lastmod, the comparison the day its content last changed, and no other page a made-up one", () => {
    const xml = readFileSync(join(DIST, "sitemap.xml"), "utf8");
    const lastmod = Object.fromEntries([...xml.matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => [m[1], m[2]]));
    for (const path of docPaths()) assert.equal(lastmod[`https://manualyst.com${path}`], dates[path].modified, path);
    const day = (re, ...file) => re.exec(readFileSync(join(ROOT, "src", ...file), "utf8"))?.[1] ?? assert.fail(`no day in ${file.join("/")}`);
    assert.equal(lastmod["https://manualyst.com/compare/notebooklm"], day(/MODIFIED_ISO = "(\d{4}-\d{2}-\d{2})"/, "lib", "compare.ts"));
    // A question page (src/layouts/Guide.astro) gives its frontmatter's `updated` as lastmod.
    assert.equal(lastmod["https://manualyst.com/compare/is-notebooklm-free"], day(/^updated: "(\d{4}-\d{2}-\d{2})"$/m, "pages", "compare", "is-notebooklm-free.md"));
    for (const path of ["/", "/how-it-works", "/showcase", "/privacy", "/download/mac"]) assert.equal(lastmod[`https://manualyst.com${path === "/" ? "/" : path}`], undefined, path);
  });
});
