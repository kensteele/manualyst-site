// motion.mjs: what the motion tests share. The reveal on scroll (Base.astro, `data-reveal`) may only hide a
// block that starts below the first screen, must end with every block shown, must show everything at once
// with reduced motion or without JavaScript, and must never shift the layout. These helpers run in the page
// and report what breaks each rule; test/browser/motion.test.mjs uses them on the real pages and on mutated
// copies that must fail.

/**
 * Init script: sums every layout shift not caused by input (CLS's raw material), with what moved (a text node is
 * named by its parent). `resetShift` starts the sum again once the page and its fonts have loaded.
 */
export const CLS_INIT = () => {
  window.__shift = { total: 0, entries: [] };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__shift.total += e.value;
        const name = (n) => `${n.tagName.toLowerCase()}${n.classList.length ? "." + [...n.classList].join(".") : ""}`;
        const what = (e.sources || []).map((s) => (!s.node ? "?" : s.node.nodeType === 1 ? name(s.node) : s.node.parentElement ? `text in ${name(s.node.parentElement)} "${(s.node.textContent || "").trim().slice(0, 20)}"` : "text"));
        window.__shift.entries.push(`${e.value.toFixed(4)} at ${Math.round(e.startTime)} ms: ${what.join(", ")}`);
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {}
};

/**
 * Starts the layout-shift sum again once the page has loaded and every font face it declares has arrived. A font
 * that arrives late swaps in and reflows the text (font-display: swap): about 0.035 on the home page at 390 px with
 * the fonts held back 2.5 s, with or without motion, and a slow CI runner showed small shifts that way. That is the
 * load's business (Lighthouse's CLS budget, with the Latin files preloaded); this sum is about the motion. The
 * case where the two meet (a late font while blocks rise) has its own test in motion.test.mjs.
 */
export const resetShift = (page) =>
  page.evaluate(async () => {
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (window.__shift) window.__shift = { total: 0, entries: [] };
  });

/** The layout shift summed so far: { total, entries }. */
export const layoutShift = (page) => page.evaluate(() => window.__shift ?? { total: NaN, entries: ["no observer"] });

const describe = () => {
  window.__describe = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : "";
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${el.tagName.toLowerCase()}${id}${cls} "${text}"`;
  };
};

/** Blocks marked data-reveal that are not fully shown: opacity under 1, a transform, or still waiting. */
export async function hiddenBlocks(page) {
  await page.evaluate(describe);
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-reveal]")]
      .map((el) => {
        const cs = getComputedStyle(el);
        const why = [];
        if (parseFloat(cs.opacity) < 0.999) why.push(`opacity ${cs.opacity}`);
        if (cs.transform !== "none" && cs.transform !== "matrix(1, 0, 0, 1, 0, 0)") why.push(`transform ${cs.transform}`);
        if (cs.visibility === "hidden") why.push("visibility hidden");
        return why.length ? `${window.__describe(el)}: ${why.join(", ")}` : null;
      })
      .filter(Boolean),
  );
}

/** Blocks inside the first screen that are hidden at load (they would flash, or hide the hero). */
export async function firstScreenHidden(page) {
  await page.evaluate(describe);
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-reveal], .rv-wait")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight && r.width > 0 && (el.classList.contains("rv-wait") || parseFloat(getComputedStyle(el).opacity) < 0.999);
      })
      .map((el) => window.__describe(el)),
  );
}

/** Scrolls down in small steps (as a visitor would) and waits until every reveal has run its course. */
export async function scrollAndSettle(page) {
  await page.evaluate(async () => {
    const step = Math.max(160, Math.floor(innerHeight * 0.5));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 80));
    }
    scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 120));
  });
  // Every block that waited has been revealed and its transitions (and the count-ups) are over.
  await page.waitForFunction(
    () => {
      const waiting = [...document.querySelectorAll(".rv-wait")];
      if (waiting.some((el) => !el.classList.contains("rv-in"))) return false;
      if (document.querySelector("[data-counting]")) return false;
      return waiting.every((el) => [el, ...el.querySelectorAll("*")].every((n) => n.getAnimations().every((a) => a.playState !== "running")));
    },
    null,
    { timeout: 8000, polling: 100 },
  );
}

/** Count-ups whose text is not the final number (with reduced motion, without JS, or after they ran). */
export const unfinishedCounts = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-count-to]")].filter((el) => el.textContent.trim() !== el.dataset.countTo).map((el) => `${el.textContent.trim()} (want ${el.dataset.countTo})`),
  );
