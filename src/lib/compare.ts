// compare.ts: the facts of the comparison with Gemini Notebook (src/pages/compare/notebooklm.astro, whose head
// comment has the rules for them): the day Google's pages were read, the sources, the two cards, the table and the
// answers. The page renders them, and /llms-full.txt (src/pages/llms-full.txt.ts) writes the same ones as Markdown,
// so the two never disagree. Cells are HTML: ref() and sup() link a source by its number. The blog post that was
// this page's short version (/blog/manualyst-vs-gemini-notebook) was folded in here on 2026-12-12, the owner's call:
// its facts the page lacked are in the rows and answers, and its address redirects here (vercel.json).
import { ACCOUNT, FREE_DOWNLOAD, REQUIREMENTS } from "../config";

export const CHECKED = "14 December 2026";
/** CHECKED as a date: the day Google's pages were last read, which the page shows. */
export const CHECKED_ISO = "2026-12-14";
/**
 * The day the page's content last changed: its dateModified and the sitemap's lastmod. On 2026-12-14 every Google
 * page in the sources was read again and every quote still matched (the Semrush checklist's research), and the
 * title, two questions, the byline and the author note changed (checklist P1-1 and P2-3), so both dates were that day.
 * With 0.1.16 only Manualyst's side changed (no account for the download and the updates, the phone link), so this
 * date moved and CHECKED did not. The same with 0.1.17 (quotes marked on their page, Docling on Apple silicon only) and 0.1.18 (a model in LM Studio or Ollama can answer, so Claude is not required).
 */
export const MODIFIED_ISO = "2026-12-26";
// The page's heading and its <title>. People search by both of Google's names, the old one and the one since July 2026,
// so the title carries each once and "Manualyst" only in its suffix (checklist P2-3); the heading keeps both too. The
// platform is in the description, the cards, the table and the first question. The page splits HEADING at its one ": ".
export const TITLE = "NotebookLM / Gemini Notebook alternative";
export const HEADING = "Manualyst vs Gemini Notebook: a NotebookLM alternative";
// The blog post that compares more alternatives than this page does; the page links it and it links the page.
export const ALTERNATIVES_POST = "/blog/notebooklm-alternatives-mac";
export const DESCRIPTION = `A Mac app answering on your Mac with your own Claude plan or a local model, beside Gemini Notebook (NotebookLM): citations, price, limits. Checked ${CHECKED}.`;
// In the order they are first cited on the page, so the numbers read 1, 2, 3 from the top.
export const sources = [
  { id: "g-rename", title: "NotebookLM is now Gemini Notebook", pub: "Google blog", url: "https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/", date: "16 July 2026" },
  { id: "g-limits", title: "Learn about Gemini Notebook's plans", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16213268", date: "no date shown" },
  { id: "g-mobile", title: "Get started with the Gemini Notebook mobile app", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16296687", date: "no date shown" },
  { id: "a-ios", title: "Gemini Notebook", pub: "Apple App Store", url: "https://apps.apple.com/us/app/gemini-notebook/id6737527615", date: "no date shown" },
  { id: "g-studio", title: "Create a notebook in Gemini Notebook", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16206563", date: "no date shown" },
  { id: "g-sources", title: "Add or discover new sources for your notebook", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16215270", date: "no date shown" },
  { id: "g-share", title: "Use public notebooks & featured notebooks in Gemini Notebook", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16322204", date: "no date shown" },
  { id: "g-hipaa", title: "HIPAA compliance on Google Cloud and Google Workspace", pub: "Google Cloud documentation", url: "https://docs.cloud.google.com/docs/security/compliance/hipaa", date: "list updated 11 November 2026" },
  { id: "g-chat", title: "Use chat in Gemini Notebook", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16179559", date: "no date shown" },
  { id: "g-slides", title: "Generate Slide Decks in Gemini Notebook", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16757456", date: "no date shown" },
  { id: "g-audio", title: "Generate Audio Overviews in Gemini Notebook", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/16212820", date: "no date shown" },
  { id: "g-sites", title: "Turn Gemini Notebook sources into interactive sites", pub: "Google blog", url: "https://blog.google/innovation-and-ai/products/gemini-notebook/interactive-sites/", date: "16 November 2026" },
  { id: "g-comic", title: "Create comics with Gemini Notebook", pub: "Google blog", url: "https://blog.google/innovation-and-ai/products/gemini-notebook/comic/", date: "8 December 2026" },
  { id: "g-privacy", title: "Privacy and Terms of Use in Gemini Notebook", pub: "Gemini Notebook Help", url: "https://support.google.com/gemininotebook/answer/17004255", date: "no date shown" },
  { id: "g-api", title: "Gemini Notebook API", pub: "Google for Developers", url: "https://developers.google.com/notebook/docs", date: "dated 19 November 2026 when read on 30 November" },
  { id: "a-terms", title: "Legal and compliance", pub: "Claude Code Docs", url: "https://code.claude.com/docs/en/legal-and-compliance", date: "no date shown" },
  { id: "g-gov", title: "Deployment guidance for Gemini for Government", pub: "Google Cloud documentation", url: "https://docs.cloud.google.com/docs/security/compliance/deploy-gemini-gov", date: "dated 19 November 2026 when read on 30 November" },
];
const n = Object.fromEntries(sources.map((s, i) => [s.id, i + 1]));
const inOrder = (ids: string[]) => [...ids].sort((a, b) => n[a] - n[b]);
// A source number as a small pill, for the cards and the table.
export const ref = (...ids: string[]) => inOrder(ids).map((id) => `<a class="fn" href="#src-${id}" aria-label="Source ${n[id]}">${n[id]}</a>`).join("");
// Source numbers in running text: one superscript, the numbers apart.
export const sup = (...ids: string[]) => `<sup>${inOrder(ids).map((id) => `<a href="#src-${id}">${n[id]}</a>`).join(", ")}</sup>`;

export const choose = {
  manualyst: [
    "the page number printed in your document on every answer, one tap from the page",
    "the numbers and quotes in an answer or a written page looked up on the pages they cite",
    "recordings and videos transcribed on your Mac and cited by the moment",
    "your documents kept on your Mac, answered through a model in LM Studio or Ollama or your own Claude plan",
    "for a manual, answers about your exact model and trim, from a profile that names its sources",
  ],
  gemini: [
    `a free start with nothing to install: in a browser, or in the apps for Android and iPhone${ref("g-limits", "g-mobile", "a-ios")}`,
    `audio and video overviews, flashcards, quizzes, mind maps or slide decks made from your sources${ref("g-studio")}`,
    `Google Docs, Slides and Sheets as sources, with Drive files kept in sync${ref("g-sources")}`,
    `to share a whole notebook, or an Enterprise edition for a regulated field${ref("g-share", "g-hipaa")}`,
  ],
};

export type Row = { topic: string; m: string; g: string };
// The differences that matter for acting on an answer first; where it runs, what it takes and how many last.
export const rows: Row[] = [
  { topic: "Citations", m: "Every answer cites the page number <strong>printed in the document</strong> (p. 251, p. iv, p. e878), names the document when a project has several, and a tap opens that page. A recording is cited by the moment, such as 12:47, and plays from there.", g: `Citations are "direct quotes, text, and images from your sources". Hover over one for the full quote, or select it to go "directly to the quote" in context. The help page does not mention page numbers.${ref("g-chat")}` },
  { topic: "Checking numbers and quotes", m: "<strong>Check sources</strong> looks up each value with a unit and each quoted passage that has a page reference, in an answer or in a page the assistant wrote, on the page it cites, and says what it could not find. From 0.1.17 a quote it found in an answer is marked on its page when you tap the citation, where its place is sure. No model call; a heuristic, and it says so (<a href=\"/docs/check-sources\">Check sources</a>).", g: `No such check is described on the Google pages cited here. Google's slide deck help says decks "may contain visual or factual inaccuracies" and that "sources are not taken into account during revisions".${ref("g-slides")}` },
  { topic: "Recordings and video", m: "Audio and video files and YouTube links, up to 9 hours 45 minutes each (a YouTube video up to 4 hours), transcribed on your Mac (Apple silicon, macOS 14 or later), so a video needs no captions; caption files import without audio. Answers cite the moment and play it. Speakers can be labeled (after a one-time setup) and named. A YouTube video's comments can be read as a document of their own, one thread a page, and from 0.1.13 they join the project's document graph.", g: `Audio files, and YouTube videos that are public and have captions: "Only public YouTube videos with captions, either user-uploaded or auto-generated, are supported."${ref("g-sources")}` },
  { topic: "Your exact item", m: "A profile of your model and trim, drafted from your documents or the maker's published specs, each line with its source and \"unknown\" where nothing says. <a href=\"/docs/manuals\">Owner's manuals</a> shows how to set one up.", g: `No profile of an item; you can pick which sources answer a question.${ref("g-chat")}` },
  { topic: "Drawings", m: "With Docling, figures are cut out of PDFs, and, if you use Claude Code, Claude describes them for search: every figure of a document with fewer than 20, else those on pages with little text; by themselves for a small document, and for one over 40 pages after your go, with an estimate. The assistant can look at any figure and show it in the answer.", g: `Images can be sources, and citations can show images from a source.${ref("g-sources", "g-chat")}` },
  { topic: "Other languages", m: "If you use Claude Code, pages of a document that is not in English are translated after import and searchable in English. Quotes stay in the original, with the translation marked.", g: "Not described for sources in other languages on the Google pages cited here." },
  { topic: "What it makes from your sources", m: "<a href=\"/docs/interactive-pages\">Interactive pages</a>: a Quick Card, an Interactive Guide or an Animated Explainer from one button each, or any page you ask for, such as a checklist, a calculator or a quiz. Their page references open the page, and the assistant can open a page in headless Chrome and fix what the check finds. With a document graph (graphify, set up from the app on Apple silicon), the Map of the documents shows what they name and how it connects, each relation with its page.", g: `Audio Overviews in "80+ languages", Video Overviews, mind maps, reports, data tables, flashcards, quizzes, slide decks and infographics; also interactive sites and comics.${ref("g-studio", "g-audio", "g-sites", "g-comic")}` },
  { topic: "Where your documents live", m: `Documents, search index, chats and profiles stay on your Mac. ${ACCOUNT} Your question, the project's profile and the pages the assistant reads go to the model you choose: to a <a href="/guides/lm-studio-ollama-rag">model in LM Studio or Ollama</a>, a program which may pass them on (LM Studio to a computer linked with LM Link), or to Claude under your account. The assistant's tools can read your documents, never run commands.`, g: `Sources are uploaded to Google, under your Google account.${ref("g-sources")} "The content in Gemini Notebook will not be used to directly train our foundational AI models", unless you give feedback; for Workspace accounts, uploads, queries and responses "will not be reviewed by human reviewers".${ref("g-privacy")}` },
  { topic: "Cost", m: `${REQUIREMENTS} ${FREE_DOWNLOAD}`, g: `"Sign up at no charge" with a Google account; paid Google AI plans raise the limits.${ref("g-limits")}` },
  { topic: "Where it runs", m: "A Mac app (macOS 13 or later, Apple silicon and Intel), with no phone app. Docling, which reads tables, figures and scans, needs an Apple silicon Mac. Your library is a folder on your Mac.", g: `In the browser, and apps for Android 10 and up${ref("g-mobile")} and for iPhone and iPad with iOS 17 or later.${ref("a-ios")} The mobile app takes fewer kinds of source and does not yet make notes, mind maps, reports or data tables.${ref("g-mobile")}` },
  { topic: "Sources", m: "PDF, Word, HTML, Markdown and text files, or links to them (Word and HTML need Docling). Photos and screenshots (PNG, JPEG, WebP, HEIC), each as one page, its text read with Docling. Documents in other languages too, read as printed. Recordings, videos and a video's comments as in the row above.", g: `Google Docs, Slides and Sheets, PDF and other common document formats, images, audio, web pages, ePub, YouTube videos, pasted text and more; up to 500,000 words or 200 MB per source.${ref("g-sources")}` },
  { topic: "How many", m: "No set limit per project; search was measured across 500 synthetic documents in one project.", g: `50 sources per notebook on the free plan, more on paid plans; Google marks its limits "Subject to Change".${ref("g-limits")}` },
  { topic: "Sharing", m: "Share link, from 0.1.11: a page the assistant made, through a private link that is encrypted on your Mac, lasts 1, 7 or 30 days and can be revoked. It needs an approved Manualyst account (from 0.1.13, not the project's Publish setting), and was tested against stand-ins before 0.1.11. Documents, chats and projects are not shared. From 0.1.15, also a key-protected link to the whole app for your own phone.", g: `Restricted, anyone with a link, or public; a chat view that "hides sources and artifacts", though Google says viewers may still find ways to reach them.${ref("g-share")}` },
  { topic: "Keeping sources current", m: "Check for update re-fetches a document imported from a link and imports a newer one as a new document <span class=\"chip chip-preview\">preview</span>", g: `"Sources imported from Google Drive are auto-updated and will sync every few minutes."${ref("g-sources")}` },
  { topic: "For developers", m: "A <code>manualyst</code> command with <code>--json</code> on every command, installed from the app's Setup and Checks. Use in other apps, an advanced option, gives Claude Code, Claude Desktop or another MCP client read-only tools for a project. An agent skill comes with the source, which is not public yet.", g: `An API and MCP server in "early access Public Preview" for personal accounts.${ref("g-api")}` },
];

export const faq = [
  { q: "Is there an alternative to NotebookLM that runs on a Mac?", a: "Yes, when you need the answer's page and its numbers checked: Manualyst is a Mac app (macOS 13 or later, Apple silicon and Intel) for papers, reports, recordings, patents, court papers and manuals, which keeps them on your Mac, answers through a model in LM Studio or Ollama or your own Claude plan, and cites the page number printed in the document. If you want a free start with nothing to set up, audio or video overviews, or Google Drive sources, Gemini Notebook (formerly NotebookLM) fits better, in the browser on a Mac too." },
  { q: "Is Manualyst a free NotebookLM alternative?", a: `Yes. ${FREE_DOWNLOAD} Manualyst has no subscription of its own. ${REQUIREMENTS} A model in LM Studio or Ollama needs a Mac with enough memory for it. On a Claude plan an answer counts against the plan's usage limits; with an API key it is billed at the API's rates.` },
  { q: "Is NotebookLM free?", a: `Gemini Notebook, as NotebookLM has been called since July 2026, says to "Sign up at no charge" with a Google account. The free plan takes 50 sources per notebook, and paid Google AI plans raise the limits, which Google marks "Subject to Change" (Google's plans page, read ${CHECKED}).` },
  { q: "Is NotebookLM now called Gemini Notebook?", a: "Yes. Google renamed NotebookLM to Gemini Notebook on 16 July 2026, and says it is the same product, with every existing notebook still there. The old notebooklm.google address forwards to notebook.google. People still search for NotebookLM, so this page uses both names." },
  { q: "What are the Gemini Notebook alternatives?", a: "For answers from your own documents that cite the printed page, with the library kept on a Mac, Manualyst. The blog's comparison of NotebookLM alternatives sets Elephas, AnythingLLM, Open Notebook, Claude Projects, ChatGPT Projects, Perplexity Projects, Elicit and SciSpace beside Gemini Notebook from their own pages; Open Notebook and AnythingLLM are open source, MIT licensed. ChatPDF has a comparison of its own on this site." },
  { q: "Can I use both?", a: "Yes. They do not share anything, so each keeps its own copy of the sources you add. A study notebook for a course fits Gemini Notebook well; the papers, reports and records you will be held to, and the owner's manuals of your car, your dishwasher and your drill, fit Manualyst." },
];
