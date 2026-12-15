// doc-dates.ts: when each docs page was first published and when its content last changed, as git log gives them
// for its file (committer dates, YYYY-MM-DD). Written here, not read at build time, because a deploy from the Vercel
// CLI uploads the files without the repository's history. Doc.astro shows the date ("Updated" only when the
// content changed after it was first published) and puts both in the page's TechArticle JSON-LD; the sitemap
// gives `modified` as lastmod. test/static/docs-dates.test.mjs holds every entry to git log, so a page edited
// without its date here fails the suite, and a date moved without a change to the page fails it too.
export const DOC_DATES: Record<string, { published: string; modified: string }> = {
  "/docs": { published: "2026-11-29", modified: "2026-12-15" },
  "/docs/check-sources": { published: "2026-12-02", modified: "2026-12-13" },
  "/docs/claude-plan": { published: "2026-12-12", modified: "2026-12-13" },
  "/docs/cli": { published: "2026-11-29", modified: "2026-12-12" },
  "/docs/docling": { published: "2026-12-02", modified: "2026-12-14" },
  "/docs/document-graphs": { published: "2026-12-12", modified: "2026-12-15" },
  "/docs/install-mac": { published: "2026-11-29", modified: "2026-12-13" },
  "/docs/interactive-pages": { published: "2026-12-12", modified: "2026-12-14" },
  "/docs/legal": { published: "2026-12-12", modified: "2026-12-15" },
  "/docs/limits": { published: "2026-12-14", modified: "2026-12-15" },
  "/docs/manuals": { published: "2026-12-12", modified: "2026-12-15" },
  "/docs/other-apps": { published: "2026-12-12", modified: "2026-12-15" },
  "/docs/patents": { published: "2026-12-12", modified: "2026-12-15" },
  "/docs/phone": { published: "2026-11-29", modified: "2026-12-15" },
  "/docs/quick-start": { published: "2026-11-29", modified: "2026-12-15" },
  "/docs/recordings": { published: "2026-12-02", modified: "2026-12-13" },
  "/docs/research-papers": { published: "2026-12-12", modified: "2026-12-15" },
  "/docs/share-link": { published: "2026-12-11", modified: "2026-12-12" },
};

/** "12 December 2026" for "2026-12-12", the way the site writes a date. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${d} ${months[m - 1]} ${y}`;
}
