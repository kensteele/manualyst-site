// llms-full.txt.ts: the docs and the comparison with Gemini Notebook as one Markdown file, for a language model that
// wants the whole text without fetching page by page (the companion of /llms.txt). The docs are their own Markdown,
// in the docs' navigation order, with %APP_VERSION% filled in; the comparison is written from src/lib/compare.ts, the
// same facts its page renders, with each source as a numbered link.
import type { APIRoute } from "astro";
import { APP_VERSION, REQUIREMENTS, SITE } from "../config";
import { CHECKED, choose, faq, rows, sources } from "../lib/compare";

const raw = import.meta.glob<string>("./docs/*.md", { query: "?raw", import: "default", eager: true });

// The docs' navigation order (src/layouts/Doc.astro); a page not listed here comes after, by name.
const ORDER = ["index", "install-mac", "claude-plan", "manuals", "interactive-pages", "research-papers", "patents", "recordings", "check-sources", "document-graphs", "legal", "share-link", "other-apps", "docling", "quick-start", "phone", "cli"];

/** A docs file as { path, title, body }: its frontmatter off, the version filled in, site links made absolute. */
function doc(file: string, text: string) {
  const name = file.replace(/^\.\/docs\//, "").replace(/\.md$/, "");
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const title = m ? /^title:\s*"(.*)"\s*$/m.exec(m[1])?.[1] ?? name : name;
  const body = (m ? text.slice(m[0].length) : text)
    .replaceAll("%APP_VERSION%", APP_VERSION)
    .replace(/\]\((\/[^)\s]*)\)/g, (_, p) => `](${new URL(p, SITE.url).toString()})`)
    .trim();
  return { name, path: name === "index" ? "/docs" : `/docs/${name}`, title, body };
}

/** Headings one level down, under the page's own "# title"; a "#" inside a fenced code block (a shell comment) stays. */
function demote(md: string): string {
  let fenced = false;
  return md.split("\n").map((line) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    return !fenced && /^#{1,5} /.test(line) ? `#${line}` : line;
  }).join("\n");
}

/** A cell or answer of the comparison as Markdown: source pills as [n], emphasis and code kept, other tags off. */
function cellText(html: string): string {
  return html
    .replace(/<a class="fn"[^>]*>(\d+)<\/a>/g, " [$1]")
    .replace(/<sup>(.*?)<\/sup>/g, (_, s) => ` [${s.replace(/<[^>]+>/g, "")}]`)
    .replace(/\s*<span class="chip[^"]*">(.*?)<\/span>/g, " ($1)")
    .replace(/<\/?strong>/g, "**")
    .replace(/<\/?code>/g, "`")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\|/g, "\\|")
    .replace(/\s+/g, " ")
    .trim();
}

export const GET: APIRoute = async () => {
  const docs = Object.entries(raw)
    .map(([f, t]) => doc(f, t))
    .sort((a, b) => (ORDER.indexOf(a.name) + 1 || 99) - (ORDER.indexOf(b.name) + 1 || 99) || a.name.localeCompare(b.name));
  const u = (p: string) => new URL(p, SITE.url).toString();
  const compare = [
    `# Manualyst vs Gemini Notebook (NotebookLM)`,
    `Source: ${u("/compare/notebooklm")}. Gemini Notebook as of ${CHECKED}, from Google's own pages; Manualyst as of version ${APP_VERSION}.`,
    `## Choose Manualyst when you want\n${choose.manualyst.map((t) => `- ${cellText(t)}`).join("\n")}`,
    `## Choose Gemini Notebook when you want\n${choose.gemini.map((t) => `- ${cellText(t)}`).join("\n")}`,
    `## Side by side\n| Topic | Manualyst | Gemini Notebook |\n| --- | --- | --- |\n${rows.map((r) => `| ${r.topic} | ${cellText(r.m)} | ${cellText(r.g)} |`).join("\n")}`,
    `## Questions\n${faq.map((f) => `### ${f.q}\n${cellText(f.a)}`).join("\n\n")}`,
    `## Sources\nAll read on ${CHECKED}.\n${sources.map((s, i) => `${i + 1}. [${s.title}](${s.url}), ${s.pub}, ${s.date}.`).join("\n")}`,
  ].join("\n\n");
  const body = [
    `# Manualyst: the docs and the comparison, in full`,
    `> Manualyst is a free Mac app that answers questions about your manuals, papers, patents and other documents through your own Claude plan, and cites the page number printed in the document. ${REQUIREMENTS}`,
    `The short version, with the site's pages: ${u("/llms.txt")}. Each section below is one page of ${SITE.url}, named by its address.`,
    ...docs.map((d) => `---\n\n# ${d.title}\n\nSource: ${u(d.path)}\n\n${demote(d.body)}`),
    `---\n\n${compare}`,
  ].join("\n\n");
  return new Response(body + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
