// lighthouse.mjs: `npm run test:lighthouse`. Lighthouse CI (@lhci/cli) on the local production build, served by
// `astro preview` on a free port: home, /compare, /compare/notebooklm, /how-it-works and the newest post, three runs each, on desktop
// and on mobile (Lighthouse's default phone with simulated throttling). The budgets are below (BUDGETS); a
// page fails when its median run misses one. Reports go to test-results/lighthouse/<desktop|mobile>/ (HTML
// and JSON, uploaded by CI as an artifact; never to a public server) with a summary of the scores in
// test-results/lighthouse/summary.md. `--no-build` reuses dist/ from an earlier step.
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { buildSite, ROOT } from "../test/lib/build.mjs";
import { startPreview } from "../test/lib/browser.mjs";

export const PAGES = ["/", "/compare", "/compare/notebooklm", "/how-it-works", "/blog/release-0-1-11", "/showcase", ...["purcell-swimmer", "oscillator-attention", "bee-code", "heat-walks", "patent-self-update", "patent-widget-profiles"].map((s) => `/showcase/${s}`)];
export const RUNS = 3;
// Change these only on purpose (README, Testing): a lower budget needs the owner's OK.
export const BUDGETS = {
  desktop: { performance: 0.99, accessibility: 1, "best-practices": 1, seo: 1, cls: 0 },
  mobile: { performance: 0.95, accessibility: 1, "best-practices": 1, seo: 1, cls: 0 },
};
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const OUT = join(ROOT, "test-results", "lighthouse");
const LHCI = join(ROOT, "node_modules", "@lhci", "cli", "src", "cli.js");
const WORK = join(ROOT, ".lighthouseci");

function lhci(args) {
  const r = spawnSync(process.execPath, [LHCI, ...args], { cwd: ROOT, stdio: "inherit" });
  return r.status ?? 1;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

if (!process.argv.includes("--no-build")) {
  const r = buildSite();
  if (!r.ok) {
    console.error(`${r.step} failed:\n${r.out}`);
    process.exit(1);
  }
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const server = await startPreview();
const rows = [];
let failed = false;
try {
  for (const form of ["desktop", "mobile"]) {
    rmSync(WORK, { recursive: true, force: true });
    const b = BUDGETS[form];
    const rc = join(OUT, `lighthouserc.${form}.json`);
    writeFileSync(
      rc,
      JSON.stringify(
        {
          ci: {
            collect: {
              url: PAGES.map((p) => server.url + p),
              numberOfRuns: RUNS,
              settings: { ...(form === "desktop" ? { preset: "desktop" } : {}), chromeFlags: "--headless=new" },
            },
            assert: {
              assertions: {
                ...Object.fromEntries(CATEGORIES.map((c) => [`categories:${c}`, ["error", { minScore: b[c], aggregationMethod: "median-run" }]])),
                "cumulative-layout-shift": ["error", { maxNumericValue: b.cls, aggregationMethod: "median-run" }],
              },
            },
            upload: { target: "filesystem", outputDir: join(OUT, form) },
          },
        },
        null,
        2,
      ),
    );
    console.log(`\nLighthouse, ${form}: ${PAGES.join(", ")}, ${RUNS} runs each`);
    if (lhci(["collect", `--config=${rc}`]) !== 0) {
      failed = true;
      continue;
    }
    const assertStatus = lhci(["assert", `--config=${rc}`]);
    if (assertStatus !== 0) failed = true;
    lhci(["upload", `--config=${rc}`]);
    // The scores, from the reports collect wrote: the median of the runs per page.
    const lhrs = readdirSync(WORK).filter((f) => /^lhr-.*\.json$/.test(f)).map((f) => JSON.parse(readFileSync(join(WORK, f), "utf8")));
    for (const p of PAGES) {
      const runs = lhrs.filter((l) => new URL(l.requestedUrl).pathname === p);
      const score = (c) => Math.round(median(runs.map((l) => l.categories[c].score)) * 100);
      const perf = runs.map((l) => Math.round(l.categories.performance.score * 100));
      rows.push({
        form,
        page: p,
        ...Object.fromEntries(CATEGORIES.map((c) => [c, score(c)])),
        perfRuns: perf.join(", "),
        cls: median(runs.map((l) => l.audits["cumulative-layout-shift"].numericValue)),
        lcp: median(runs.map((l) => l.audits["largest-contentful-paint"].numericValue)) / 1000,
        tbt: median(runs.map((l) => l.audits["total-blocking-time"].numericValue)),
      });
    }
  }
} finally {
  await server.stop();
  rmSync(WORK, { recursive: true, force: true });
}

const table = [
  `Lighthouse ${rows.length ? "" : "(no results) "}on the local production build, median of ${RUNS} runs. Budgets: performance ${BUDGETS.desktop.performance * 100} desktop and ${BUDGETS.mobile.performance * 100} mobile, accessibility, best practices and SEO 100, CLS 0.`,
  "",
  "| Page | Form | Performance (runs) | Accessibility | Best practices | SEO | CLS | LCP | TBT |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => `| \`${r.page}\` | ${r.form} | ${r.performance} (${r.perfRuns}) | ${r.accessibility} | ${r["best-practices"]} | ${r.seo} | ${r.cls} | ${r.lcp.toFixed(1)} s | ${Math.round(r.tbt)} ms |`),
  "",
  failed ? "**A budget was missed** (see the assert output above)." : "Every budget held.",
].join("\n");
writeFileSync(join(OUT, "summary.md"), table + "\n");
console.log("\n" + table);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Lighthouse\n\n${table}\n`);
process.exit(failed ? 1 : 0);
