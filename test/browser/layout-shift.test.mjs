// layout-shift.test.mjs: the built /download/mac does not move after its first paint. Cloudflare Web Analytics
// measured its layout shift at CLS p75 0.22 on 2026-12-14 (every other page 0), while the page asked for a
// sign-in and drew the download once it knew the account. The open page has its links in the markup, and what
// its script adds must not push them about: the chip's link put first on an Intel Mac, which Chrome names a moment
// after the first paint (30 ms here), the service's facts when they come late, and on a phone the sentence and the
// button in place of the links, also when the script itself comes late (it is render-blocking, so the first paint
// waits for it). Chrome alone reports layout shifts, so this runs in Chrome, against the tests' stand-in for the
// service.
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { launch } from "../lib/browser.mjs";
import { device, newestRelease, UA } from "../lib/download.mjs";
import { fingerprinted } from "../lib/site.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { standIn } from "../lib/share.mjs";

const test = (name, fn) => nodeTest(name, { timeout: 120_000 }, fn);
const SCRIPT = fingerprinted(join(ROOT, "dist"), "site-download", ".js");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let browser;
let site;
before(async () => {
  site = await startSite();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.stop();
});

/**
 * Loads /download/mac at `width` as `visitor`, with the service's answer 500 ms late and the page's script
 * `scriptDelay` late, and returns { cls, shifts, done }: cls is the sum of the shifts not caused by input, as CLS
 * counts them over a short visit; done, whether the service's answer was drawn.
 */
async function visit(width, { userAgent, on }, scriptDelay) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, userAgent });
  try {
    await context.addInitScript(() => {
      window.__shifts = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ at: Math.round(e.startTime), value: e.value, moved: e.sources.map((s) => `${s.node?.nodeName}${s.node?.dataset ? Object.keys(s.node.dataset).map((k) => `[${k}]`).join("") : ""} ${s.previousRect.y}->${s.currentRect.y}`) });
      }).observe({ type: "layout-shift", buffered: true });
    });
    await device(context, on);
    await standIn(context, site.url, { api: (c) => wait(500).then(() => newestRelease(c)) });
    await context.route(site.url + SCRIPT, async (route) => {
      await wait(scriptDelay);
      return route.continue();
    });
    const page = await context.newPage();
    await page.goto(site.url + "/download/mac", { waitUntil: "load" });
    await page.waitForTimeout(1200);
    const { shifts, done } = await page.evaluate(() => ({ shifts: window.__shifts, done: document.querySelectorAll("[data-dl-sums] li").length === 2 }));
    return { cls: shifts.reduce((a, s) => a + s.value, 0), shifts, done };
  } finally {
    await context.close();
  }
}

describe("/download/mac keeps still", () => {
  const VISITORS = [
    ["an Apple silicon Mac", { userAgent: UA.mac, on: {} }, [390, 768, 1280]],
    ["an Intel Mac", { userAgent: UA.mac, on: { architecture: "x86", architectureDelay: 30 } }, [320, 390, 768, 1280]],
    ["a phone", { userAgent: UA.iPhone, on: { touch: 5, architecture: null, share: "works" } }, [320, 390]],
    ["an iPad", { userAgent: UA.iPad, on: { touch: 5, architecture: null, share: "works" } }, [820]],
  ];
  for (const [who, visitor, widths] of VISITORS)
    for (const width of widths)
      for (const scriptDelay of [0, 600])
        test(`on ${who} at ${width} px nothing moves once it is painted${scriptDelay ? ", with the script late" : ""}`, async () => {
          const v = await visit(width, visitor, scriptDelay);
          assert.ok(v.done, "the service's answer was never drawn, so nothing was measured");
          assert.ok(v.cls < 0.01, `CLS ${v.cls.toFixed(4)}: ${JSON.stringify(v.shifts)}`);
        });
});
