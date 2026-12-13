// faq.ts: a page's visible questions, read from its own rendered HTML, for its FAQPage JSON-LD. A docs page or a post
// that has real questions ends with a "## Questions" section of "### <question>?" headings, each followed by its
// answer; Doc.astro and blog/[slug].astro read that section back from the HTML they show, so the structured data
// holds exactly the questions and answers on the page and nothing else (test/static/aiseo-content.test.mjs). Google shows FAQ
// rich results only for some sites; the section is there for readers and for the engines that read the page.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Text of an HTML fragment: tags off, entities decoded, white space collapsed. */
export function htmlText(html: string): string {
  return html
    // A block's end is a space (two paragraphs of one answer stay two sentences); inline tags just go.
    .replace(/<\/(?:p|li|ul|ol|div|h[1-6]|tr|td|th|blockquote)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
      e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

/** The questions of the page's "Questions" section, in order: [{ q, a }], or [] when it has none. */
export function faqFromHtml(html: string): { q: string; a: string }[] {
  const start = /<h2[^>]*>\s*Questions\s*<\/h2>/i.exec(html);
  if (!start) return [];
  const rest = html.slice(start.index + start[0].length);
  const end = rest.search(/<h2[\s>]/i);
  const section = end === -1 ? rest : rest.slice(0, end);
  const parts = section.split(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
  const out: { q: string; a: string }[] = [];
  // split() with a group gives [before, q1, a1, q2, a2, ...].
  for (let i = 1; i < parts.length; i += 2) {
    const q = htmlText(parts[i]);
    const a = htmlText(parts[i + 1] ?? "");
    if (q && a) out.push({ q, a });
  }
  return out;
}
