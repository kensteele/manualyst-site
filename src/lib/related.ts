// related.ts: the "Related pages" at the end of each docs page, each question page (src/layouts/Guide.astro) and How it
// works. Before 25 December 2026 most question pages were linked from the footer only: a reader of the docs page on
// the same subject never met them, and a search engine saw no page of the site point to them in its own text.
// Each list is chosen by hand, for the reader of that page: what the page leads to next, three or four links and never
// the page itself. test/static/related.test.mjs holds the lists to the pages, and every question page to at least
// three pages that link it inside their content.
import { GUIDES } from "./guides.ts"; // with its extension, so that the test can import this file as it is

/** What a link says, for the pages that are not in GUIDES (those use their label and summary there). */
const PAGES: Record<string, { label: string; summary: string }> = {
  "/how-it-works": { label: "How Manualyst works", summary: "from import to an answer you can check, and what leaves your Mac" },
  "/compare": { label: "Every comparison", summary: "Manualyst beside other tools, from each tool's own pages" },
  "/compare/notebooklm": { label: "Gemini Notebook (NotebookLM) alternative", summary: "Manualyst and Gemini Notebook, formerly NotebookLM, side by side" },
  "/blog/notebooklm-alternatives-mac": { label: "Gemini Notebook and NotebookLM alternatives", summary: "Gemini Notebook and nine other tools, compared from their own pages" },
  "/blog/graphify-code-and-document-graphs": { label: "Graphify in Manualyst", summary: "the two graphs it builds, of code and of documents" },
  "/blog/recordings-cited-transcripts": { label: "Recordings you can cite", summary: "what was measured, and what transcription does not do yet" },
  "/blog/interactive-artifacts-claude-code": { label: "Interactive artifacts with Claude Code", summary: "eight lessons from building these pages" },
  "/showcase": { label: "Explainers made from real documents", summary: "papers and patents, each with its model, time and cost" },
  "/docs/limits": { label: "What Manualyst does, and its limits", summary: "short answers on files, cost, citations and limits" },
  "/docs/claude-plan": { label: "Your Claude plan, an API key or a local model", summary: "Claude is not required: what each choice takes, what a question costs, and what leaves your Mac" },
  "/docs/manuals": { label: "Ask an owner's manual", summary: "the item kinds, your model's profile, and the printed page" },
  "/docs/interactive-pages": { label: "Interactive pages", summary: "a Quick Card, an Interactive Guide or an Animated Explainer from your documents" },
  "/docs/research-papers": { label: "The Research kind", summary: "a paper's claims kept apart from its evidence" },
  "/docs/patents": { label: "The Patent kind", summary: "claims apart from the description, with the paragraph, claim or figure number" },
  "/docs/recordings": { label: "Recordings", summary: "audio, video and YouTube links as transcripts, cited by the moment" },
  "/docs/check-sources": { label: "Check sources", summary: "quotes, and values with a unit, looked up on the page they cite" },
  "/docs/legal": { label: "Legal document review", summary: "court papers, contracts and law, with the page cited and no legal advice" },
  "/docs/other-apps": { label: "A PDF MCP server for Claude Code", summary: "let another app on your Mac read a project's documents" },
  "/docs/docling": { label: "Docling", summary: "tables, figures and scanned pages, and which Macs it runs on" },
  "/docs/install-mac": { label: "Install Manualyst on a Mac", summary: "download, first open and updates" },
  "/docs/document-graphs": { label: "Document graphs", summary: "how a project's documents connect, each relation with its page" },
  "/docs/cli": { label: "Command line", summary: "every command, with JSON output" },
};

export const RELATED: Record<string, string[]> = {
  "/how-it-works": ["/claude/read-pdfs", "/guides/ai-pdf-summarizer", "/use-cases/documentation-chatbot", "/use-cases/pdf-data-extraction"],

  "/docs": ["/how-it-works", "/use-cases/research-papers", "/guides/transcribe-recordings-mac", "/compare"],
  "/docs/limits": ["/claude/upload-limits", "/compare/notebooklm-source-limits", "/guides/ai-pdf-summarizer", "/compare"],
  "/docs/install-mac": ["/guides/lm-studio-ollama-rag", "/claude/install-claude-code-mac", "/claude/plan-and-limits", "/guides/owners-manual"],
  "/docs/claude-plan": ["/guides/lm-studio-ollama-rag", "/claude/plan-and-limits", "/claude/upload-limits", "/claude/install-claude-code-mac"],
  "/docs/manuals": ["/guides/owners-manual", "/explainers/quick-reference-card", "/use-cases/documentation-chatbot"],
  "/docs/interactive-pages": ["/explainers/quick-reference-card", "/showcase", "/use-cases/patent-claims", "/blog/interactive-artifacts-claude-code"],
  "/docs/research-papers": ["/use-cases/research-papers", "/guides/literature-review-matrix", "/guides/ai-pdf-summarizer", "/use-cases/pdf-data-extraction"],
  "/docs/patents": ["/use-cases/patent-claims", "/docs/legal", "/showcase"],
  "/docs/recordings": ["/guides/transcribe-recordings-mac", "/claude/videos-and-audio", "/docs/check-sources", "/blog/recordings-cited-transcripts"],
  "/docs/check-sources": ["/use-cases/pdf-data-extraction", "/guides/ai-pdf-summarizer", "/use-cases/research-papers", "/guides/literature-review-matrix"],
  "/docs/document-graphs": ["/blog/graphify-code-and-document-graphs", "/use-cases/documentation-chatbot", "/use-cases/research-papers", "/docs/other-apps"],
  "/docs/legal": ["/use-cases/patent-claims", "/docs/check-sources", "/guides/transcribe-recordings-mac"],
  "/docs/share-link": ["/docs/interactive-pages", "/explainers/quick-reference-card", "/showcase"],
  "/docs/other-apps": ["/claude/read-pdfs", "/docs/cli", "/docs/document-graphs"],
  "/docs/phone": ["/guides/owners-manual", "/explainers/quick-reference-card", "/how-it-works"],
  "/docs/docling": ["/use-cases/pdf-data-extraction", "/use-cases/document-search", "/claude/read-pdfs", "/docs/limits"],
  "/docs/quick-start": ["/guides/lm-studio-ollama-rag", "/claude/install-claude-code-mac", "/docs/cli", "/docs/install-mac"],
  "/docs/cli": ["/guides/lm-studio-ollama-rag", "/docs/other-apps", "/docs/check-sources", "/docs/document-graphs"],

  "/compare/is-notebooklm-free": ["/compare/notebooklm-source-limits", "/compare/notebooklm", "/blog/notebooklm-alternatives-mac", "/claude/plan-and-limits"],
  "/compare/notebooklm-source-limits": ["/compare/is-notebooklm-free", "/claude/upload-limits", "/compare/notebooklm", "/blog/notebooklm-alternatives-mac"],
  "/compare/chatpdf": ["/guides/ai-pdf-summarizer", "/compare/notebooklm", "/claude/read-pdfs", "/compare"],
  "/claude/plan-and-limits": ["/claude/install-claude-code-mac", "/claude/upload-limits", "/compare/is-notebooklm-free", "/docs/claude-plan"],
  "/claude/install-claude-code-mac": ["/claude/plan-and-limits", "/claude/read-pdfs", "/docs/install-mac"],
  "/claude/read-pdfs": ["/claude/upload-limits", "/guides/ai-pdf-summarizer", "/docs/other-apps", "/compare/chatpdf"],
  "/claude/upload-limits": ["/claude/read-pdfs", "/compare/notebooklm-source-limits", "/claude/plan-and-limits", "/claude/videos-and-audio"],
  "/claude/videos-and-audio": ["/guides/transcribe-recordings-mac", "/docs/recordings", "/claude/upload-limits", "/claude/read-pdfs"],
  "/guides/ai-pdf-summarizer": ["/compare/chatpdf", "/use-cases/pdf-data-extraction", "/use-cases/research-papers", "/claude/read-pdfs"],
  "/guides/literature-review-matrix": ["/use-cases/research-papers", "/use-cases/document-search", "/docs/check-sources", "/docs/research-papers"],
  "/guides/owners-manual": ["/explainers/quick-reference-card", "/use-cases/documentation-chatbot", "/docs/manuals"],
  "/guides/lm-studio-ollama-rag": ["/docs/claude-plan", "/docs/check-sources", "/use-cases/document-search", "/docs/limits"],
  "/guides/transcribe-recordings-mac": ["/claude/videos-and-audio", "/docs/recordings", "/docs/check-sources"],
  "/explainers/quick-reference-card": ["/guides/owners-manual", "/docs/interactive-pages", "/showcase"],
  "/use-cases/patent-claims": ["/docs/patents", "/use-cases/research-papers", "/docs/legal", "/showcase"],
  "/use-cases/research-papers": ["/guides/ai-pdf-summarizer", "/docs/research-papers", "/use-cases/pdf-data-extraction", "/showcase"],
  "/use-cases/document-search": ["/use-cases/documentation-chatbot", "/guides/literature-review-matrix", "/docs/check-sources", "/docs/limits"],
  "/use-cases/documentation-chatbot": ["/use-cases/document-search", "/guides/owners-manual", "/docs/other-apps", "/docs/document-graphs"],
  "/use-cases/pdf-data-extraction": ["/docs/check-sources", "/docs/docling", "/use-cases/research-papers"],
};

export interface RelatedLink {
  path: string;
  label: string;
  summary: string;
}

/** The links of one page, in order; a page with no list gets none. */
export function relatedTo(path: string): RelatedLink[] {
  return (RELATED[path] ?? []).map((to) => {
    const said = GUIDES.find((g) => g.path === to) ?? PAGES[to];
    if (!said) throw new Error(`src/lib/related.ts: ${path} leads to ${to}, which has no words in GUIDES or PAGES`);
    return { path: to, label: said.label, summary: said.summary };
  });
}
