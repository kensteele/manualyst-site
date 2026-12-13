// tags.ts: when a blog tag's page is worth a search engine's visit. A tag page with this many published posts or
// fewer is thin (Semrush's site audit, 13 December 2026, flagged them for a low word count): it stays reachable from
// its posts but is noindex (src/pages/blog/tags/[tag].astro) and out of the sitemap (src/pages/sitemap.xml.ts) until
// it holds more. No Astro import here, so test/static/semrush-content.test.mjs can read the same rule.
export const THIN_TAG = 2;
export const thinTag = (published: number) => published <= THIN_TAG;
