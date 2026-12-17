// fingerprint.test.mjs: the site's three hand-written page assets (public/analytics.js, public/share/download.js
// and public/share/download.css) reach the pages minified and under content-hashed names in /_astro/, which
// vercel.json caches for a year (scripts/fingerprint-assets.mjs). Semrush's site audit of 13 December 2026
// counted them unminified on 57 page and file pairs (issue 135), served with max-age=0.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { fingerprinted, pages } from "../lib/site.mjs";
import { headersFor } from "../lib/vercel-serve.mjs";
import { FINGERPRINTED, fingerprint } from "../../scripts/fingerprint-assets.mjs";
import { SESSION_KEY } from "../../public/share/session.js";
import { CHECK_MISSING, TURNSTILE_SITEKEY } from "../../public/share/turnstile.js";

const DIST = join(ROOT, "dist");
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const comment = /(^|[^:"'`])\/\/ |\/\*/;

describe("the built pages", () => {
  const all = pages(DIST);

  test("no page names an asset by its old address, and the pages that load one name its hashed copy", () => {
    for (const p of all) {
      for (const a of FINGERPRINTED) assert.ok(!p.html.includes(`="${a.path}"`), `${p.path} still loads ${a.path}`);
    }
    const analytics = fingerprinted(DIST, "site-analytics", ".js");
    assert.ok(all.filter((p) => p.html.includes(`src="${analytics}"`)).length > 50);
    const mac = all.find((p) => p.path === "/download/mac").html;
    assert.ok(mac.includes(`src="${fingerprinted(DIST, "site-download", ".js")}"`));
    assert.ok(mac.includes(`href="${fingerprinted(DIST, "site-download", ".css")}"`));
  });

  test("each hashed file is minified: smaller than its source, with no comment left", () => {
    for (const [name, ext, source] of [["site-analytics", ".js", "analytics.js"], ["site-download", ".css", "share/download.css"]]) {
      const shipped = readFileSync(join(DIST, fingerprinted(DIST, name, ext)), "utf8");
      const original = readFileSync(join(ROOT, "public", source), "utf8");
      assert.ok(shipped.length < original.length * 0.8, `${source}: ${shipped.length} of ${original.length} bytes`);
      assert.ok(!comment.test(shipped), `${source}: a comment is left`);
      assert.ok(!shipped.includes("\n  "), `${source}: indented lines are left`);
    }
  });

  test("download.js is one file with the modules it imports, so none of them is asked for from /_astro/", () => {
    const shipped = readFileSync(join(DIST, fingerprinted(DIST, "site-download", ".js")), "utf8");
    assert.doesNotMatch(shipped, /\bimport\s*[{*"'`]|\bfrom\s*["'`]\.\//);
    assert.doesNotMatch(shipped, /\bimport\(/);
    assert.ok(!comment.test(shipped), "a comment is left");
    // What the module it imports brings: the service's address (api.js). And nothing of the sign-in the page had
    // up to 0.1.15: the session's key (session.js), Turnstile's site key and wording (turnstile.js, through signin.js).
    assert.ok(shipped.includes("https://api.manualyst.com"));
    for (const s of [SESSION_KEY, TURNSTILE_SITEKEY, CHECK_MISSING]) assert.ok(!shipped.includes(s), s);
  });

  test("vercel.json serves the hashed copies as immutable for a year", () => {
    for (const a of FINGERPRINTED) {
      const path = fingerprinted(DIST, a.name, a.path.slice(a.path.lastIndexOf(".")));
      const cache = headersFor(VERCEL, path).find((h) => h.key.toLowerCase() === "cache-control")?.value;
      assert.equal(cache, "public, max-age=31536000, immutable", path);
    }
  });
});

describe("fingerprint()", () => {
  /** A public/ folder made from the site's own, and a dist/ with one page that loads all three. */
  function project() {
    const dir = mkdtempSync(join(tmpdir(), "manualyst-site-fingerprint-"));
    cpSync(join(ROOT, "public", "analytics.js"), join(dir, "public", "analytics.js"));
    cpSync(join(ROOT, "public", "share"), join(dir, "public", "share"), { recursive: true });
    mkdirSync(join(dir, "dist", "a"), { recursive: true });
    const page = '<link rel="stylesheet" href="/share/download.css"><script type="module" src="/analytics.js"></script><script type="module" src="/share/download.js"></script><a href="/analytics.json">x</a>';
    writeFileSync(join(dir, "dist", "a", "index.html"), page);
    return { dir, run: () => fingerprint(join(dir, "public"), join(dir, "dist")), remove: () => rmSync(dir, { recursive: true, force: true }) };
  }

  test("names follow the content: the same files give the same names, a changed file a new one", async () => {
    const p = project();
    try {
      const first = await p.run();
      assert.deepEqual(first.changed, ["a/index.html"]);
      const html = readFileSync(join(p.dir, "dist", "a", "index.html"), "utf8");
      for (const to of first.map.values()) assert.ok(html.includes(`"${to}"`), to);
      // Only an attribute that is exactly the old address moves: /analytics.json is another file.
      assert.ok(html.includes('href="/analytics.json"'));
      const again = await p.run();
      assert.deepEqual([...again.map], [...first.map]);
      writeFileSync(join(p.dir, "public", "analytics.js"), readFileSync(join(p.dir, "public", "analytics.js"), "utf8") + "\nexport const CHANGED = 1;\n");
      const changed = await p.run();
      assert.notEqual(changed.map.get("/analytics.js"), first.map.get("/analytics.js"));
      assert.equal(changed.map.get("/share/download.js"), first.map.get("/share/download.js"));
      assert.ok(readdirSync(join(p.dir, "dist", "_astro")).length >= 4);
    } finally {
      p.remove();
    }
  });
});
