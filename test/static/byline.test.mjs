// byline.test.mjs: the comparison and the comparison posts say who wrote them and how they were compared, on the
// production build. Semrush's content audit of 14 December 2026 scored /compare/notebooklm 0 for EEAT (no byline)
// and the alternatives post 18 (a byline, but no author note, method or author link). Only facts the site already
// states: the founder's name (the JSON-LD Person #founder), "founder of Manualyst", the blog the founder writes, and
// the MLX Whisper change in Docling 2.58.0 (/blog/docling-mlx-whisper).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const graph = (path) => JSON.parse(page(path).root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const config = readFileSync(join(ROOT, "src", "config.ts"), "utf8");
const OWNER = /owner: "([^"]+)"/.exec(config)[1];
const compare = readFileSync(join(ROOT, "src", "lib", "compare.ts"), "utf8");
const MODIFIED_ISO = /MODIFIED_ISO = "([\d-]+)"/.exec(compare)[1];
const CHECKED = /CHECKED = "([^"]+)"/.exec(compare)[1];
const FOUNDER = "https://manualyst.com/#founder";

function byline(path) {
  const el = page(path).root.querySelector("[data-byline]");
  assert.ok(el, `${path}: no byline`);
  const link = el.querySelector('a[rel="author"]');
  assert.ok(link, `${path}: the byline's name is not a link`);
  assert.equal(clean(link.text), OWNER);
  assert.equal(link.getAttribute("href"), "/blog");
  assert.match(clean(el.text), new RegExp(`^By ${OWNER}, founder of Manualyst`));
  return el;
}

function authorNote(path, checked) {
  const note = page(path).root.querySelector("[data-author-note]");
  assert.ok(note, `${path}: no author note`);
  assert.equal(clean(note.querySelector("h2").text), "About the author and how this was compared");
  const text = clean(note.text);
  assert.ok(text.includes(`${OWNER} founded Manualyst and writes this blog.`), text);
  assert.ok(text.includes("Docling 2.58.0"), text);
  assert.ok(note.querySelector('a[href="/blog/docling-mlx-whisper"]'), `${path}: the Docling change is not linked`);
  assert.match(text, /Manualyst is itself one of the tools in this field/);
  assert.ok(text.includes(`read on ${checked}`), `${path}: the method does not give the day: ${text}`);
  assert.match(text, /not a hands-on benchmark/);
  // It is the page's last section, after the sources or the questions.
  return note;
}

describe("/compare/notebooklm", () => {
  test("shows a byline under its introduction: the founder, linked to the blog, and the day it last changed", () => {
    const el = byline("/compare/notebooklm");
    assert.equal(el.querySelector("time").getAttribute("datetime"), MODIFIED_ISO);
    assert.ok(page("/compare/notebooklm").root.querySelector("header.intro [data-byline]"));
  });

  test("ends with the author note: who wrote it, the disclosure and the method, with the day Google's pages were read", () => {
    authorNote("/compare/notebooklm", CHECKED);
  });

  test("its WebPage names the founder as author, the same Person node the page's graph carries, with dateModified", () => {
    const g = graph("/compare/notebooklm");
    const web = g.find((n) => n["@type"] === "WebPage");
    assert.deepEqual(web.author, { "@id": FOUNDER });
    assert.equal(web.dateModified, MODIFIED_ISO);
    const person = g.find((n) => n["@id"] === FOUNDER);
    assert.equal(person["@type"], "Person");
    assert.equal(person.name, OWNER);
  });
});

describe("the comparison post", () => {
  const path = "/blog/notebooklm-alternatives-mac";
  test("its byline links the founder's name to the blog and says founder of Manualyst", () => {
    byline(path);
  });

  test("ends with the author note, with the days its pages were read", () => {
    authorNote(path, "14 December 2026 (every vendor's page)");
  });

  test("its BlogPosting names the founder as author, with dateModified", () => {
    const post = graph(path).find((n) => n["@type"] === "BlogPosting");
    assert.equal(post.author["@id"], FOUNDER);
    assert.ok(post.dateModified);
  });
});

test("a post that compares nothing carries no author note, and a post by someone else no founder link", () => {
  for (const p of all.filter((x) => /^\/blog\/release-/.test(x.path))) assert.equal(p.root.querySelector("[data-author-note]"), null, p.path);
  // Every post by the founder links the name the same way.
  const posts = all.filter((x) => /^\/blog\/[^/]+$/.test(x.path) && x.root.querySelector("article.post"));
  assert.ok(posts.length > 10);
  for (const p of posts) byline(p.path);
});
