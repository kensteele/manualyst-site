// a11y.test.mjs: every built page in Chrome at 390 and 1440 px, light and dark, against `astro preview` of the
// production build: axe-core (its default rules, best practices included) finds nothing, every control outside
// running text has a target of at least 24 by 24 px (WCAG 2.5.8; a hit area drawn by padding or a pseudo-element
// counts, measured with elementFromPoint), and every <summary> shows a marker, so a closed details reads as
// something that opens. Lighthouse runs axe too, but only on four pages: the docs' code comments (3.04:1), the
// showcase cards' names and two scrollable boxes no keyboard could reach were on pages it never visits.
// Negatives inject each defect into a real page and must be caught.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";
import { launch, openContext, scrollThrough, startPreview, THEMES } from "../lib/browser.mjs";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const PATHS = pages(join(ROOT, "dist")).map((p) => p.path);
const WIDTHS = [390, 1440];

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

/** axe's violations on the page, one line per rule with up to three of its nodes. */
async function axeProblems(page) {
  if (!(await page.evaluate(() => "axe" in window))) await page.addScriptTag({ content: AXE });
  const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((x) => ({ id: x.id, nodes: x.nodes.map((n) => `${n.target.join(" ")}: ${(n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? ""}`) })));
  return v.map((x) => `axe ${x.id} x${x.nodes.length}: ${x.nodes.slice(0, 3).join(" | ")}`);
}

/** Controls outside running text smaller than 24 px, and summaries without a marker. */
function controlProblems(page) {
  return page.evaluate(async () => {
    const out = [];
    const TEXT = "p, li, td, th, dd, figcaption, blockquote";
    const label = (el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
    // How far from the centre a point still hits the control, along one axis (padding and pseudo-elements count).
    const reach = (el, r, axis) => {
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let d = 0;
      for (let s = 1; s <= 12; s++) {
        const at = (k) => (axis === "y" ? document.elementFromPoint(cx, cy + k * s) : document.elementFromPoint(cx + k * s, cy));
        const a = at(1);
        const b = at(-1);
        if (!a || !b || !el.contains(a) || !el.contains(b)) break;
        d = s;
      }
      return d * 2;
    };
    for (const el of document.querySelectorAll("a[href], button, summary, [role=button], [role=tab]")) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || el.closest("[hidden], [aria-hidden=true], .visually-hidden, .skip")) continue;
      if (cs.display.startsWith("inline") && el.parentElement?.closest(TEXT)) continue;
      let r = el.getBoundingClientRect();
      if (!r.width || !r.height || (r.width >= 24 && r.height >= 24)) continue;
      el.scrollIntoView({ block: "center", inline: "center" });
      await new Promise((ok) => requestAnimationFrame(() => ok()));
      r = el.getBoundingClientRect();
      const h = r.height >= 24 ? r.height : Math.max(r.height, reach(el, r, "y"));
      const w = r.width >= 24 ? r.width : Math.max(r.width, reach(el, r, "x"));
      if (h < 24 || w < 24) out.push(`${label(el)} has a ${Math.round(w)} x ${Math.round(h)} px target, under 24 px`);
    }
    for (const s of document.querySelectorAll("summary")) {
      const own = getComputedStyle(s).display === "list-item" && getComputedStyle(s, "::marker").content !== "none";
      // A drawn marker: a pseudo-element with text, or an empty one given a border or a background to draw with.
      const drawn = ["::before", "::after"].some((p) => {
        const cs = getComputedStyle(s, p);
        if (["none", "normal"].includes(cs.content)) return false;
        if (cs.content !== '""') return true;
        const border = ["Top", "Right", "Bottom", "Left"].some((side) => parseFloat(cs[`border${side}Width`]) > 0);
        return border || cs.backgroundImage !== "none";
      });
      if (!own && !drawn) out.push(`${label(s)} shows no marker that it opens`);
    }
    window.scrollTo(0, 0);
    return out;
  });
}

async function openPage(context, path) {
  const page = await context.newPage();
  // The Report form shows only for an address with a share's id in its fragment.
  const url = server.url + (path === "/404" ? "/no-such-page-for-the-404-test" : path === "/download/mac" ? "/download/mac?nostart" : path === "/report" ? "/report#q7Xb2LmN9pRtVw3yZa1cEf" : path);
  await page.goto(url, { waitUntil: "load" });
  if (path === "/report") await page.waitForSelector("[data-report-form]:not([hidden])");
  await page.evaluate(() => document.fonts.ready);
  // The reveal on scroll fades blocks in; axe measures contrast, so every block must have finished.
  await scrollThrough(page);
  // Then wait for every finite animation and transition (a pipeline stage lighting up mid-fade measured 4.18:1).
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
  return page;
}

describe("every page", { concurrency: 2 }, () => {
  for (const theme of THEMES)
    for (const width of WIDTHS)
      test(`${width} px, ${theme}: axe finds nothing, controls have 24 px targets, summaries show a marker`, async () => {
        const { context } = await openContext(browser, server.url, { width, theme });
        const problems = [];
        try {
          for (const path of PATHS) {
            const page = await openPage(context, path);
            problems.push(...(await axeProblems(page)).map((p) => `${path}: ${p}`));
            problems.push(...(await controlProblems(page)).map((p) => `${path}: ${p}`));
            await page.close();
          }
        } finally {
          await context.close();
        }
        assert.deepEqual(problems, [], "\n" + problems.join("\n"));
      });
});

test("negatives: low contrast, an unreachable scroll box, a name that hides the label, a small control and a summary with no marker are caught", async () => {
  const { context } = await openContext(browser, server.url, { width: 390, theme: "light" });
  try {
    const page = await openPage(context, "/how-it-works");
    await page.evaluate(() => {
      const main = document.querySelector("main");
      main.insertAdjacentHTML(
        "beforeend",
        `<pre style="background:#24292e"><code><span style="color:#6a737d">// a dim comment</span></code></pre>
         <div id="neg-scroll" style="overflow-x:auto;width:100px"><p style="width:600px;margin:0">A wide line that scrolls inside its box.</p></div>
         <a id="neg-name" href="/" aria-label="Elsewhere">Showcase card title</a>
         <div><a id="neg-small" href="/" style="display:inline-block;font-size:10px;line-height:12px">x</a></div>
         <details><summary style="display:flex">Opens?</summary><p>Hidden text.</p></details>`,
      );
    });
    const problems = [...(await axeProblems(page)), ...(await controlProblems(page))];
    const has = (re) => assert.ok(problems.some((p) => re.test(p)), `expected ${re} in:\n${problems.join("\n")}`);
    has(/^axe color-contrast/);
    has(/^axe scrollable-region-focusable/);
    has(/^axe label-content-name-mismatch/);
    has(/^a "x" has a \d+ x \d+ px target, under 24 px/);
    has(/^summary "Opens\?" shows no marker/);
    await page.close();
  } finally {
    await context.close();
  }
});
