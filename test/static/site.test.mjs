// site.test.mjs: the static checks on the production build in dist/ (made by scripts/run-tests.mjs before
// this runs): the content check, internal links and assets, head metadata, JSON-LD, the sitemap and RSS. A
// second build in a throwaway copy with every post approved runs the same checks, so posts, BlogPosting
// and RSS items are checked before the first post goes out.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, buildSite, copyProject, prodEnv, runNode } from "../lib/build.mjs";
import { checkJsonLd, checkLinks, checkMeta, checkRss, checkSitemap, ORIGIN } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const list = (problems) => "\n" + problems.join("\n");

describe("production build", () => {
  before(() => assert.ok(existsSync(join(DIST, "index.html")), "dist/ is missing: run npm test (scripts/run-tests.mjs builds it)"));

  test("the content check passes", () => {
    const r = runNode(ROOT, ["scripts/check-content.mjs"], prodEnv());
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /drafts\)/, "the draft lock ran (VERCEL_ENV=production)");
  });

  test("internal links and assets resolve, and their anchors exist", () => {
    const { problems, checked } = checkLinks(DIST);
    assert.deepEqual(problems, [], list(problems));
    assert.ok(checked > 200, `only ${checked} references checked`);
  });

  test("each page has one title, description and canonical URL, and an Open Graph image that exists", () => {
    const problems = checkMeta(DIST);
    assert.deepEqual(problems, [], list(problems));
  });

  test("JSON-LD parses, has the required properties per type, and its URLs are canonical", () => {
    const { problems, types } = checkJsonLd(DIST);
    assert.deepEqual(problems, [], list(problems));
    for (const t of ["Organization", "WebSite", "SoftwareApplication", "FAQPage", "BreadcrumbList"]) assert.ok(types.get(t), `no ${t} anywhere`);
  });

  test("the sitemap lists every indexable page and no draft or noindex page", () => {
    const problems = checkSitemap(DIST);
    assert.deepEqual(problems, [], list(problems));
  });

  test("RSS parses", () => {
    const { problems } = checkRss(DIST);
    assert.deepEqual(problems, [], list(problems));
  });

  test("the download page is built as the live site's: downloads through sign-in, no release repository named", () => {
    const html = readFileSync(join(DIST, "download", "mac", "index.html"), "utf8");
    assert.match(html, /data-downloads="signin"/);
    assert.doesNotMatch(html, /data-release=|github/i);
  });
});

describe("the same build with every post approved", () => {
  let copy;
  let dist;
  let slugs;
  before(() => {
    copy = copyProject();
    const blog = join(copy.dir, "src", "content", "blog");
    slugs = readdirSync(blog).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));
    for (const s of slugs) {
      const p = join(blog, `${s}.md`);
      writeFileSync(p, readFileSync(p, "utf8").replace(/^draft:\s*true\s*$/m, "draft: false"));
    }
    const r = buildSite(copy.dir);
    assert.ok(r.ok, `${r.step} failed:\n${r.out.slice(-4000)}`);
    dist = join(copy.dir, "dist");
  });
  after(() => copy?.remove());

  test("links, metadata, JSON-LD, sitemap and RSS pass with posts in them", () => {
    const problems = [...checkLinks(dist).problems, ...checkMeta(dist), ...checkJsonLd(dist).problems, ...checkSitemap(dist), ...checkRss(dist).problems];
    assert.deepEqual(problems, [], list(problems));
  });

  test("every post is a BlogPosting, in the sitemap and in RSS", () => {
    assert.ok(slugs.length > 0, "no posts in src/content/blog");
    assert.equal(checkJsonLd(dist).types.get("BlogPosting"), slugs.length);
    const sitemap = readFileSync(join(dist, "sitemap.xml"), "utf8");
    const links = checkRss(dist).items.map((i) => String(i.link));
    for (const s of slugs) {
      assert.ok(sitemap.includes(`<loc>${ORIGIN}/blog/${s}</loc>`), `${s} not in the sitemap`);
      assert.ok(links.includes(`${ORIGIN}/blog/${s}`), `${s} not in RSS`);
    }
  });
});
