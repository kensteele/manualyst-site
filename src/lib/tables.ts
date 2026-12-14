// tables.ts: a wide table on a phone scrolls sideways (global.css: .prose table is a block with overflow-x), and a
// region that scrolls must be reachable from the keyboard (axe: scrollable-region-focusable, WCAG 2.1.1). The
// comparison tables of the question pages and posts are wider than a phone, so each Markdown table is made
// focusable. Used by src/layouts/Guide.astro and src/pages/blog/[slug].astro.
export const focusableTables = (html: string): string => html.replaceAll("<table>", '<table tabindex="0">');
