// download.test.mjs: the built /download/mac page in Chrome, with GitHub's release API answered by the
// fixture (test/fixtures/release.mjs): it offers the arm64 and x64 .dmg files of the release, starts the one
// for this Mac's chip on a Mac, and falls back to the release page when the API fails. Nothing is downloaded:
// a .dmg request gets an empty 204.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, openContext, startPreview, watch } from "../lib/browser.mjs";
import { release } from "../fixtures/release.mjs";

const dmg = (arch) => release.assets.find((a) => a.name.endsWith(`${arch}.dmg`)).browser_download_url;
const MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const LINUX_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

let server;
let browser;
before(async () => {
  server = await startPreview();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

const links = (page) => page.evaluate(() => ({ primary: document.querySelector("[data-primary]").href, other: document.querySelector("[data-other]").href, meta: document.querySelector("[data-meta]").textContent, status: document.querySelector("[data-status]").textContent }));

test("on another computer it starts nothing and offers both builds of the latest release", async () => {
  const { context, external, downloads } = await openContext(browser, server.url, { userAgent: LINUX_UA });
  try {
    const page = await context.newPage();
    const errors = watch(page, server.url);
    await page.goto(server.url + "/download/mac", { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector("[data-meta]").textContent !== "");
    const l = await links(page);
    assert.deepEqual(new Set([l.primary, l.other]), new Set([dmg("arm64"), dmg("x64")]));
    assert.match(l.meta, /^Version 0\.1\.0, \d+ MB, released /);
    assert.match(l.status, /Manualyst is a Mac app/);
    assert.deepEqual(downloads, []);
    assert.deepEqual([...errors, ...external], []);
  } finally {
    await context.close();
  }
});

test("on a Mac it starts the download for this Mac's chip and offers the other one", async () => {
  const { context, downloads } = await openContext(browser, server.url, { userAgent: MAC_UA });
  try {
    const page = await context.newPage();
    const started = page.waitForRequest((r) => r.url().endsWith(".dmg"));
    await page.goto(server.url + "/download/mac", { waitUntil: "domcontentloaded" });
    await started;
    await page.waitForFunction(() => document.querySelector("[data-meta]").textContent !== "");
    const l = await links(page);
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0], l.primary, "it started a different build than it names");
    assert.deepEqual(new Set([l.primary, l.other]), new Set([dmg("arm64"), dmg("x64")]));
    assert.match(l.status, /should start in a moment/);
  } finally {
    await context.close();
  }
});

test("when GitHub's API fails, both buttons lead to the release page", async () => {
  const { context } = await openContext(browser, server.url, { userAgent: LINUX_UA, api: (route) => route.fulfill({ status: 503, body: "" }) });
  try {
    const page = await context.newPage();
    await page.goto(server.url + "/download/mac", { waitUntil: "load" });
    await page.waitForFunction(() => /release page/.test(document.querySelector("[data-status]").textContent));
    const l = await links(page);
    const latest = "https://github.com/kensteele/manualyst-releases/releases/latest";
    assert.equal(l.primary, latest);
    assert.equal(l.other, latest);
  } finally {
    await context.close();
  }
});
