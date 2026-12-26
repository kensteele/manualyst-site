// post-order.test.mjs: the order of blog posts (src/lib/post-order.js, used by src/lib/drafts.ts). The rule
// on made-up posts, then the production build in dist/ (made by scripts/run-tests.mjs before this runs): the
// blog index, the Releases tag page, the RSS feed and llms.txt list the approved posts in that order, so a
// release published on the same day as the one before it is listed above it.
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { comparePosts, releaseVersion } from "../../src/lib/post-order.js";

const DIST = join(ROOT, "dist");
const BLOG = join(ROOT, "src", "content", "blog");
const post = (id, day) => ({ id, data: { pubDate: new Date(day) } });
const ids = (list) => list.map((p) => p.id);

/** Every order the items can arrive in (the collection's own order is not promised). */
function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [x, ...rest]));
}

describe("the rule", () => {
  test("a release post's version is read as numbers, and no other slug is a release", () => {
    assert.deepEqual(releaseVersion("release-0-1-8"), [0, 1, 8]);
    assert.deepEqual(releaseVersion("release-0-1-10"), [0, 1, 10]);
    for (const id of ["check-sources", "release-notes-explained", "release-0-1", "release-0-1-8-notes", "a-release-0-1-8"]) assert.equal(releaseVersion(id), null, id);
  });

  test("the later date comes first, whatever the posts are", () => {
    const list = [post("release-0-1-9", "2026-12-01"), post("a-guide", "2026-12-02"), post("release-0-1-2", "2026-12-03")];
    assert.deepEqual(ids(list.sort(comparePosts)), ["release-0-1-2", "a-guide", "release-0-1-9"]);
  });

  test("releases of one day: the higher version first, compared as numbers", () => {
    const day = "2026-12-04";
    const list = [post("release-0-1-9", day), post("release-0-1-10", day), post("release-0-2-0", day), post("release-1-0-0", day), post("release-0-1-8", day)];
    const want = ["release-1-0-0", "release-0-2-0", "release-0-1-10", "release-0-1-9", "release-0-1-8"];
    for (const p of permutations(list)) assert.deepEqual(ids(p.sort(comparePosts)), want);
  });

  test("other posts of one day keep the order of their slugs, and a release stays where its slug sorts", () => {
    const day = "2026-12-02";
    const list = [post("series-opener", day), post("release-0-1-4", day), post("recordings-cited-transcripts", day), post("release-0-1-5", day), post("release-notes-explained", day)];
    const want = ["recordings-cited-transcripts", "release-0-1-5", "release-0-1-4", "release-notes-explained", "series-opener"];
    for (const p of permutations(list)) assert.deepEqual(ids(p.sort(comparePosts)), want);
  });

  test("the same post compares as equal", () => {
    assert.equal(comparePosts(post("release-0-1-8", "2026-12-04"), post("release-0-1-8", "2026-12-04")), 0);
    assert.equal(comparePosts(post("check-sources", "2026-11-30"), post("check-sources", "2026-11-30")), 0);
  });
});

/** The approved posts, read from their front matter: { id, data: { pubDate }, tags }. */
function approvedPosts() {
  return readdirSync(BLOG)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const text = readFileSync(join(BLOG, f), "utf8");
      const front = text.slice(0, text.indexOf("\n---", 3));
      const field = (name) => new RegExp(`^${name}:\\s*(.+)$`, "m").exec(front)?.[1].trim();
      return { id: f.slice(0, -3), data: { pubDate: new Date(field("pubDate") === "release" ? /APP_RELEASED = "([^"]+)"/.exec(readFileSync(join(ROOT, "src", "config.ts"), "utf8"))[1] : field("pubDate")) }, draft: field("draft") === "true", tags: JSON.parse(field("tags") ?? "[]") };
    })
    .filter((p) => !p.draft);
}

/** The posts a built file names, in the order it names them, each once. */
function namedIn(file, pattern, known) {
  const seen = [];
  for (const m of readFileSync(join(DIST, file), "utf8").matchAll(pattern)) if (known.has(m[1]) && !seen.includes(m[1])) seen.push(m[1]);
  return seen;
}

describe("the production build", () => {
  let want, known;
  before(() => {
    assert.ok(existsSync(join(DIST, "index.html")), "dist/ is missing: run npm test (scripts/run-tests.mjs builds it)");
    want = approvedPosts().sort(comparePosts);
    known = new Set(ids(want));
    assert.ok(want.length >= 2, "fewer than two approved posts");
  });

  const HREF = /href="\/blog\/([a-z0-9-]+)"/g;

  test("the blog index lists the posts in the rule's order", () => {
    assert.deepEqual(namedIn("blog/index.html", HREF, known), ids(want));
  });

  test("the Releases tag page lists its posts in the rule's order", () => {
    assert.deepEqual(namedIn("blog/tags/releases/index.html", HREF, known), ids(want.filter((p) => p.tags.includes("Releases"))));
  });

  test("the RSS feed and llms.txt list the posts in the rule's order", () => {
    assert.deepEqual(namedIn("rss.xml", /<link>[^<]*\/blog\/([a-z0-9-]+)<\/link>/g, known), ids(want));
    assert.deepEqual(namedIn("llms.txt", /\/blog\/([a-z0-9-]+)\)/g, known), ids(want));
  });

  test("the releases of one day are listed with the later one first, and the other posts did not move", () => {
    const index = namedIn("blog/index.html", HREF, known);
    const releases = index.filter((id) => releaseVersion(id));
    // 0.1.7 and 0.1.8 went out on 2026-12-04, 0.1.5 and 0.1.6 on 2026-12-03: by date alone each pair was the wrong way round.
    assert.deepEqual(releases.slice(-5), ["release-0-1-8", "release-0-1-7", "release-0-1-6", "release-0-1-5", "release-0-1-4"]);
    const others = index.filter((id) => !releaseVersion(id));
    // The comparison post of 2026-11-30 was folded into /compare/notebooklm on 2026-12-12, so four posts of that day are left.
    assert.deepEqual(others.slice(-5), ["recordings-cited-transcripts", "building-on-docling", "check-sources", "docling-mlx-whisper", "interactive-artifacts-claude-code"]);
    assert.ok(index.indexOf("recordings-cited-transcripts") < index.indexOf("release-0-1-4"), "the recordings post is no longer above the 0.1.4 post of the same day");
  });

  test("drafts.ts orders posts with the rule, in one place", () => {
    const src = readFileSync(join(ROOT, "src", "lib", "drafts.ts"), "utf8");
    assert.match(src, /import \{ comparePosts \} from "\.\/post-order\.js"/);
    assert.match(src, /all\.sort\(comparePosts\)/);
    assert.equal(src.match(/\.sort\(/g).length, 1, "a second sort in drafts.ts");
  });
});
