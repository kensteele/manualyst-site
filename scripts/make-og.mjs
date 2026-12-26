// make-og.mjs: renders the per-page and per-post Open Graph images (1200 x 630) into public/og/ from
// scripts/og/page.html with headless Chrome (agent-browser). Vercel's build has no browser, so the PNGs
// are committed. Run after adding a post or changing a title: node scripts/make-og.mjs, or with the names of the
// images to make (node scripts/make-og.mjs how-it-works showcase). OG_SESSION names the browser session.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const out = resolve("public/og");
mkdirSync(out, { recursive: true });
const pages = [
  { slug: "how-it-works", eyebrow: "How it works", title: "From your sources to an answer *you can check*", line: "Papers, reports and recordings: import, search, ask, and look the numbers up on their pages." },
  { slug: "compare-notebooklm", eyebrow: "Compare", title: "Manualyst vs Gemini Notebook *(NotebookLM)*", line: "What each does, where each is the better choice, with Google's own pages as sources." },
  { slug: "showcase", eyebrow: "Showcase", title: "Papers and patents, made into *explainers*", line: "Each with its model, its time, its measured cost and what Check sources found on the cited pages." },
  { slug: "blog", eyebrow: "Blog", title: "Notes from building *Manualyst*", line: "Page-exact citations, checking numbers against their pages, Docling and Claude Code." },
];
const dir = "src/content/blog";
for (const f of readdirSync(dir).filter((x) => x.endsWith(".md"))) {
  const fm = readFileSync(join(dir, f), "utf8").split(/^---\s*$/m)[1] ?? "";
  const get = (k) => (fm.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, "m")) ?? [])[1] ?? "";
  const tags = (fm.match(/^tags:\s*\[(.*)\]/m) ?? [])[1]?.replace(/"/g, "").split(",")[0]?.trim() ?? "Blog";
  pages.push({ slug: f.replace(/\.md$/, ""), eyebrow: tags, title: get("ogTitle") || get("title"), line: "" });
}
const only = process.argv.slice(2);
for (const s of only) if (!pages.some((p) => p.slug === s)) throw new Error(`no page image is called ${s}`);
const ab = (...a) => execFileSync("agent-browser", ["--session", process.env.OG_SESSION || "site-og", ...a], { stdio: "pipe" }).toString();
ab("set", "viewport", "1200", "630", "1");
ab("set", "media", "light");
const tpl = `file://${resolve("scripts/og/page.html")}`;
for (const p of pages.filter((x) => !only.length || only.includes(x.slug))) {
  const url = `${tpl}?${new URLSearchParams({ eyebrow: p.eyebrow, title: p.title, line: p.line })}`;
  ab("open", url);
  ab("wait", "600");
  ab("screenshot", join(out, `${p.slug}.png`));
  console.log(`og/${p.slug}.png`);
}
ab("close");
