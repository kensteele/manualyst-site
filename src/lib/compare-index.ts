// compare-index.ts: what /compare lists (src/pages/compare/index.astro): every comparison page of the site and the two
// posts that compare more tools, with the day the list last changed, which the sitemap reads too. A line is the
// page's own title and words from its own description, or what src/lib/guides.ts says of a question page: the summary
// for ChatPDF's line, and the label as the title and the summary for the two questions. So the index says nothing new
// about another tool, and nothing here needs a source or a reading date of its own. A new page under src/pages/compare
// needs a line here (test/static/compare.test.mjs reads the folder and fails without it); so does a new comparison
// post, which no test can tell from any other post.
import { ALTERNATIVES_POST, CHECKED, HEADING } from "./compare";
import { GUIDES } from "./guides";

/** The day the index last changed: its dateModified and the sitemap's lastmod. Move it with a change to the list or to the page's text (CHECKED is in it), and when a listed comparison gets a later day of its own (test/static/compare.test.mjs holds it to that). */
export const INDEX_MODIFIED = "2026-12-16";
// The <title> before " | Manualyst", and the page's name in its JSON-LD.
export const INDEX_TITLE = "Compare: NotebookLM, Gemini Notebook, ChatPDF";
export const INDEX_DESCRIPTION = "Manualyst beside Gemini Notebook (formerly NotebookLM) and ChatPDF: sourced, dated comparisons, and where each other tool is the better pick.";

export interface CompareEntry {
  path: string;
  title: string;
  text: string;
}

/** A question page's line, from its entry in guides.ts: the label, and the summary as a sentence. */
function question(path: string): CompareEntry {
  const g = GUIDES.find((x) => x.path === path);
  if (!g) throw new Error(`${path} is not in src/lib/guides.ts, so /compare cannot list it`);
  return { path, title: g.label, text: `${g.summary[0].toUpperCase()}${g.summary.slice(1)}.` };
}

export const SIDE_BY_SIDE: CompareEntry[] = [
  { path: "/compare/notebooklm", title: HEADING, text: `Page-exact citations, checked numbers, recordings, and where Google's notebook fits better. Checked ${CHECKED}.` },
  // The page's heading, not its short label: here it stands beside the other comparison's.
  { ...question("/compare/chatpdf"), title: "ChatPDF alternative for Mac: Manualyst and ChatPDF compared" },
];

export const QUESTIONS: CompareEntry[] = [question("/compare/is-notebooklm-free"), question("/compare/notebooklm-source-limits")];

/** Both posts, published or not: the page draws a line only for one that publicPosts() has (src/lib/drafts.ts). */
export const POSTS: CompareEntry[] = [
  { path: ALTERNATIVES_POST, title: "NotebookLM alternatives for a Mac: Gemini Notebook (formerly NotebookLM) and 9 others", text: "Compared from each tool's own pages." },
  { path: "/blog/apple-intelligence-notion-evernote-alternatives-mac", title: "Asking your documents on a Mac: Apple Intelligence, Notion AI and Evernote alternatives", text: "What each says about answering from your PDFs, what an answer cites, and the price." },
];
