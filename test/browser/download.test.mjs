// download.test.mjs: the built /download/mac page in real browsers, served the way vercel.json says
// (test/lib/vercel-serve.mjs), so the page runs under the policy the live site gives it. dist/ is built with
// PUBLIC_DOWNLOADS=open, as the live site is. In Chromium, Firefox and WebKit, against a stand-in for the
// service inside the browser (test/lib/share.mjs), on a device each test names (`device`, test/lib/download.mjs):
// - without JavaScript, on a Mac and on a phone, both links are there and work;
// - with it, the link for this Mac's chip is first, a click asks the service for exactly that link's address with
//   no token, and the version, the date, the sizes and the checksums are the service's;
// - when the read of the newest release fails, never ends or lacks a chip's file, the page is as it was built;
// - a phone, an iPad and a computer that is no Mac get one sentence, one button that sends the page's address
//   to the Mac, and the links in a closed part.
// No download starts by itself, and nothing is asked of any other host. axe finds nothing. An engine whose
// Playwright build is not installed is skipped by name (and fails in CI).
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { ARM_ONLY, device, downloadPage, LATEST, LATEST_PATH, newestRelease, publicRefusal, UA } from "../lib/download.mjs";
import { fingerprinted } from "../lib/site.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { engines, eventually, missingEngine, standIn } from "../lib/share.mjs";

// A deadline per test, so a page that never reaches its state fails instead of waiting for ever.
const test = (name, a, b) => nodeTest(name, { timeout: 90_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const BUILT = downloadPage(join(ROOT, "dist"));
const SCRIPT = fingerprinted(join(ROOT, "dist"), "site-download", ".js");
const NAMES = { arm64: "Download for Mac (Apple silicon)", x64: "Download for Mac (Intel)" };
const PHONE = "Manualyst is a Mac app. Open manualyst.com/download/mac on your Mac.";
const PAGE = "https://manualyst.com/download/mac";
const dmg = (arch) => LATEST.files.find((f) => f.name === `Manualyst-${LATEST.version}-${arch}.dmg`);

// A download answers with a file, which leaves the page where it is. So does a 204, and nothing is downloaded:
// the request is what the tests look at.
const file = (c) => (c.method === "GET" && c.path.startsWith("/public/download/") ? { status: 204, body: "" } : undefined);
/** The service with another answer to the read. */
const answering = (answer) => (c) => (c.path === LATEST_PATH ? answer() : file(c));
const jsonAnswer = (status, body) => () => ({ status, contentType: "application/json; charset=utf-8", body: JSON.stringify(body) });
const htmlAnswer = (status) => () => ({ status, contentType: "text/html; charset=utf-8", body: "<!DOCTYPE html><title>Just a moment...</title>" });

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

    /**
     * The page in a context of its own, on an Apple silicon Mac unless `userAgent` and `on` (device's options) say
     * otherwise. Returns { context, net, page, errors, thrown }: `errors` is what the console got, `thrown` the
     * script's own exceptions, a promise nobody caught included.
     */
    async function open({ javaScriptEnabled = true, width = 1280, colorScheme = "light", userAgent = UA.mac, on = {}, api } = {}) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "en-US", timezoneId: "UTC", colorScheme, javaScriptEnabled, userAgent });
      if (javaScriptEnabled) await device(context, on);
      const net = await standIn(context, site.url, { api: api ?? ((c) => newestRelease(c) ?? file(c)) });
      const page = await context.newPage();
      const errors = [];
      const thrown = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => thrown.push(e.message));
      await page.goto(site.url + "/download/mac", { waitUntil: "load" });
      return { context, net, page, errors, thrown };
    }
    const links = (page) => page.evaluate(() => [...document.querySelectorAll("[data-dl-link]")].map((a) => [a.dataset.dlLink, a.getAttribute("href"), a.textContent, a.classList.contains("btn-primary")]));
    const link = (arch, primary) => [arch, `https://api.manualyst.com/v1/public/download/${arch}`, NAMES[arch], primary];
    const status = (page) => page.textContent("[data-dl-status]");
    const reads = (net) => net.calls.filter((c) => c.path === LATEST_PATH);
    const answered = (page) => eventually(async () => (await page.locator("[data-dl-sums] li").count()) === 2, "the checksums of the answer");

    /** Clicks both links: each asks the service for its own address once, and the page stays where it is. */
    async function bothLinksWork(page, net) {
      for (const arch of Object.keys(NAMES)) {
        const n = net.calls.length;
        await page.click(`[data-dl-link="${arch}"]`);
        await eventually(() => net.calls.length > n, `the request of the ${arch} link`);
        assert.deepEqual(net.calls.slice(n).map((c) => [c.method, c.path, c.query, c.headers.authorization]), [["GET", `/public/download/${arch}`, "", undefined]]);
        assert.equal(page.url(), site.url + "/download/mac");
      }
    }

    for (const [who, userAgent, width] of [["a Mac", UA.mac, 1280], ["a narrow window", UA.mac, 390], ["a phone", UA.iPhone, 390]])
      test(`without JavaScript, on ${who}: both links are there and work, and the service is asked nothing else`, async () => {
        const { context, net, page, errors } = await open({ javaScriptEnabled: false, userAgent, width });
        try {
          for (const [arch, name] of Object.entries(NAMES)) {
            assert.ok(await page.isVisible(`[data-dl-link="${arch}"]`), arch);
            assert.equal(await page.textContent(`[data-dl-link="${arch}"]`), name);
          }
          // What only the script may show: the part for a phone, and the closed home of its two links.
          for (const sel of ["[data-dl-phone]", "[data-dl-send]", "[data-dl-anyway]"]) assert.equal(await page.isVisible(sel), false, sel);
          await page.waitForTimeout(300);
          assert.deepEqual(net.calls, [], "something started by itself");
          await bothLinksWork(page, net);
          assert.deepEqual([...net.external, ...errors], []);
        } finally {
          await context.close();
        }
      });

    for (const width of [390, 1280])
      test(`on a Mac at ${width} px: one read with no token, no download by itself, and a click asks for that file's stable address`, async () => {
        const { context, net, page, errors, thrown } = await open({ width });
        try {
          await answered(page);
          await page.waitForTimeout(300);
          assert.deepEqual(net.calls.map((c) => [c.method, c.path, c.query, c.headers.authorization, c.body]), [["GET", LATEST_PATH, "", undefined, null]]);
          assert.deepEqual(await links(page), [link("arm64", true), link("x64", false)]);
          for (const arch of Object.keys(NAMES)) assert.ok(await page.isVisible(`[data-dl-link="${arch}"]`), arch);
          for (const sel of ["[data-dl-phone]", "[data-dl-anyway]"]) assert.equal(await page.isVisible(sel), false, sel);
          assert.equal(await status(page), "");
          await bothLinksWork(page, net);
          assert.equal(reads(net).length, 1, "a click reads the release again");
          assert.deepEqual([...net.external, ...errors, ...thrown], []);
          assert.equal(net.count.turnstile, 0);
        } finally {
          await context.close();
        }
      });

    test("the link for this Mac's chip is the filled one and stands first; Apple silicon's where the chip cannot be told", async () => {
      for (const [what, on, first] of [
        ["an Intel Mac whose browser says so", { architecture: "x86" }, "x64"],
        ["an Intel Mac by its graphics", { architecture: null, renderer: "Intel(R) Iris(TM) Plus Graphics 655" }, "x64"],
        ["Apple silicon whose browser says so", { architecture: "arm" }, "arm64"],
        ["Apple silicon by its graphics", { architecture: null, renderer: "Apple M3" }, "arm64"],
        ["a browser that hides both", { architecture: null }, "arm64"],
      ]) {
        const { context, page, errors, thrown } = await open({ on });
        try {
          await answered(page);
          const second = first === "arm64" ? "x64" : "arm64";
          assert.deepEqual(await links(page), [link(first, true), link(second, false)], what);
          // Side by side in a wide window, one above the other in a narrow one.
          for (const width of [1280, 390, 320]) {
            await page.setViewportSize({ width, height: 900 });
            const [a, b] = await Promise.all([first, second].map((arch) => page.locator(`[data-dl-link="${arch}"]`).boundingBox()));
            assert.ok(width === 1280 ? a.x < b.x && a.y === b.y : a.y < b.y && a.x === b.x, `${what} at ${width} px: not first on the page`);
            // One size, so that nothing moves when they change places after the first paint.
            assert.deepEqual([a.width, a.height].map(Math.round), [b.width, b.height].map(Math.round), `${what} at ${width} px: two sizes`);
          }
          assert.deepEqual([...errors, ...thrown], [], what);
        } finally {
          await context.close();
        }
      }
    });

    test("the version, the date, the sizes and the checksums are the service's", async () => {
      const { context, page } = await open();
      try {
        await answered(page);
        assert.match(await page.textContent("[data-dl-facts]"), /^Manualyst 0\.1\.16 for Mac, released 27 December 2026: free, for macOS 13 or later/);
        assert.equal(await page.getAttribute("[data-dl-facts] time", "datetime"), "2026-12-27");
        // Closed until someone wants them, and then both files', each with the command that checks it.
        assert.equal(await page.isVisible("[data-dl-sums] li"), false);
        await page.click("[data-dl-sums] summary");
        assert.ok(await page.isVisible("[data-dl-sums] li"));
        assert.deepEqual(await page.locator("[data-dl-sums] li").allTextContents(), [
          `Apple silicon, 117 MB. After the download, shasum -a 256 ${dmg("arm64").name} prints ${dmg("arm64").sha256}`,
          `Intel, 124 MB. After the download, shasum -a 256 ${dmg("x64").name} prints ${dmg("x64").sha256}`,
        ]);
        assert.ok(!(await page.textContent("[data-dl-sums]")).includes("No checksums to show yet"));
      } finally {
        await context.close();
      }
    });

    for (const [what, answer] of [
      ["is a 500", jsonAnswer(500, { error: "server_error", message: "Something went wrong." })],
      ["is an HTML page with a 200", htmlAnswer(200)],
      ["is an HTML page with a 403", htmlAnswer(403)],
      ["is that there is no release", jsonAnswer(publicRefusal("public.latest.none").status, publicRefusal("public.latest.none").response)],
      ["names no Intel .dmg", jsonAnswer(200, ARM_ONLY)],
      ["cannot be reached", () => ({ abort: true })],
      ["never comes", () => new Promise(() => {})],
    ])
      test(`when the answer ${what}, the page is as it was built, with both links and no error`, async () => {
        const { context, net, page, thrown } = await open({ api: answering(answer) });
        try {
          await eventually(() => reads(net).length === 1, "the read of the newest release");
          await page.waitForTimeout(300);
          // Everything of the section: its links, its static facts, its empty status line, its closed checksums.
          const [now, built] = await page.evaluate((html) => {
            const section = (doc) => doc.querySelector('[data-downloads="open"]').outerHTML;
            return [section(document), section(new DOMParser().parseFromString(html, "text/html"))];
          }, BUILT);
          assert.equal(now, built);
          assert.deepEqual(thrown, []);
          await bothLinksWork(page, net);
          assert.equal(reads(net).length, 1, "the page asks again and again");
        } finally {
          await context.close();
        }
      });

    test("a script that cannot be loaded holds nothing up: the page is painted with its two links, on a phone too", async () => {
      const context = await browser.newContext({ viewport: { width: 390, height: 900 }, userAgent: UA.iPhone });
      try {
        const net = await standIn(context, site.url, { api: file });
        let refused = 0;
        await context.route(site.url + SCRIPT, (route) => (refused++, route.abort()));
        const page = await context.newPage();
        await page.goto(site.url + "/download/mac", { waitUntil: "load" });
        await eventually(() => page.evaluate(() => performance.getEntriesByName("first-contentful-paint").length === 1), "the first paint");
        assert.equal(refused, 1);
        await bothLinksWork(page, net);
      } finally {
        await context.close();
      }
    });

    test("the links and the part for a phone are placed before the service has answered", async () => {
      const never = answering(() => new Promise(() => {}));
      const intel = await open({ on: { architecture: "x86" }, api: never });
      try {
        await eventually(() => reads(intel.net).length === 1, "the read of the newest release");
        assert.deepEqual(await links(intel.page), [link("x64", true), link("arm64", false)]);
      } finally {
        await intel.context.close();
      }
      const phone = await open({ userAgent: UA.iPhone, width: 390, on: { touch: 5, architecture: null, share: "works" }, api: never });
      try {
        assert.equal(await status(phone.page), PHONE);
        assert.ok(await phone.page.isVisible("[data-dl-send]"));
      } finally {
        await phone.context.close();
      }
    });

    for (const [who, userAgent, touch, width] of [["an iPhone", UA.iPhone, 5, 390], ["an Android phone", UA.android, 5, 390], ["an iPad that says it is a Macintosh", UA.iPad, 5, 820], ["a Windows computer", UA.windows, 0, 1280]])
      test(`on ${who}: the sentence, one button that shares the page, and the links in a closed part`, async () => {
        const { context, net, page, errors, thrown } = await open({ userAgent, width, on: { touch, architecture: null, share: "works", clipboard: "works" } });
        try {
          await answered(page);
          assert.equal(await status(page), PHONE);
          assert.deepEqual(await page.locator('[data-downloads="open"] button:visible').allTextContents(), ["Send this page to my Mac"]);
          assert.equal(await page.textContent("[data-dl-anyway] summary"), "Download it here anyway");
          for (const arch of Object.keys(NAMES)) assert.equal(await page.isVisible(`[data-dl-link="${arch}"]`), false, `${arch} is not in the closed part`);
          await page.click("[data-dl-send]");
          // The page's own address on the live site, wherever this copy of the page is served from.
          assert.deepEqual(await page.evaluate(() => [window.__shared, window.__copied]), [[{ url: PAGE }], []]);
          assert.equal(await status(page), PHONE);
          assert.equal(reads(net).length, net.calls.length, "something else was asked of the service");
          await page.click("[data-dl-anyway] summary");
          assert.deepEqual(await links(page), [link("arm64", true), link("x64", false)]);
          await bothLinksWork(page, net);
          assert.deepEqual([...net.external, ...errors, ...thrown], []);
        } finally {
          await context.close();
        }
      });

    const onPhone = (on) => open({ userAgent: UA.iPhone, width: 390, on: { touch: 5, architecture: null, ...on } });

    test("when the script breaks on this browser, the links stay, and the newest release is still read and shown", async () => {
      const { context, net, page, errors, thrown } = await onPhone({ share: "throws" });
      try {
        await answered(page);
        assert.equal(reads(net).length, 1);
        await bothLinksWork(page, net);
        assert.deepEqual([...errors, ...thrown], []);
      } finally {
        await context.close();
      }
    });

    test("a phone with no share sheet copies the link and says so", async () => {
      const { context, page, errors, thrown } = await onPhone({ clipboard: "works" });
      try {
        assert.equal(await page.textContent("[data-dl-send]"), "Copy the link");
        await page.click("[data-dl-send]");
        await eventually(async () => (await status(page)) === `${PHONE} Copied.`, "the word that it is copied");
        assert.deepEqual(await page.evaluate(() => window.__copied), [PAGE]);
        assert.deepEqual([...errors, ...thrown], []);
      } finally {
        await context.close();
      }
    });

    test("a phone with neither a share sheet nor a clipboard has no button, and the sentence stays", async () => {
      const { context, page, errors, thrown } = await onPhone({});
      try {
        assert.equal(await status(page), PHONE);
        // .btn has a display of its own: hidden has to win over it.
        assert.equal(await page.isVisible("[data-dl-send]"), false);
        assert.ok(await page.isVisible("[data-dl-anyway] summary"));
        assert.deepEqual([...errors, ...thrown], []);
      } finally {
        await context.close();
      }
    });

    test("a share sheet closed again changes nothing; one that is refused gives way to copying, and that to the sentence", async () => {
      const closed = await onPhone({ share: "cancelled", clipboard: "works" });
      try {
        await closed.page.click("[data-dl-send]");
        await closed.page.waitForTimeout(200);
        assert.equal(await closed.page.textContent("[data-dl-send]"), "Send this page to my Mac");
        assert.equal(await status(closed.page), PHONE);
        assert.deepEqual(closed.thrown, []);
      } finally {
        await closed.context.close();
      }
      const refused = await onPhone({ share: "refused", clipboard: "refused" });
      try {
        await refused.page.click("[data-dl-send]");
        await eventually(async () => (await refused.page.textContent("[data-dl-send]")) === "Copy the link", "the button that copies");
        await refused.page.click("[data-dl-send]");
        await eventually(async () => !(await refused.page.isVisible("[data-dl-send]")), "no button that does nothing");
        assert.equal(await status(refused.page), PHONE);
        assert.deepEqual(refused.thrown, []);
      } finally {
        await refused.context.close();
      }
    });

    test("axe finds nothing, and nothing sticks out sideways, at 320, 390 and 1440 px, light and dark, on a Mac and on a phone, closed and open", { skip: engine.name !== "chromium" && "axe runs once, in Chrome" }, async () => {
      const problems = [];
      const visitors = { Mac: {}, phone: { userAgent: UA.iPhone, on: { touch: 5, architecture: null, share: "works" } } };
      for (const colorScheme of ["light", "dark"])
        for (const width of [320, 390, 1440])
          for (const [who, visitor] of Object.entries(visitors)) {
            const { context, page } = await open({ width, colorScheme, ...visitor });
            try {
              await page.evaluate(() => document.fonts.ready);
              await answered(page);
              // Evaluated, not added as a tag: the page's policy refuses an inline script, as it should.
              await page.evaluate(AXE);
              for (const state of ["closed", "open"]) {
                if (state === "open") await page.evaluate(() => document.querySelectorAll('[data-downloads="open"] details').forEach((d) => (d.open = true)));
                const where = `${colorScheme} ${width} ${who} ${state}`;
                const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`));
                problems.push(...v.map((p) => `${where}: ${p}`));
                const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                if (extra > 0) problems.push(`${where}: the page scrolls sideways by ${extra} px`);
              }
            } finally {
              await context.close();
            }
          }
      assert.deepEqual(problems, [], "\n" + problems.join("\n"));
    });
  });
}
