// papers.test.mjs: each paper explainer page in Chrome at 320, 390 and 1440 px, light and dark, with the
// explainer started (its poster button tapped): the host page never scrolls sideways, the explainer runs
// in a frame whose sandbox is exactly allow-scripts and loads, its own document does not scroll sideways
// either (also with a wide fallback font, as on Linux), nothing logs an error (page or frame), nothing is fetched from another host, and the phone clip
// passes the device-frame check (aspect within 1%, fills the frame). The showcase's gallery links each one.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { frameProblems, launch, openContext, overflow, startPreview, THEMES, watch, WIDTHS } from "../lib/browser.mjs";

const PAPERS = join(ROOT, "src", "content", "papers");
const slugs = existsSync(PAPERS) ? readdirSync(PAPERS).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(PAPERS, f), "utf8")).slug) : [];

let server;
let browser;
const sizes = new Map();
before(async () => {
  server = await startPreview();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

describe("paper explainers, started", { concurrency: 2 }, () => {
  for (const theme of THEMES)
    for (const width of WIDTHS)
      test(`${width} px, ${theme}`, async () => {
        const { context, external } = await openContext(browser, server.url, { width, theme });
        const problems = [];
        try {
          for (const s of slugs) {
            const page = await context.newPage();
            const errors = watch(page, server.url);
            const res = await page.goto(`${server.url}/showcase/${s}`, { waitUntil: "load" });
            if (res.status() !== 200) problems.push(`/showcase/${s}: HTTP ${res.status()}`);
            const f = await frameProblems(page, sizes);
            if (f.checked < 1) problems.push(`/showcase/${s}: no phone clip frame checked`);
            problems.push(...f.problems.map((p) => `/showcase/${s}: ${p}`));
            assert.equal(await page.locator("iframe").getAttribute("sandbox"), "allow-scripts");
            await page.locator("[data-ex-start]").click();
            const frame = await (await page.waitForSelector("iframe:not([hidden])")).contentFrame();
            await frame.waitForLoadState("load");
            await page.waitForTimeout(1500);
            const inner = await frame.evaluate(async () => {
              const el = document.documentElement;
              for (let y = 0; y < el.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
              scrollTo(0, 0);
              return { extra: el.scrollWidth - el.clientWidth, height: el.scrollHeight, origin: String(self.origin) };
            });
            if (inner.extra > 0) problems.push(`/showcase/${s}: the explainer scrolls sideways by ${inner.extra} px inside its frame`);
            // The same with a wide sans-serif forced on every element: Linux (CI) falls back to wider fonts than a
            // Mac, and an unbreakable word that fits here can push the page sideways there (2026-11-30).
            const wide = await frame.evaluate(async () => {
              const st = document.createElement("style");
              st.textContent = '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }';
              document.head.append(st);
              await new Promise((r) => setTimeout(r, 200));
              const el = document.documentElement;
              const extra = el.scrollWidth - el.clientWidth;
              st.remove();
              return extra;
            });
            if (wide > 0) problems.push(`/showcase/${s}: with a wide font (Verdana or DejaVu Sans) the explainer scrolls sideways by ${wide} px inside its frame`);
            if (inner.height < 3000) problems.push(`/showcase/${s}: the explainer is only ${inner.height} px tall: did it load?`);
            if (inner.origin !== "null") problems.push(`/showcase/${s}: the explainer runs with origin ${inner.origin}, want an opaque one`);
            const o = await overflow(page);
            if (o.extra > 0) problems.push(`/showcase/${s}: scrolls sideways by ${o.extra} px: ${o.out.join(", ")}`);
            problems.push(...errors.map((e) => `/showcase/${s}: ${e}`));
            await page.close();
          }
        } finally {
          await context.close();
        }
        problems.push(...[...new Set(external)].map((u) => `loads from another host: ${u}`));
        assert.deepEqual(problems, [], "\n" + problems.join("\n"));
      });
});

test("opened at the top level, an explainer leaves for its showcase page before its scripts run", async () => {
  const { context } = await openContext(browser, server.url, { width: 390 });
  try {
    const page = await context.newPage();
    const s = slugs[0];
    await page.goto(`${server.url}/showcase/${s}/explainer.htm`);
    await page.waitForURL(`${server.url}/showcase/${s}`);
    assert.equal(new URL(page.url()).pathname, `/showcase/${s}`);
  } finally {
    await context.close();
  }
});
