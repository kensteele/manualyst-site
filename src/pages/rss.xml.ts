// rss.xml.ts: the blog's RSS 2.0 feed, written by hand (no dependency). Only approved posts
// (draft: false) are listed, in every build; an empty feed is valid RSS.
import type { APIRoute } from "astro";
import { publicPosts } from "../lib/drafts";
import { SITE } from "../config";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const GET: APIRoute = async () => {
  const list = await publicPosts();
  const items = list
    .map((p) => {
      const url = new URL(`/blog/${p.id}`, SITE.url).toString();
      return `    <item>
      <title>${esc(p.data.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${esc(p.data.description)}</description>
      <pubDate>${p.data.pubDate.toUTCString()}</pubDate>
      <dc:creator>${esc(p.data.author)}</dc:creator>
${p.data.tags.map((t) => `      <category>${esc(t)}</category>`).join("\n")}
    </item>`;
    })
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Manualyst blog</title>
    <link>${SITE.url}/blog</link>
    <atom:link href="${SITE.url}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Notes from building Manualyst: page-exact citations, checking numbers against their pages, Docling and Claude Code.</description>
    <language>en</language>
${list[0] ? `    <lastBuildDate>${(list[0].data.updated ?? list[0].data.pubDate).toUTCString()}</lastBuildDate>\n` : ""}${items}
  </channel>
</rss>
`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
};
