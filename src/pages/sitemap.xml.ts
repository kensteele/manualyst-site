// sitemap.xml.ts: every public page, built from the page files so a new page is listed by itself, plus
// the approved blog posts and their tags. Drafts are never listed, even in a preview build.
import type { APIRoute } from "astro";
import { publicPosts, tagSlug } from "../lib/drafts";
import { tagNoindex } from "../lib/tags";
import { DOC_DATES } from "../lib/doc-dates";
import { MODIFIED_ISO } from "../lib/compare";
import { INDEX_MODIFIED } from "../lib/compare-index";

// lastmod only where a real content date is known: a docs page's last git change (src/lib/doc-dates.ts), the
// comparison's last change (MODIFIED_ISO), the index of comparisons' (INDEX_MODIFIED), a question page's `updated`, a
// post's date. Other pages carry none rather than the build's date.
// The question pages (src/layouts/Guide.astro) carry their own `updated` in their frontmatter.
const guides = import.meta.glob<{ frontmatter: { updated?: string } }>("./{compare,claude,use-cases,guides,explainers}/**/*.md", { eager: true });
const GUIDE_DATES = Object.fromEntries(
  Object.entries(guides)
    .filter(([, m]) => m.frontmatter?.updated)
    .map(([f, m]) => [f.replace(/^\./, "").replace(/\.md$/, ""), m.frontmatter.updated as string]),
);
const LASTMOD: Record<string, string> = { ...Object.fromEntries(Object.entries(DOC_DATES).map(([p, d]) => [p, d.modified])), "/compare": INDEX_MODIFIED, "/compare/notebooklm": MODIFIED_ISO, ...GUIDE_DATES };

const files = import.meta.glob("./**/*.{astro,md}");
const paths = Object.keys(files)
  .map((f) => f.replace(/^\.\//, "/").replace(/\.(astro|md)$/, "").replace(/\/index$/, "") || "/")
  // The sharing service's pages (the viewer, Report, sign-in) and the owner's page are noindex: never listed. So is
  // /download/windows until Windows launches.
  .filter((p) => !["/404", "/s", "/report", "/signin", "/admin", "/download/windows"].includes(p) && !p.includes("["))
  .sort();

export const GET: APIRoute = async ({ site }) => {
  const posts = await publicPosts();
  const entries: { loc: string; lastmod?: string }[] = paths.map((p) => ({ loc: new URL(p === "/" ? "/" : p, site).toString(), lastmod: LASTMOD[p] }));
  if (posts.length === 0) {
    const i = entries.findIndex((e) => e.loc.endsWith("/blog"));
    if (i >= 0) entries.splice(i, 1); // an empty blog is not worth a crawler's visit
  }
  for (const p of posts) entries.push({ loc: new URL(`/blog/${p.id}`, site).toString(), lastmod: (p.data.updated ?? p.data.pubDate).toISOString().slice(0, 10) });
  // A tag page is noindex, so it is not listed (src/lib/tags.ts).
  const thin = (t: string) => tagNoindex(posts.filter((p) => p.data.tags.includes(t)).length);
  for (const t of new Set(posts.flatMap((p) => p.data.tags))) if (!thin(t)) entries.push({ loc: new URL(`/blog/tags/${tagSlug(t)}`, site).toString() });
  const urls = entries.map((e) => `  <url><loc>${e.loc}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}</url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
