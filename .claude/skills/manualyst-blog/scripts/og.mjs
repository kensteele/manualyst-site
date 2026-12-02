// og.mjs: renders public/og/<slug>.png for the named posts only, the way scripts/make-og.mjs does (its template
// scripts/og/page.html, 1200 x 630 at scale 1, light, the first tag as the eyebrow), with the site's Playwright
// and the installed Google Chrome (CHROME_PATH to name another). scripts/make-og.mjs renders every page again
// through agent-browser; this leaves the other images alone, and works when agent-browser is unavailable.
//
//   node .claude/skills/manualyst-blog/scripts/og.mjs <slug> [<slug> ...]
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(import.meta.dirname, "..", "..", "..", "..");
const slugs = process.argv.slice(2);
if (!slugs.length || slugs.some((s) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) || !existsSync(join(ROOT, "src", "content", "blog", `${s}.md`)))) {
  console.error("usage: node .claude/skills/manualyst-blog/scripts/og.mjs <slug> [<slug> ...] (each a post in src/content/blog/)");
  process.exit(64);
}
const opts = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" };
const browser = await chromium.launch({ ...opts, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: "light" });
  for (const slug of slugs) {
    const fm = readFileSync(join(ROOT, "src", "content", "blog", `${slug}.md`), "utf8").split(/^---\s*$/m)[1] ?? "";
    const get = (k) => (fm.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, "m")) ?? [])[1] ?? "";
    const eyebrow = (fm.match(/^tags:\s*\[(.*)\]/m) ?? [])[1]?.replace(/"/g, "").split(",")[0]?.trim() || "Blog";
    const query = new URLSearchParams({ eyebrow, title: get("ogTitle") || get("title"), line: "" });
    await page.goto(`file://${join(ROOT, "scripts", "og", "page.html")}?${query}`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(ROOT, "public", "og", `${slug}.png`) });
    console.log(`og/${slug}.png`);
  }
} finally {
  await browser.close();
}
