# Facts ledger: document-search

Read on: 2026-12-25

The page /use-cases/document-search. It links no page outside the site. Short names: LIMITS is `src/pages/docs/limits.md`; HOW is `src/pages/how-it-works.astro`; CHECK is `src/pages/docs/check-sources.md`. App is the 0.1.17 release branch at 27054ea.

| Fact as written on the page | Source (site file and section, or app file) | Status |
| --- | --- | --- |
| Answers from the documents imported, one project at a time; the web only when ticked | LIMITS, "What does Manualyst do?" and the table's Answers row | verified in repo |
| The page number printed in the document; "pdf-N", its place in the file, where none is printed; a tap opens it | LIMITS, "How does a citation name the page?" | verified in repo |
| Where the documents say nothing, the assistant says so | HOW, "Ask" | verified in repo |
| Page search: the Search button of a project, "Search the pages of this project's documents" | App public/index.html, `#pageSearch` and the dialog "Search pages"; app README Status row "Page search in the web UI (#44)" | verified in repo |
| Up to 20 pages, best first, each with a piece of its text and where it matched: text, heading, figure description or machine translation | App public/index.html (`n=20`, "best first", the four names in `WHERE`); lib/manual.mjs `matchesOf` | verified in repo |
| As installed: no model, nothing sent, no cost | App server/server.mjs, `GET /api/search`, and lib/shelf.mjs `searchFor`: the library's own ranking, unless hybrid search is set up | verified in repo |
| A search by meaning as an option set from a shell, with an embedding model on the Mac that writes no answers; no switch for it in the app | `src/pages/docs/claude-plan.md`, the local model section ("the optional hybrid search"; "Neither writes answers"); app lib/embed.mjs (off unless set in the environment, and only an address on this computer) and desktop/lib/settings.mjs (the app's settings hold none for it) | verified in repo |
| It matches words, so a page that says it in other words can be missed; "No page matched. Try other words: the documents may name it differently." | App public/index.html, the empty result | verified in repo |
| A project's documents are ranked together | HOW, "Search" | verified in repo |
| What it reads: PDF, Word, HTML, Markdown, text; pictures and scans by OCR; websites, 25 pages unless you choose more; recordings and YouTube links; a folder or a zip | LIMITS, "Which files and sources can it read?" | verified in repo |
| Code: a public GitHub repository or a folder of code, through read-only tools that you allow; not in page search | `src/pages/docs/index.md` (Local tools); LIMITS (no private repositories) | verified in repo |
| Not read: Excel and PowerPoint files; no company drive, chat, file server or email | LIMITS lists what is read and none of these; the app at 27054ea has no connection to a cloud drive in lib or server | verified in repo |
| Word, HTML, scans, tables and figures need Docling, on Apple silicon; on macOS 13 a scanned PDF can fail to import | LIMITS; `src/pages/docs/docling.md`, "Scanned pages" | verified in repo |
| A folder is imported after a list of what is taken and what is skipped | LIMITS, "Folders" | verified in repo |
| Figures described and pages translated; in a large document both wait for your go, after an estimate | LIMITS, "Where are my documents kept?"; HOW | verified in repo |
| Check sources: on request, plain code, a heuristic; "not found", never "wrong" | CHECK, opening and "Reading the report" | verified in repo |
| What stays and what goes to Claude | LIMITS, "Where are my documents kept?" | verified in repo |
| No limit given on the number of documents | LIMITS, the table | verified in repo |
| macOS 13 or later; Claude is not required: a model in LM Studio or Ollama (from 0.1.18), or own paid Claude plan or an Anthropic API key; a free download | `src/config.ts` REQUIREMENTS and FREE_DOWNLOAD | verified in repo |
| The sample searches and questions ("warranty exclusions", "Which of these reports give a figure for water use") | Wordings to type, not runs | the page itself |
