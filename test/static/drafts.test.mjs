// drafts.test.mjs: drafts never reach production, as the README's draft switch says. A temporary draft post
// planted in a throwaway copy of the site stays out of a production build (even with SITE_DRAFTS=1 in the
// shell), and the content check's second lock fails a production build that holds a draft's page or a link
// to one. The site's own drafts are checked against the real production build in dist/.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, buildSite, copyProject, prodEnv, runNode } from "../lib/build.mjs";
import { files } from "../lib/site.mjs";

const SLUG = "ci-draft-probe";
const MARKER = "PROBE-7f3c-never-in-production";
const post = (slug, { draft, body = "" }) => `---
title: "A test post ${MARKER}"
description: "A post planted by test/static/drafts.test.mjs to prove that drafts stay out of production builds."
pubDate: 2026-11-30
tags: ["Test probe"]
draft: ${draft}
---

${MARKER}. ${body}
`;
const TEXT = /\.(html|xml|txt|json|js|css|svg|webmanifest)$/;
const mentions = (dist, needle) => files(dist).filter((f) => TEXT.test(f) && readFileSync(join(dist, f), "utf8").includes(needle));

describe("a planted draft post", () => {
  let copy;
  before(() => {
    copy = copyProject();
    writeFileSync(join(copy.dir, "src", "content", "blog", `${SLUG}.md`), post(SLUG, { draft: true }));
  });
  after(() => copy?.remove());

  test("is left out of a production build, even with SITE_DRAFTS=1 in the shell", () => {
    const r = buildSite(copy.dir, prodEnv({ SITE_DRAFTS: "1" }));
    assert.ok(r.ok, `${r.step} failed:\n${r.out.slice(-4000)}`);
    const dist = join(copy.dir, "dist");
    assert.equal(existsSync(join(dist, "blog", SLUG)), false, "the draft's page was built");
    assert.deepEqual(mentions(dist, MARKER), [], "the draft's text is in the build");
    assert.deepEqual(mentions(dist, `/blog/${SLUG}`), [], "the draft is linked, fed or mapped");
    assert.equal(existsSync(join(dist, "blog", "tags", "test-probe")), false, "the draft's tag page was built");
  });

  test("is built in a preview, and the content check then refuses that build as production", () => {
    const preview = buildSite(copy.dir, prodEnv({ VERCEL_ENV: "preview" }));
    assert.ok(preview.ok, `the preview build failed:\n${preview.out.slice(-4000)}`);
    assert.ok(existsSync(join(copy.dir, "dist", "blog", SLUG, "index.html")), "a preview shows drafts");
    // The same output checked as a production build: the second lock (scripts/check-content.mjs) must fail it.
    const r = runNode(copy.dir, ["scripts/check-content.mjs"], prodEnv());
    assert.notEqual(r.status, 0, "check-content passed a production build that holds a draft");
    assert.match(r.out, new RegExp(`dist/blog/${SLUG}: a draft post built for production`));
    assert.match(r.out, /a draft marker in a production build/);
  });

  test("a production build whose approved post links the draft fails", () => {
    writeFileSync(join(copy.dir, "src", "content", "blog", "ci-approved-probe.md"), post("ci-approved-probe", { draft: false, body: `See [the draft](/blog/${SLUG}).` }));
    const r = buildSite(copy.dir);
    assert.equal(r.ok, false, "the build passed with a link to a draft");
    assert.equal(r.step, "check-content");
    assert.match(r.out, new RegExp(`links the draft post ${SLUG} in a production build`));
  });
});

test("none of the site's own drafts is in the production build", () => {
  const dir = join(ROOT, "src", "content", "blog");
  const drafts = readdirSync(dir).filter((f) => f.endsWith(".md") && /^draft:\s*true\s*$/m.test(readFileSync(join(dir, f), "utf8"))).map((f) => f.replace(/\.md$/, ""));
  const dist = join(ROOT, "dist");
  for (const slug of drafts) {
    assert.equal(existsSync(join(dist, "blog", slug)), false, `${slug} was built`);
    assert.deepEqual(mentions(dist, `/blog/${slug}`), [], `${slug} is linked`);
  }
});
