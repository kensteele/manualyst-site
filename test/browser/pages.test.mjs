// pages.test.mjs: every built page in Chrome at 320, 390 and 1440 px, light and dark, against `astro preview`
// of the production build: nothing scrolls sideways, nothing logs a console error or fails to load, the site
// loads nothing from another host, and every phone, Mac and terminal frame's media matches its frame
// (test/lib/browser.mjs frameProblems). Saves full-page screenshots of the main pages in
// test-results/screenshots/ (CI uploads them; they are for looking at, not compared with a baseline).
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";
import { frameProblems, launch, openContext, overflow, SCREENSHOT_DIR, scrollThrough, startPreview, THEMES, watch, WIDTHS } from "../lib/browser.mjs";

const SHOTS = { "/": "home", "/compare": "compare-index", "/compare/notebooklm": "compare", "/how-it-works": "how-it-works", "/showcase": "showcase", "/download/mac": "download" };
const PATHS = pages(join(ROOT, "dist")).map((p) => p.path);

let server;
let browser;
const sizes = new Map();
before(async () => {
  server = await startPreview();
  browser = await launch();
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

test("the build has the pages the checks expect", () => {
  for (const p of Object.keys(SHOTS)) assert.ok(PATHS.includes(p), `${p} is not built`);
  assert.ok(PATHS.length >= 12, `only ${PATHS.length} pages`);
});

describe("every page", { concurrency: 3 }, () => {
  for (const theme of THEMES)
    for (const width of WIDTHS)
      test(`${width} px, ${theme}: no sideways scroll, no console errors, frames match their media`, async () => {
        const { context, external, turnstile, latest } = await openContext(browser, server.url, { width, theme });
        const problems = [];
        let frames = 0;
        try {
          for (const path of PATHS) {
            const page = await context.newPage();
            const errors = watch(page, server.url);
            // The 404 page is served for an unknown address, with status 404, as a visitor gets it. The download
            // page starts no download by itself (download.test.mjs follows its links).
            const url = server.url + (path === "/404" ? "/no-such-page-for-the-404-test" : path);
            const res = await page.goto(url, { waitUntil: "load" });
            if (path === "/404") {
              assert.equal(res.status(), 404);
              // Only the page's own 404 is expected; anything else it fails to load still counts.
              errors.splice(0, errors.length, ...errors.filter((e) => !e.includes("/no-such-page-for-the-404-test")));
            } else if (res.status() !== 200) problems.push(`${path}: HTTP ${res.status()}`);
            await page.evaluate(() => document.fonts.ready);
            await scrollThrough(page);
            await page.waitForTimeout(250);
            const o = await overflow(page);
            if (o.extra > 0) problems.push(`${path}: scrolls sideways by ${o.extra} px: ${o.out.join(", ")}`);
            const f = await frameProblems(page, sizes);
            frames += f.checked;
            problems.push(...f.problems.map((p) => `${path}: ${p}`));
            if (SHOTS[path]) await page.screenshot({ path: join(SCREENSHOT_DIR, `${SHOTS[path]}-${width}-${theme}.png`), fullPage: true });
            problems.push(...errors.map((e) => `${path}: ${e}`));
            await page.close();
          }
        } finally {
          await context.close();
        }
        problems.push(...[...new Set(external)].map((u) => `loads from another host: ${u}`));
        // Turnstile is the one script from another host, and only the Report and sign-in forms may load it
        // (the owner's page, #203, has the sign-in form too). The download page has no form and no Turnstile.
        // Cloudflare's analytics beacon is no exception: public/analytics.js adds it on the live site alone,
        // so here it would be listed as another host.
        const FORMS = ["/admin", "/report", "/signin"];
        problems.push(...[...new Set(turnstile)].filter((p) => !FORMS.includes(p)).map((p) => `${p} loads Turnstile`));
        assert.deepEqual([...new Set(turnstile)].sort(), FORMS);
        // And the download page is the one that asks the service anything by itself, once each time it is opened.
        assert.deepEqual(latest, ["/download/mac"]);
        assert.deepEqual(problems, [], "\n" + problems.join("\n"));
        assert.ok(frames >= 8, `only ${frames} device frames checked`);
      });
});
