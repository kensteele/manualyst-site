// doc-meta.ts: the <title> (before " | Manualyst", at most 48 characters) and the meta description (at most 165) of a
// docs page, where the page's own heading and description do not serve a search result: a heading such as "Patents" or
// "Use in other apps" is right inside the docs and says nothing in a list of results, and a description of 230
// characters is cut there. The page's H1, its text and its TechArticle keep the frontmatter's words, and a line here
// changes no page's date (src/lib/doc-dates.ts): it is not a change to the page's text. Every line says only what
// its page says. test/static/related.test.mjs holds the lengths.
export const DOC_META: Record<string, { title?: string; description?: string }> = {
  "/docs": {
    title: "Manualyst docs: install, import, ask, check",
    description: "How to install Manualyst on a Mac, import papers, reports, recordings and other documents, ask questions, and check each answer against the page it cites.",
  },
  "/docs/check-sources": {
    title: "Check sources: look up AI numbers and quotes",
    description: "Check sources looks up the quotes of an AI answer, and its values with a unit, on the pages they cite, with plain code and no second model, and says what is missing.",
  },
  "/docs/claude-plan": {
    description: "Claude is not required: how a model in LM Studio or Ollama, a Claude plan or an API key answers in Manualyst, what a question costs, and what leaves your Mac.",
  },
  "/docs/cli": {
    title: "The manualyst command line",
    description: "Every manualyst command for the terminal: import, search and read documents, check sources and save tables, with JSON output and exit codes for scripts.",
  },
  "/docs/docling": {
    title: "Docling on a Mac: tables, figures and OCR",
    description: "What Docling adds when Manualyst imports a PDF or a photo: tables, figures, page structure and OCR. Which Macs it needs, what it takes, and what to do if it fails.",
  },
  "/docs/document-graphs": {
    description: "A map of how a project's documents connect: parts, steps and facts, each with its page. What a graph needs, how to build one, and what it costs.",
  },
  "/docs/install-mac": {
    description: "How to install and open Manualyst on a Mac with macOS 13 or later, and set up a model in LM Studio or Ollama, or Claude, to answer. How the app updates itself.",
  },
  "/docs/interactive-pages": {
    title: "Interactive pages made from your documents",
    description: "Turn a paper, patent or manual into a Quick Card, an Interactive Guide or an Animated Explainer: what each makes, with its measured time and cost.",
  },
  "/docs/legal": {
    description: "Legal document review on your Mac: court papers, contracts and law, answers that cite the page and line, what leaves your Mac, and no legal advice.",
  },
  "/docs/limits": {
    description: "Manualyst in short answers: what it reads, what it costs, where documents are kept, how a citation names the page, and the limits that apply.",
  },
  "/docs/manuals": {
    title: "Ask your owner's manual and get the page",
    description: "Ask questions about an owner's manual and get the page number printed in it: cars, appliances, electronics and tools, recalls, drawings and other languages.",
  },
  "/docs/other-apps": {
    title: "PDF MCP server for Claude Code on a Mac",
    description: "Let Claude Code or another MCP client on your Mac search and read a project's PDFs through Manualyst's read-only MCP server, with the page numbers.",
  },
  "/docs/patents": {
    title: "Patent projects: claims, paragraphs, figures",
    description: "How Manualyst reads a granted patent or an application: claims apart from the description, the paragraph, claim or figure number with the page, no legal opinion.",
  },
  "/docs/phone": {
    title: "Use Manualyst from your phone",
    description: "Reach Manualyst on your own Mac from your own phone through a private, key-protected link: the phone button in the Mac app, or the tunnel from the source.",
  },
  "/docs/quick-start": {
    description: "Run Manualyst from source on a Mac: what you need, importing a document, asking from the terminal or in the web UI, and the setup utility.",
  },
  "/docs/recordings": {
    title: "Ask questions about recordings and videos",
    description: "Import audio, video and YouTube links as transcripts made on your Mac. Answers cite the moment, the viewer plays it from there, and speakers can be named.",
  },
  "/docs/research-papers": {
    title: "Research projects: claims, evidence, pages",
    description: "The Research kind, for papers, reports and theses: answers keep a paper's claims apart from its evidence and cite the page the journal printed.",
  },
};
