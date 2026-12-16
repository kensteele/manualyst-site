// layout-shift.test.mjs: the built /download/mac does not move after its first paint. Cloudflare Web Analytics
// measured its layout shift at CLS p75 0.22 on 2026-12-14 (every other page 0), while the page asked for a
// sign-in and drew the download once it knew the account. The open page has its links in the markup, and what
// its script adds must not push them about. Chrome alone reports layout shifts, so this runs in Chrome,
// against the tests' stand-in for the service.
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch } from "../lib/browser.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { standIn } from "../lib/share.mjs";

const test = (name, fn) => nodeTest(name, { timeout: 120_000 }, fn);
const MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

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
 * Loads /download/mac at `width` and returns { cls, shifts }: cls is the sum of the shifts not caused by input,
 * as CLS counts them over a short visit.
 */
async function visit(width) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, userAgent: MAC_UA });
  try {
    await context.addInitScript(() => {
      window.__shifts = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ at: Math.round(e.startTime), value: e.value, moved: e.sources.map((s) => `${s.node?.nodeName}${s.node?.dataset ? Object.keys(s.node.dataset).map((k) => `[${k}]`).join("") : ""} ${s.previousRect.y}->${s.currentRect.y}`) });
      }).observe({ type: "layout-shift", buffered: true });
    });
    await standIn(context, site.url);
    const page = await context.newPage();
    await page.goto(site.url + "/download/mac", { waitUntil: "load" });
    await page.waitForTimeout(1200);
    const shifts = await page.evaluate(() => window.__shifts);
    return { cls: shifts.reduce((a, s) => a + s.value, 0), shifts };
  } finally {
    await context.close();
  }
}

describe("/download/mac keeps still", () => {
  for (const width of [390, 768, 1280]) {
    test(`at ${width} px nothing moves once it is painted`, async () => {
      const v = await visit(width);
      assert.ok(v.cls < 0.01, `CLS ${v.cls.toFixed(4)}: ${JSON.stringify(v.shifts)}`);
    });
  }
});
