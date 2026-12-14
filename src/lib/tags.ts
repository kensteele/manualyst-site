// tags.ts: whether a blog tag's page is for search engines. None is: a tag page only lists posts that are indexed
// on their own, and Semrush's site audit flagged the tag pages for low word counts and a low text-to-HTML ratio
// (13 December 2026), while its Keyword Strategy Builder pinned generic heads such as "opensourceproject" on them
// (14 December 2026, checklist P2-1). Every tag page stays reachable from its posts and follows its links, but is
// noindex (src/pages/blog/tags/[tag].astro) and out of the sitemap (src/pages/sitemap.xml.ts). Up to 14 December
// 2026 only tags with one or two posts were. No Astro import here, so the tests can read the same rule.
export const tagNoindex = (_published: number) => true;
