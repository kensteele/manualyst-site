// related.test.mjs: the links and search titles of 25 December 2026, on the production build. The "Related pages" of
// the docs, the question pages and How it works (src/lib/related.ts) are complete, point at indexable pages and never at
// themselves; every question page and the index of comparisons is linked inside the content of at least three other
// pages, not only from the footer (on 25 December eight of them had none); and a docs page's search title and
// description (src/lib/doc-meta.ts) fit a result, are not shared by two pages, and leave its heading alone.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { docPaths } from "../lib/docdates.mjs";
import { isIndexable, pages } from "../lib/site.mjs";
import { readFileSync } from "node:fs";
import { DOC_META } from "../../src/lib/doc-meta.ts";
import { GUIDES } from "../../src/lib/guides.ts";
import { RELATED } from "../../src/lib/related.ts";

const all = pages(join(ROOT, "dist"));
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const descriptionOf = (p) => p.root.querySelector('meta[name="description"]').getAttribute("content");

describe("Related pages", () => {
  test("every docs page, every question page and How it works has a list, and nothing else does", () => {
    assert.deepEqual(Object.keys(RELATED).sort(), ["/how-it-works", ...docPaths(), ...GUIDES.map((g) => g.path)].sort());
  });

  for (const [path, links] of Object.entries(RELATED)) {
    test(`${path}: three or four links, each to another indexable page, after the page's own text`, () => {
      assert.ok(links.length >= 3 && links.length <= 4, `${links.length} links`);
      assert.equal(new Set(links).size, links.length, "a link twice");
      assert.ok(!links.includes(path), "a link to itself");
      for (const to of links) assert.ok(isIndexable(page(to)), `${to} is not indexable`);
      const nav = page(path).root.querySelector("main [data-related]");
      assert.deepEqual(nav.querySelectorAll("a").map((a) => a.getAttribute("href")), links);
      assert.ok(!page(path).root.querySelector("article.prose [data-related], [data-guide-body] [data-related]"), "inside the page's own text");
    });
  }

  test("each question page and /compare is linked in the content of at least three other pages", () => {
    const inside = (to) => all.filter((p) => isIndexable(p) && p.path !== to && p.root.querySelector(`main a[href="${to}"]`)).map((p) => p.path);
    for (const to of ["/compare", ...GUIDES.map((g) => g.path)]) assert.ok(inside(to).length >= 3, `${to}: ${inside(to).join(", ") || "none"}`);
  });
});

describe("the search titles and descriptions of the docs", () => {
  test("a title of at most 48 characters before the suffix and a description of 100 to 165, and the heading is the page's own title", () => {
    for (const [path, m] of Object.entries(DOC_META)) {
      const p = page(path);
      assert.ok(docPaths().includes(path), path);
      if (m.title) assert.equal(clean(p.root.querySelector("title").text), `${m.title} | Manualyst`, path);
      if (m.description) assert.equal(descriptionOf(p), m.description, path);
    }
    for (const path of docPaths()) {
      const title = clean(page(path).root.querySelector("title").text).replace(/ \| Manualyst$/, "");
      assert.ok(title.length <= 48, `${path}: ${title.length} characters`);
      // The search title never takes the heading's place: the H1 is the title in the page's own frontmatter.
      const file = join(ROOT, "src", "pages", path === "/docs" ? "docs/index.md" : `${path.slice(1)}.md`);
      const own = JSON.parse(/^title: (".*")$/m.exec(readFileSync(file, "utf8"))[1]);
      assert.equal(clean(page(path).root.querySelector("article.prose h1").text), own, path);
      const d = descriptionOf(page(path));
      assert.ok(d.length >= 100 && d.length <= 165, `${path}: a description of ${d.length} characters`);
    }
  });

  test("no two indexable pages share a title or a description", () => {
    for (const of of [(p) => clean(p.root.querySelector("title").text), descriptionOf]) {
      const seen = new Map();
      for (const p of all.filter(isIndexable)) {
        assert.ok(!seen.has(of(p)), `${p.path} and ${seen.get(of(p))}: ${of(p)}`);
        seen.set(of(p), p.path);
      }
    }
  });
});
