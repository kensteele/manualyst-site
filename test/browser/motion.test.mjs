// motion.test.mjs: the site's motion (README, Design decisions, "Motion") against the production build in
// Chrome. On the pages that move: nothing shifts the layout while the page scrolls and animates (layout-shift
// entries summed, as CLS is, from the loaded page on; the load itself is Lighthouse's CLS budget), nothing in the first screen is hidden at load, every block that waits for the
// scroll ends fully shown, and the count-ups end at their numbers. With reduced motion, and without
// JavaScript, every block is shown at once, without scrolling. The Docling pipeline renders its stages. Each
// rule also has a negative: a mutated page that the same check must fail. Saves screenshots of the home hero
// and the newest post in test-results/screenshots/.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { launch, SCREENSHOT_DIR, startPreview, watch } from "../lib/browser.mjs";
import { CLS_INIT, firstScreenHidden, hiddenBlocks, layoutShift, resetShift, scrollAndSettle, unfinishedCounts } from "../lib/motion.mjs";

// The pages with motion, and how many blocks each reveals on scroll at least (so a lost attribute fails).
const PAGES = { "/": 12, "/how-it-works": 6, "/compare/notebooklm": 3, "/blog": 1, "/blog/docling-mlx-whisper": 0 };
const WIDTHS = [390, 1440];
const list = (xs) => "\n" + xs.join("\n");

let server;
let browser;
before(async () => {
  server = await startPreview();
  browser = await launch();
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

const context = (width, extra = {}) =>
  browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, colorScheme: "light", deviceScaleFactor: 1, ...extra });

async function open(ctx, path) {
  const page = await ctx.newPage();
  const errors = watch(page, server.url);
  await page.goto(server.url + path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  return { page, errors };
}

describe("with motion", { concurrency: 2 }, () => {
  for (const width of WIDTHS)
    test(`${width} px: no layout shift while scrolling, nothing hidden in the first screen, every block shown after scrolling`, async () => {
      const ctx = await context(width);
      await ctx.addInitScript(CLS_INIT);
      const problems = [];
      try {
        for (const [path, min] of Object.entries(PAGES)) {
          const { page, errors } = await open(ctx, path);
          const count = await page.locator("[data-reveal]").count();
          if (count < min) problems.push(`${path}: ${count} blocks marked data-reveal, expected at least ${min}`);
          problems.push(...(await firstScreenHidden(page)).map((d) => `${path}: hidden in the first screen at load: ${d}`));
          await resetShift(page);
          // The reveal really runs: on a page with blocks below the first screen, some of them wait.
          if (min >= 6 && (await page.locator(".rv-wait").count()) === 0) problems.push(`${path}: no block waits for the scroll (the reveal script did not run)`);
          await scrollAndSettle(page);
          problems.push(...(await hiddenBlocks(page)).map((d) => `${path}: not shown after scrolling: ${d}`));
          problems.push(...(await unfinishedCounts(page)).map((d) => `${path}: a count-up ended at ${d}`));
          const shift = await layoutShift(page);
          if (!(shift.total === 0)) problems.push(`${path}: layout shift ${shift.total}:${list(shift.entries)}`);
          if (path === "/") {
            await page.evaluate(() => scrollTo(0, 0));
            await page.waitForTimeout(150);
            await page.screenshot({ path: join(SCREENSHOT_DIR, `hero-${width}-light.png`) });
          }
          if (path === "/blog/docling-mlx-whisper") {
            // From the top, so the sticky header is drawn at the top of the full-page capture.
            await page.evaluate(() => scrollTo(0, 0));
            await page.waitForTimeout(150);
            await page.screenshot({ path: join(SCREENSHOT_DIR, `post-docling-mlx-whisper-${width}-light.png`), fullPage: true });
          }
          problems.push(...errors.map((e) => `${path}: ${e}`));
          await page.close();
        }
      } finally {
        await ctx.close();
      }
      assert.deepEqual(problems, [], list(problems));
    });
});

for (const [name, extra] of [
  ["with reduced motion", { reducedMotion: "reduce" }],
  ["without JavaScript", { javaScriptEnabled: false }],
])
  test(`${name}, every block is shown at once and every count is final, without scrolling`, async () => {
    const problems = [];
    for (const width of WIDTHS) {
      const ctx = await context(width, extra);
      try {
        for (const path of Object.keys(PAGES)) {
          const { page } = await open(ctx, path);
          problems.push(...(await hiddenBlocks(page)).map((d) => `${width} ${path}: ${d}`));
          problems.push(...(await unfinishedCounts(page)).map((d) => `${width} ${path}: count shows ${d}`));
          const stages = await page.locator(".pipeline-stage").evaluateAll((els) => els.filter((e) => parseFloat(getComputedStyle(e).opacity) < 0.999).length);
          if (stages) problems.push(`${width} ${path}: ${stages} pipeline stages not fully shown`);
          await page.close();
        }
      } finally {
        await ctx.close();
      }
    }
    assert.deepEqual(problems, [], list(problems));
  });

test("the Docling pipeline shows its stages in order, stacked on a phone and in a row on a wide screen", async () => {
  for (const width of [320, 390, 1440]) {
    const ctx = await context(width);
    try {
      const { page, errors } = await open(ctx, "/how-it-works");
      await page.locator("#docling").scrollIntoViewIfNeeded();
      await scrollAndSettle(page);
      const boxes = await page.locator(".pipeline-stage").evaluateAll((els) => els.map((e) => ({ ...e.getBoundingClientRect().toJSON(), text: e.textContent.trim() })));
      assert.ok(boxes.length >= 5, `${width}: ${boxes.length} stages`);
      for (const b of boxes) assert.ok(b.width > 60 && b.height > 30 && b.text.length > 10, `${width}: a stage is empty or collapsed: ${JSON.stringify(b)}`);
      for (let i = 1; i < boxes.length; i++) {
        if (width < 600) assert.ok(boxes[i].top >= boxes[i - 1].bottom - 1, `${width}: stage ${i + 1} is not below stage ${i}`);
        else assert.ok(boxes[i].left >= boxes[i - 1].right - 1 || boxes[i].top >= boxes[i - 1].bottom - 1, `${width}: stage ${i + 1} overlaps stage ${i}`);
      }
      if (width >= 1440) assert.ok(boxes.every((b) => Math.abs(b.top - boxes[0].top) < 2), "1440: the stages are not in one row");
      assert.deepEqual(errors, []);
    } finally {
      await ctx.close();
    }
  }
});

test("the Check sources meters start counting only once they are on screen", async () => {
  for (const width of WIDTHS) {
    const ctx = await context(width);
    try {
      const { page } = await open(ctx, "/");
      // Scroll in 40 px steps, as a visitor would, and note where the meters are when the first count starts.
      const at = await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 40) {
          scrollTo(0, y);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          if (document.querySelector("[data-counting]")) {
            const m = document.querySelector(".meters").getBoundingClientRect();
            return { top: m.top, bottom: m.bottom, vh: innerHeight };
          }
        }
        return null;
      });
      assert.ok(at, `${width}: the meters never started counting`);
      assert.ok(at.top < at.vh && at.bottom > 0, `${width}: the count started with the meters off screen (top ${Math.round(at.top)}, viewport ${at.vh})`);
    } finally {
      await ctx.close();
    }
  }
});

test("a late font: scrolling with motion shifts the layout no more than with reduced motion", async () => {
  // The fonts held back 2.5 s and the home page scrolled in steps meanwhile, so the swap lands mid-scroll. A late
  // font reflows text whatever moves (about 0.035 at 390 px, before the motion too); a block rising at that
  // moment added its transform to the shift (0.125) until the reveal waited for the load event and the fonts.
  const run = async (reducedMotion) => {
    const ctx = await context(390, { reducedMotion });
    await ctx.addInitScript(CLS_INIT);
    await ctx.route("**/*.woff2", async (route) => {
      await new Promise((r) => setTimeout(r, 2500));
      await route.continue();
    });
    try {
      const page = await ctx.newPage();
      await page.goto(server.url + "/", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(300);
      await page.evaluate(async () => {
        const step = Math.floor(innerHeight * 0.5);
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 80));
        }
        scrollTo(0, document.documentElement.scrollHeight);
      });
      await page.waitForTimeout(3000);
      return await layoutShift(page);
    } finally {
      await ctx.close();
    }
  };
  const still = await run("reduce");
  const moving = await run("no-preference");
  assert.ok(moving.total <= still.total + 0.001, `with motion ${moving.total.toFixed(4)}, with reduced motion ${still.total.toFixed(4)}:${list(moving.entries)}`);
});

describe("negatives: each check fails on the defect it is for", () => {
  test("a block left hidden with reduced motion is caught", async () => {
    const ctx = await context(390, { reducedMotion: "reduce" });
    try {
      const { page } = await open(ctx, "/");
      await page.addStyleTag({ content: "[data-reveal] { opacity: 0 !important; }" });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const hidden = await hiddenBlocks(page);
      assert.ok(hidden.length >= PAGES["/"], `only ${hidden.length} caught`);
      await page.evaluate(() => { const b = document.querySelector("[data-count-to]"); if (b) b.textContent = "0"; });
      assert.ok((await unfinishedCounts(page)).length >= 1, "an unfinished count-up was not caught");
    } finally {
      await ctx.close();
    }
  });

  test("a block hidden in the first screen is caught", async () => {
    const ctx = await context(1440);
    try {
      const { page } = await open(ctx, "/");
      await page.evaluate(() => document.querySelector(".hero .lede").setAttribute("data-reveal", ""));
      await page.evaluate(() => document.querySelector(".hero .lede").classList.add("rv-wait"));
      const flash = await firstScreenHidden(page);
      assert.ok(flash.some((d) => d.includes("lede")), list(flash));
    } finally {
      await ctx.close();
    }
  });

  test("an animation that shifts the layout is caught", async () => {
    const ctx = await context(390);
    await ctx.addInitScript(CLS_INIT);
    try {
      const { page } = await open(ctx, "/");
      await page.evaluate(() => new Promise((r) => {
        const d = document.createElement("div");
        d.style.height = "120px";
        document.querySelector("main").prepend(d);
        setTimeout(r, 300);
      }));
      const shift = await layoutShift(page);
      assert.ok(shift.total > 0, "a 120 px block pushed in at the top was not measured as a shift");
    } finally {
      await ctx.close();
    }
  });
});
