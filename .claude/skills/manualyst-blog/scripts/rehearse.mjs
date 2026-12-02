// rehearse.mjs: the publish rehearsal for one draft post (the manualyst-blog skill, step 5). The normal suites
// build for production, where a draft is absent, so they never look at the post itself. This builds a
// throwaway copy of the site with the post set to `draft: false`, exactly as it would go live, and runs on it:
// the version wording and source-only rules (test/lib/version.mjs; the claims rule of
// test/static/claims.test.mjs), the internal links, metadata and JSON-LD checks (test/lib/site.mjs), a real
// Chrome at 390 and 1440 px in light and dark (no sideways scroll, no console error or failed load, a
// full-page screenshot each), and Lighthouse on desktop and mobile against the budgets in
// scripts/lighthouse.mjs. Nothing in the site's own src/ or dist/ is touched.
//
//   node .claude/skills/manualyst-blog/scripts/rehearse.mjs <slug> [--no-lighthouse] [--runs N]
//
// Output: test-results/rehearsal/<slug>/ (screenshots, Lighthouse reports, summary.md). Exit 1 on any problem.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { ROOT, buildSite, copyProject } from "../../../../test/lib/build.mjs";
import { launch, openContext, overflow, scrollThrough, watch } from "../../../../test/lib/browser.mjs";
import { checkJsonLd, checkLinks, checkMeta, pages } from "../../../../test/lib/site.mjs";
import { appVersion, versionProblems } from "../../../../test/lib/version.mjs";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--") && !/^\d+$/.test(a));
const lighthouse = !args.includes("--no-lighthouse");
const runs = Number(args[args.indexOf("--runs") + 1]) || 3;
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error("usage: node .claude/skills/manualyst-blog/scripts/rehearse.mjs <slug> [--no-lighthouse] [--runs N]");
  process.exit(64);
}
const postFile = join(ROOT, "src", "content", "blog", `${slug}.md`);
if (!existsSync(postFile)) {
  console.error(`no post src/content/blog/${slug}.md`);
  process.exit(1);
}
const OUT = join(ROOT, "test-results", "rehearsal", slug);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const problems = [];
const lines = [`# Publish rehearsal: /blog/${slug}`, "", `Built ${new Date().toISOString()} in a throwaway copy with the post approved.`, ""];
const copy = copyProject();
let server;
try {
  // 1. The copy, with this post approved.
  const file = join(copy.dir, "src", "content", "blog", `${slug}.md`);
  const text = readFileSync(file, "utf8");
  if (!/^draft:\s*true\s*$/m.test(text)) console.warn(`note: ${slug} has no "draft: true" line; rehearsing it as it is`);
  writeFileSync(file, text.replace(/^draft:\s*true\s*$/m, "draft: false"));
  console.log("Building the copy for production with the post approved...");
  const built = buildSite(copy.dir);
  if (!built.ok) throw new Error(`${built.step} failed:\n${built.out.slice(-4000)}`);
  const dist = join(copy.dir, "dist");
  const path = `/blog/${slug}`;

  // 2. Static rules on the built copy: the page, and every page that lists it.
  const all = pages(dist);
  const page = all.find((p) => p.path === path);
  if (!page) throw new Error(`${path} was not built`);
  for (const p of all) problems.push(...versionProblems(p.path, p.html, appVersion()));
  // The claims rule of test/static/claims.test.mjs: a source-only feature says "source" in its block.
  const SOURCE_ONLY = /\btunnel|guest link|--no-web|terminal client|phone link/i;
  for (const el of page.root.querySelectorAll("main p, main li, main td, main dd").filter((e) => !e.querySelector("p, li"))) {
    const t = el.text.replace(/\s+/g, " ").trim();
    if (SOURCE_ONLY.test(t) && !/\bsource\b/i.test(t)) problems.push(`${path}: a source-only feature without "source": "${t.slice(0, 140)}"`);
  }
  problems.push(...checkLinks(dist).problems, ...checkMeta(dist), ...checkJsonLd(dist).problems);
  const words = (readFileSync(postFile, "utf8").split(/^---\s*$/m).slice(2).join("---").match(/\S+/g) ?? []).length;
  lines.push(`Static: version wording, source-only rule, links, metadata and JSON-LD on ${all.length} pages. Body: ${words} words.`, "");

  // 3. Chrome at 390 and 1440 px, light and dark.
  server = await preview(copy.dir);
  const browser = await launch();
  try {
    lines.push("| Width | Theme | Sideways scroll | Errors | Screenshot |", "| --- | --- | --- | --- | --- |");
    for (const width of [390, 1440]) {
      for (const theme of ["light", "dark"]) {
        const { context, external } = await openContext(browser, server.url, { width, theme });
        const tab = await context.newPage();
        const errors = watch(tab, server.url);
        await tab.goto(server.url + path, { waitUntil: "load" });
        await scrollThrough(tab);
        const o = await overflow(tab);
        const shot = join(OUT, `${slug}-${width}-${theme}.png`);
        await tab.screenshot({ path: shot, fullPage: true });
        // The first screen as a reader lands on it: a full page of a long post is too small to read.
        await tab.screenshot({ path: join(OUT, `${slug}-${width}-${theme}-top.png`) });
        if (o.extra > 0) problems.push(`${width} px ${theme}: scrolls sideways by ${o.extra} px: ${o.out.join(", ")}`);
        for (const e of errors) problems.push(`${width} px ${theme}: ${e}`);
        for (const u of external) problems.push(`${width} px ${theme}: tried to load ${u}`);
        lines.push(`| ${width} | ${theme} | ${o.extra} px | ${errors.length + external.length} | ${shot.slice(ROOT.length + 1)} |`);
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  lines.push("");

  // 4. Lighthouse on the post, desktop and mobile, against the site's budgets.
  if (lighthouse) {
    const budgets = siteBudgets();
    lines.push(`Lighthouse, median of ${runs} runs (budgets from scripts/lighthouse.mjs):`, "", "| Form | Performance | Accessibility | Best practices | SEO | CLS | LCP |", "| --- | --- | --- | --- | --- | --- | --- |");
    for (const form of ["desktop", "mobile"]) {
      const work = join(copy.dir, ".lighthouseci");
      rmSync(work, { recursive: true, force: true });
      const rc = join(OUT, `lighthouserc.${form}.json`);
      writeFileSync(rc, JSON.stringify({ ci: { collect: { url: [server.url + path], numberOfRuns: runs, settings: { ...(form === "desktop" ? { preset: "desktop" } : {}), chromeFlags: "--headless=new" } }, upload: { target: "filesystem", outputDir: join(OUT, form) } } }, null, 2));
      const lhci = (a) => spawnSync(process.execPath, [join(ROOT, "node_modules", "@lhci", "cli", "src", "cli.js"), ...a], { cwd: copy.dir, stdio: "inherit" }).status;
      if (lhci(["collect", `--config=${rc}`]) !== 0) {
        problems.push(`Lighthouse ${form}: collect failed`);
        continue;
      }
      lhci(["upload", `--config=${rc}`]);
      const lhrs = readdirSync(work).filter((f) => /^lhr-.*\.json$/.test(f)).map((f) => JSON.parse(readFileSync(join(work, f), "utf8")));
      const med = (f) => {
        const s = lhrs.map(f).sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)];
      };
      const score = (c) => med((l) => l.categories[c].score);
      const cls = med((l) => l.audits["cumulative-layout-shift"].numericValue);
      const lcp = med((l) => l.audits["largest-contentful-paint"].numericValue) / 1000;
      const b = budgets[form];
      for (const c of ["performance", "accessibility", "best-practices", "seo"]) if (score(c) < b[c]) problems.push(`Lighthouse ${form}: ${c} ${Math.round(score(c) * 100)}, budget ${b[c] * 100}`);
      if (cls > b.cls) problems.push(`Lighthouse ${form}: CLS ${cls}, budget ${b.cls}`);
      const pct = (c) => Math.round(score(c) * 100);
      lines.push(`| ${form} | ${pct("performance")} | ${pct("accessibility")} | ${pct("best-practices")} | ${pct("seo")} | ${cls.toFixed(3)} | ${lcp.toFixed(2)} s |`);
    }
    lines.push("");
  }
} catch (e) {
  problems.push(String(e.message ?? e));
} finally {
  if (server) await server.stop();
  copy.remove();
}

lines.push(problems.length ? `## ${problems.length} problem(s)\n\n${problems.map((p) => `- ${p}`).join("\n")}` : "No problems found.");
writeFileSync(join(OUT, "summary.md"), lines.join("\n") + "\n");
console.log("\n" + lines.join("\n"));
console.log(`\nWritten to ${join("test-results", "rehearsal", slug)}/`);
process.exit(problems.length ? 1 : 0);

/** BUDGETS from scripts/lighthouse.mjs, read as text (importing that script would run it). */
function siteBudgets() {
  const src = readFileSync(join(ROOT, "scripts", "lighthouse.mjs"), "utf8");
  const out = {};
  for (const form of ["desktop", "mobile"]) {
    const body = src.match(new RegExp(`${form}:\\s*\\{([^}]*)\\}`))?.[1];
    if (!body) throw new Error(`no ${form} budget in scripts/lighthouse.mjs`);
    out[form] = Object.fromEntries([...body.matchAll(/"?([\w-]+)"?\s*:\s*([\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
  }
  return out;
}

/** `astro preview` of the copy's dist/ on a free port on 127.0.0.1, stopped by its PID. */
async function preview(dir) {
  const port = await new Promise((resolve, reject) => {
    const s = createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
  const child = spawn(process.execPath, [join(dir, "node_modules", "astro", "bin", "astro.mjs"), "preview", "--port", String(port), "--host", "127.0.0.1", "--ignore-lock"], { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const url = `http://127.0.0.1:${port}`;
  const stop = () =>
    new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      const kill = setTimeout(() => process.kill(child.pid, "SIGKILL"), 3000);
      child.once("exit", () => {
        clearTimeout(kill);
        resolve();
      });
      process.kill(child.pid, "SIGTERM");
    });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error(`astro preview exited:\n${log}`);
    try {
      if ((await fetch(url + "/")).status === 200) return { url, stop };
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  await stop();
  throw new Error(`astro preview did not answer on ${url}:\n${log}`);
}
