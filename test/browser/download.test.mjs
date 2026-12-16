// download.test.mjs: the built /download/mac page in real browsers, served the way vercel.json says
// (test/lib/vercel-serve.mjs), so the page runs under the policy the live site gives it. dist/ is built with
// PUBLIC_DOWNLOADS=open, as the live site is. In Chromium, Firefox and WebKit, against a stand-in for the
// service inside the browser (test/lib/share.mjs): with JavaScript and without it, at a phone's width and a
// desktop's, both links are there and a click asks the service for exactly that link's address, with no token;
// what the script is for stays hidden until it is needed; nothing starts by itself, and nothing is asked of any
// other host. axe finds nothing. An engine whose Playwright build is not installed is skipped by name (and fails
// in CI).
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { startSite } from "../lib/vercel-serve.mjs";
import { engines, eventually, missingEngine, standIn } from "../lib/share.mjs";

// A deadline per test, so a page that never reaches its state fails instead of waiting for ever.
const test = (name, a, b) => nodeTest(name, { timeout: 90_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const NAMES = { arm64: "Download for Mac (Apple silicon)", x64: "Download for Mac (Intel)" };

// A download answers with a file, which leaves the page where it is. So does a 204, and nothing is downloaded:
// the request is what the tests look at.
const service = (c) => (c.method === "GET" && c.path.startsWith("/public/download/") ? { status: 204, body: "" } : undefined);

let site;
before(async () => {
  site = await startSite();
});
after(async () => {
  await site?.stop();
});

for (const engine of engines()) {
  const missing = missingEngine(engine);
  describe(`the download page in ${engine.name}`, { skip: missing?.skip ?? false }, () => {
    if (missing?.fail) {
      // In CI a missing build fails here, by name, instead of passing as a skip.
      test("its browser build is installed", () => assert.fail(missing.fail));
      return;
    }
    let browser;
    before(async () => {
      browser = await engine.launch();
    });
    after(() => browser?.close());

    /** The page in a context of its own. Returns { context, net, page, errors }. */
    async function open({ javaScriptEnabled = true, width = 1280, colorScheme = "light" } = {}) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "en-US", timezoneId: "UTC", colorScheme, javaScriptEnabled });
      const net = await standIn(context, site.url, { api: service });
      const page = await context.newPage();
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
      await page.goto(site.url + "/download/mac", { waitUntil: "load" });
      return { context, net, page, errors };
    }

    for (const javaScriptEnabled of [false, true])
      for (const width of [390, 1280])
        test(`${javaScriptEnabled ? "with" : "without"} JavaScript at ${width} px: both links are there, and a click asks for that file and no other`, async () => {
          const { context, net, page, errors } = await open({ javaScriptEnabled, width });
          try {
            for (const [arch, name] of Object.entries(NAMES)) {
              assert.ok(await page.isVisible(`[data-dl-link="${arch}"]`), arch);
              assert.equal(await page.textContent(`[data-dl-link="${arch}"]`), name);
            }
            // What only the script may show: the part for a phone, and the closed home of its two links.
            for (const sel of ["[data-dl-phone]", "[data-dl-send]", "[data-dl-anyway]"]) assert.equal(await page.isVisible(sel), false, sel);
            assert.ok(await page.isVisible("[data-dl-sums] summary"));
            assert.equal(await page.isVisible("[data-dl-sums] p"), false, "the checksums are open");
            await page.waitForTimeout(300);
            assert.deepEqual(net.calls, [], "something started by itself");
            for (const arch of Object.keys(NAMES)) {
              const n = net.calls.length;
              await page.click(`[data-dl-link="${arch}"]`);
              await eventually(() => net.calls.length > n, `the request of the ${arch} link`);
              const c = net.calls.at(-1);
              assert.deepEqual([c.method, c.path, c.query], ["GET", `/public/download/${arch}`, ""]);
              assert.equal(c.headers.authorization, undefined);
              assert.equal(page.url(), site.url + "/download/mac");
            }
            assert.equal(net.calls.length, 2);
            assert.deepEqual(net.external, []);
            assert.equal(net.count.turnstile, 0);
            // A button hidden inside a part that is shown stays hidden, though .btn has a display of its own.
            await page.evaluate(() => {
              document.querySelector("[data-dl-phone]").hidden = false;
              document.querySelector("[data-dl-send]").hidden = true;
            });
            assert.equal(await page.isVisible("[data-dl-send]"), false, "hidden does not hide the button");
            assert.deepEqual(errors, []);
          } finally {
            await context.close();
          }
        });

    test("axe finds nothing, and nothing sticks out sideways, at 390 and 1440 px, light and dark", { skip: engine.name !== "chromium" && "axe runs once, in Chrome" }, async () => {
      const problems = [];
      for (const colorScheme of ["light", "dark"])
        for (const width of [390, 1440]) {
          const { context, page } = await open({ width, colorScheme });
          try {
            await page.evaluate(() => document.fonts.ready);
            // Evaluated, not added as a tag: the page's policy refuses an inline script, as it should.
            await page.evaluate(AXE);
            const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`));
            problems.push(...v.map((p) => `${colorScheme} ${width}: ${p}`));
            const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            if (extra > 0) problems.push(`${colorScheme} ${width}: the page scrolls sideways by ${extra} px`);
          } finally {
            await context.close();
          }
        }
      assert.deepEqual(problems, [], "\n" + problems.join("\n"));
    });
  });
}
