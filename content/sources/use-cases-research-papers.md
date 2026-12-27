# Facts ledger: research-papers

Read on: 2026-12-14

The page /use-cases/research-papers targets "ai tools for literature review" (Semrush 720 a month, KD 40), with "best ai for research papers", "explain research paper", "literature review ai", "best ai for literature review" and "ai research paper summarizer" as secondary phrases. This file is named use-cases-research-papers.md because content/sources/research-papers.md is already the ledger of the docs page /docs/research-papers. Short names: RESEARCH is `src/pages/docs/research-papers.md`; PAGES is `src/pages/docs/interactive-pages.md`; CHECK is `src/pages/docs/check-sources.md`; GRAPHS is `src/pages/docs/document-graphs.md`; INDEX is the FAQ of `src/pages/index.astro`.

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| For an evidence synthesis, a table you ask for, with the page cited in each row; "Save as CSV" from 0.1.17 with a last column, Sources, that names the document and page a row cites; a table the assistant wrote, so check it against the pages (added 2026-12-25) | CHECK, "Save a table with its sources"; RESEARCH, "What it changes" (method, data, sample, limitations) | verified in repo |
| Finding the studies, choosing them and judging a method stay with the reader (added 2026-12-25) | RESEARCH, "Limits" (only the papers in the project; Check sources does not judge a method) | verified in repo |
| Docling needs an Apple silicon Mac (added 2026-12-25) | app c2503b0 lib/doclingchoice.mjs `DOCLING_INTEL`; docs/docling, first paragraph | verified in repo |
| Manualyst is a free Mac app; the app is a free download | INDEX, "Does it cost anything?"; `src/config.ts` REQUIREMENTS | verified in repo |
| It answers questions about the papers you import and cites the page number the journal printed; a tap opens that page | RESEARCH, opening and "Questions", first answer | verified in repo |
| It reads papers you already have; it is not a database of papers; it is not a place to discover papers | RESEARCH, "Choosing it" (you add the papers) and "Limits" ("knows only the papers in the project"). The site names no paper database of its own; the wording is the writer's, listed under "Needs the owner" | verified in repo |
| A project of the kind Research is for papers, preprints, reports, theses and notes; ask what a paper found, how, and on what evidence; every answer cites the page | RESEARCH, opening | verified in repo |
| Without web lookup the assistant knows only the papers in the project | RESEARCH, "Limits" | verified in repo |
| With web lookup ticked for a message: doi.org, arXiv, Semantic Scholar, PubMed and the publisher's page, for the published version of a preprint, corrections, retractions and later work; it says which statements came from the web | RESEARCH, "What it changes", bullet 4 | verified in repo |
| Claims apart from evidence: what the paper says it found, then the method, data, sample and analysis, and the limitations the authors state; abstracts and conclusions often say more than the results show, so it reads the results | RESEARCH, "What it changes", bullet 2 | verified in repo |
| When papers disagree: each one's method, population and measures before weighing them; which is newer and whether one answers the other | RESEARCH, "What it changes", bullet 3 | verified in repo |
| Names a paper by its authors and year; a new paper gets a short name such as "Vaswani 2017", which its page references use | RESEARCH, "What it changes", bullet 1 and the paragraph after the list | verified in repo |
| "p. 251" or "p. e878" when the PDF has a printed page number; the paper's name when the project holds several | RESEARCH, opening | verified in repo |
| The reference matches the paper copy | INDEX, "Which documents can I import?" ("so references match the paper copy") | verified in repo |
| macOS 13 or later, Apple silicon or Intel | `src/pages/docs/install-mac.md`, opening | verified in repo |
| Claude is not required: answers run through a model in LM Studio or Ollama (from 0.1.18), or through Claude Code with your own paid Claude plan or an Anthropic API key | `src/config.ts` REQUIREMENTS; INDEX, "What do I need to run Manualyst?" | verified in repo |
| New project in the project menu; add a PDF or a link to one, such as an arXiv page's PDF; Kind "Research papers" under "A set of documents", or leave it to the app | RESEARCH, "Choosing it" | verified in repo |
| The suggested questions: the main findings with citations, which papers disagree and on what, the methods and data of each, what evidence supports the central claim | RESEARCH, "What it changes", last paragraph | verified in repo |
| Read the cited page before you rely on a number | RESEARCH, "Limits" | verified in repo |
| Docling, installed by default, gives better tables and cuts out each figure, which Claude describes so a search finds a result shown only in a chart | RESEARCH, "Choosing it" | verified in repo |
| Check sources looks up each value with a unit and each quoted passage on the cited page, with plain code and no model; it costs nothing | RESEARCH, "Checking an answer" and "Questions"; CHECK, opening | verified in repo |
| Whole statistics: "1.54 (1.09-2.19)", "421/686 (61.4%)"; a value only in a figure's description or a table cell is reported as such; "not found on the cited page", never "wrong"; no judgment of a method | RESEARCH, "Checking an answer" and "Limits" | verified in repo |
| A document graph of a research project maps claims and the findings that support them, methods, datasets, measures, populations, interventions, limitations and cited works, each relation with its page | RESEARCH, "Checking an answer" | verified in repo |
| The graph is optional; graphify is a free tool that nothing installs without your click; a build is one Claude run for each page; a graph can miss something or tie two things together wrongly | GRAPHS, "What you need", "What it costs" and "Limits" | verified in repo |
| The three buttons make a Quick Card, an Interactive Guide or an Animated Explainer of a paper, covering the question, the method, each key result with its evidence, and the limits | RESEARCH, "Explainers of a paper, each cited to its pages" | verified in repo |
| A Quick Card is one screen to take in at a glance, with the five to seven points that matter most; the button is Create a Quick Card | PAGES, opening and "What each makes" | verified in repo |
| Four arXiv papers on the showcase, one chat each, with their titles and fields | RESEARCH, "Explainers of a paper"; `src/pages/showcase.astro`, "Research papers, made interactive" | verified in repo |
| Quotations found word for word: 65 of 65 (heat-walks), 68 of 70 with the other 2 over a page break (purcell-swimmer), 98 of 98 (oscillator-attention), 44 of 44 (bee-code) | RESEARCH, "Explainers of a paper"; `src/content/papers/<slug>.json`, `check.quotes` | verified in repo |
| Builds of 29 to 38 minutes and $7.45 to $12.62 each on Opus 5.5 at high effort, API-equivalent; on a plan, usage and not a bill | RESEARCH, "Explainers of a paper" and "What it costs" | verified in repo |
| No tool shown to be best; Manualyst has not been measured against the others | INDEX, "Which AI is best at reading PDFs?" (said there of reading PDFs) | verified in repo |
| Instructions to a model, not a guarantee: an answer can miss a paper or misread a table; without web lookup it cannot tell whether a preprint was published, corrected or retracted | RESEARCH, "Limits" | verified in repo |
| With several papers in a project, each reference names its paper as well as the page | RESEARCH, opening | verified in repo |
| A first question about a 31-page paper: 119 seconds, $1.21, 12 turns | RESEARCH, "What it costs"; app README, row "Research paper to an animated explainer (the MeterRouter trial)" | verified in repo |
| Drafting a project 9 to 15 seconds and $0.07 to $0.17; describing 7 to 21 figures $0.16 to $0.45 | RESEARCH, "What it costs" | verified in repo |
| The papers, the search index and the chats stay in the library on the Mac; the question, the project's context and the pages read go to Claude under your own plan or key; after an import Claude reads parts of the papers to draft the questions and describes the figures of a small document (from 0.1.19 only if Claude Code is used: set up, and not set to Never use it in Settings) | RESEARCH, "What leaves your Mac"; INDEX, "Where do my documents go?" | verified in repo |
