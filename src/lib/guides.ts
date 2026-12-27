// guides.ts: the question pages (src/layouts/Guide.astro), in one list, for the footer's "Guides" column
// (src/layouts/Base.astro) and the "Guides and comparisons" section of /llms.txt. Each answers one question people
// search for (the Semrush checklist of 14 December 2026, P2-5 to P2-8 and P3); test/static/guides.test.mjs holds the
// list to the page files, so a page cannot be built without a link here, nor a link left to a page that is gone.

export interface Guide {
  path: string;
  /** The footer's link text: short, and the question or topic as people say it. */
  label: string;
  /** One line for /llms.txt. */
  summary: string;
}

export const GUIDES: Guide[] = [
  { path: "/compare/is-notebooklm-free", label: "Is NotebookLM free?", summary: "Gemini Notebook's free plan, Google's US prices and limits, from Google's own pages, and where Manualyst fits" },
  { path: "/compare/notebooklm-source-limits", label: "NotebookLM source limits", summary: "sources per notebook on each plan, the size of one source, and what to do when a project outgrows a notebook" },
  { path: "/compare/chatpdf", label: "ChatPDF alternative", summary: "Manualyst, which cites the printed page, and ChatPDF side by side, from ChatPDF's own pages" },
  { path: "/claude/plan-and-limits", label: "Is Claude Code free?", summary: "which Claude plans include Claude Code, their US prices and limits, and why Manualyst does not require one" },
  { path: "/claude/install-claude-code-mac", label: "Install Claude Code on a Mac", summary: "Anthropic's install commands for a Mac, step by step, for those who want Claude to answer in Manualyst, which does not require it" },
  { path: "/claude/read-pdfs", label: "Can Claude read PDFs?", summary: "PDFs in Claude, the API, the pdf skill and Claude Code, and how Manualyst cites the printed page" },
  { path: "/claude/upload-limits", label: "Claude upload limits", summary: "Claude's file and PDF limits, from Anthropic's pages, and a library on your Mac past them" },
  { path: "/claude/videos-and-audio", label: "Can Claude transcribe audio?", summary: "what Claude takes in of an audio file or a video, from Anthropic's pages, and three ways to give it a transcript" },
  { path: "/guides/ai-pdf-summarizer", label: "AI PDF summarizer", summary: "summaries of a PDF that cite the page, and Check sources on their numbers and quotes" },
  { path: "/guides/literature-review-matrix", label: "Literature review matrix", summary: "what it is beside a synthesis matrix and an evidence table, a template to copy, and four papers filled in with the page of each cell" },
  { path: "/guides/lm-studio-ollama-rag", label: "LM Studio and Ollama RAG", summary: "asking your own documents with a model in LM Studio or Ollama: what the model needs, the steps, what is missing, and six models measured, failures included" },
  { path: "/guides/transcribe-recordings-mac", label: "Transcripts with timestamps", summary: "transcripts made on your Mac from recordings and YouTube links, cited by the moment" },
  { path: "/explainers/quick-reference-card", label: "Quick reference card maker", summary: "a one-screen quick reference card or a step-by-step guide made from a manual" },
  { path: "/use-cases/patent-claims", label: "Patent claims, explained", summary: "a patent's claims read with the column or page cited, and interactive patent explainers" },
  { path: "/use-cases/research-papers", label: "AI for research papers", summary: "a literature review or evidence synthesis of the papers you have, with the journal's page cited and the numbers looked up on it" },
  { path: "/use-cases/document-search", label: "AI document search", summary: "a question answered from your own documents with its page, or a search of the pages themselves, one project at a time" },
  { path: "/use-cases/documentation-chatbot", label: "Documentation chatbot", summary: "asking a product's manuals and docs site, with the page or section cited, on your Mac" },
  { path: "/use-cases/pdf-data-extraction", label: "PDF data extraction", summary: "table values and figures out of a PDF, each with the page it came from" },
  { path: "/guides/owners-manual", label: "Find your owner's manual", summary: "finding a product's manual online, then asking it questions with the page cited" },
];
