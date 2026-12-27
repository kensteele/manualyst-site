# Facts ledger: patent-claims

Read on: 2026-12-14

The page /use-cases/patent-claims targets "patent claim chart" (Semrush 480 a month, KD 5), with "patent claim", "how do dependent claims work in patents", "what are claims in a patent", "which ai is best for patent", "patent analysis tools" and "patent claims explained" as secondary phrases. Short names: PATENTS is `src/pages/docs/patents.md`; PAGES is `src/pages/docs/interactive-pages.md`; CHECK is `src/pages/docs/check-sources.md`; GRAPHS is `src/pages/docs/document-graphs.md`; INDEX is the FAQ of `src/pages/index.astro`; RECORDS is `src/content/papers/patent-self-update.json` and `src/content/papers/patent-widget-profiles.json`, which the showcase pages render.

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| Docling reads a scan and cuts out the drawings on an Apple silicon Mac (added 2026-12-25) | app c2503b0 lib/doclingchoice.mjs `DOCLING_INTEL`; docs/docling, first paragraph | verified in repo |
| The claims are the numbered sentences that define what a patent covers; the description and the drawings explain it | PATENTS, "Questions", first answer; "What it changes", bullet 2 | verified in repo |
| Manualyst is a free Mac app; the app is a free download | INDEX, "Does it cost anything?"; `src/config.ts` REQUIREMENTS | verified in repo |
| It reads a patent you import and explains its claims in plain words, quoting the claim's words and citing the page with the claim number | PATENTS, "What it changes", bullets 2 and 3; "Questions", first answer | verified in repo |
| No opinion on infringement, validity or patentability; those are for a patent attorney or agent; not legal advice | PATENTS, opening and "Limits" | verified in repo |
| An embodiment described "for example" illustrates and does not limit the claims | PATENTS, "What it changes", bullet 2 | verified in repo |
| An answer says what a claim covers apart from what the description only shows | `src/pages/showcase.astro`, "Patents, claim by claim"; PATENTS, bullet 2 | verified in repo |
| Table: the front page holds the number and kind code, dates, applicant, assignee and inventors | PATENTS, "What it changes", bullet 1 | verified in repo |
| Table: the locator after the page: "(claim 15)", "(paragraph [0042])", column and lines of a granted patent when the page shows them, "(FIG. 3)" | PATENTS, "What it changes", bullet 3 | verified in repo |
| Table: drawings show the parts by reference numeral; "housing 120" ties a drawing to its text | PATENTS, "What it changes", bullet 4 | verified in repo |
| A dependent claim narrows an independent claim; the assistant tells the two apart | PATENTS, "What it changes", bullet 2 | verified in repo |
| A suggested question asks for the independent claims in plain words; another for the drawing of the main embodiment and its numbered parts | PATENTS, "What it changes", last paragraph | verified in repo |
| One showcase page has a section on what its three independent claims cover; the other builds up the patent's single claim piece by piece | RECORDS, `explainer.sections` ("What the three independent claims cover"; "What the single claim covers, built up piece by piece") | verified in repo |
| A patent claim chart is a table that sets out a claim element by element, each beside the thing it is being compared with | A general definition of the term, not a claim about Manualyst; the page says next that Manualyst has no claim chart feature (true of 0.1.14: an empty chat has three buttons, docs/interactive-pages) | general definition |
| Manualyst has no claim chart feature of its own; %APP_VERSION% has no claim chart button | PAGES, opening and "What each makes" (the three buttons of an empty chat, none a claim chart); no docs page names a claim chart. An inference from what the docs list, listed under "Needs the owner" | verified in repo |
| A document graph of a patent project maps claims, which claim depends on which, the elements and steps each claim comprises and the figures that show each element, each relation with its page; it is optional | PATENTS, "Checking an answer"; GRAPHS, opening ("A project works without one") | verified in repo |
| macOS 13 or later, Apple silicon or Intel | `src/pages/docs/install-mac.md`, opening | verified in repo |
| Claude is not required: answers run through a model in LM Studio or Ollama (from 0.1.18), or through Claude Code with your own paid Claude plan or an Anthropic API key | `src/config.ts` REQUIREMENTS; INDEX, "What do I need to run Manualyst?" | verified in repo |
| New project in the project menu; add the PDF or a link to it; Kind "Patents" under "A set of documents"; or Claude chooses the kind from the pages | PATENTS, "Choosing it" | verified in repo |
| A reference opens its page | PATENTS, "Checking an answer" | verified in repo |
| A scanned patent needs Docling, which reads the text in the scan and cuts out the drawings | PATENTS, "Choosing it" | verified in repo |
| A US patent's pages are numbered by PDF page, since a granted patent prints column numbers | PATENTS, "What it changes", second to last paragraph | verified in repo |
| The three buttons make a Quick Card, an Interactive Guide or an Animated Explainer, covering the problem, how the invention works with its drawings and numbered parts, the independent claims and the key dates; every value and quote with its page reference | PATENTS, "Explainers of patents"; PAGES, opening | verified in repo |
| Two granted patents on the showcase, one chat each: US 9,256,420 B2 (a device that updates its own software and retries when the new software will not boot) and US 9,654,589 B2 | PATENTS, "Explainers of patents" | verified in repo |
| The first explainer runs the loop of claim 1 with every step tied to its claim and page; the second marks what only the description shows as described, not claimed | RECORDS, `summary` | verified in repo |
| Builds of 39 and 40 minutes, $14.70 and $17.74, Fable 5.2 at high effort, API-equivalent; on a plan, usage and not a bill | PATENTS, "Explainers of patents" and "What it costs" | verified in repo |
| Check sources looks up each quotation word for word on the cited page, and each value with a unit; plain code, no model, costs nothing | PATENTS, "Checking an answer"; CHECK, opening | verified in repo |
| 94 of 94 and 66 of 66 quotations found word for word on the cited page | PATENTS, "Explainers of patents"; RECORDS, `check.quotes` | verified in repo |
| Check sources does not check what a claim covers in law | PATENTS, "Checking an answer" | verified in repo |
| No tool shown to be best; Manualyst has not been measured against the others | INDEX, "Which AI is best at reading PDFs?" (said there of reading PDFs) | verified in repo |
| Status, owner and term change after publication; without web lookup the assistant knows only the project's documents; with it, the patent offices' own records and Google Patents, with the date | PATENTS, "What it changes", bullets 5 and 6; "Limits" | verified in repo |
| Instructions to a model, not a guarantee: an answer can misread a claim or a scanned column | PATENTS, "Limits" | verified in repo |
| For granted patents, published applications and papers from their file history; A1 or A2 a published application, whose claims can still change, B1 or B2 a granted patent | PATENTS, opening and "What it changes", bullet 1 | verified in repo |
| A 59-page published application: Quick Card 8.6 minutes, $5.19; 27 of 30 quotations found, none not found | PATENTS, "Explainers of patents"; app README, row "Patent kind, and the Quick Card, Interactive Guide and Animated Explainer buttons (#80)" | verified in repo |
| What goes to Claude: the question, the project's context and the pages read; after an import Claude reads parts of the patent to draft the questions and describes the drawings of a small document (from 0.1.19 only if Claude Code is used: set up, and not set to Never use it in Settings) | PATENTS, "What leaves your Mac" | verified in repo |
| The patent, the search index and the chats stay in the library on the Mac | PATENTS, "What leaves your Mac"; INDEX, "Where do my documents go?" | verified in repo |
| The kind adds no Claude run of its own; drafting 14 to 15 seconds and $0.12 to $0.21; 54 and 55 drawings about 2 minutes and $1.26 to $1.32 | PATENTS, "What it costs" | verified in repo |
