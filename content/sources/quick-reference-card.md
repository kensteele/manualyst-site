# Facts ledger: quick-reference-card
Read on: 2026-12-14
Targets "quick reference guide" (Semrush 590 a month, KD 37), with cheat sheet maker, quick reference card, how to write step by step instructions, step by step guide generator and sop maker as secondary phrases; the page's case is the Quick Card and Interactive Guide buttons, whose every value cites a page of the manual.

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| Manualyst is a free Mac app | `src/config.ts` (APP_IS) | verified in repo |
| Create a Quick Card, in an empty chat: one screen, a headline, the five to seven points that matter most as tiles that open to their detail and page, around one diagram or chart | `src/pages/docs/interactive-pages.md`, opening and "What each makes" | verified in repo |
| A quick reference card, cheat sheet and quick reference guide name the same thing: a short page of what you look up most | The page itself (a definition of the terms, no product claim); the doc calls the Quick Card "a one-screen quick reference card" (`src/pages/docs/interactive-pages.md`, opening) | verified on the page |
| The card is an interactive page built from the project's documents; every value and quote with its page reference | `src/pages/docs/interactive-pages.md`, opening | verified in repo |
| These cards are written through Claude Code with your own Claude plan or an Anthropic API key; a model in LM Studio or Ollama cannot make them, and does answer questions | `src/pages/guides/lm-studio-ollama-rag.md` ("What is not available with these models?"); `src/config.ts` (REQUIREMENTS) | verified in repo |
| New project in the project menu; add the manual, a PDF or a link to one; a project for the item; the item kinds | `src/pages/docs/manuals.md`, "How do I ask about my manual and get the page?" | verified in repo |
| The Quick Card is sent at once, with no note first | `src/pages/docs/interactive-pages.md`, "What each makes" and Questions | verified in repo |
| The page opens under the answer in a sandboxed viewer | `src/pages/docs/interactive-pages.md`, opening | verified in repo |
| A "Source: p. N" reference opens the page viewer at that page | `src/pages/docs/interactive-pages.md`, "Check sources, Share link and Print" | verified in repo |
| Check sources is under the page and in the viewer | `src/pages/docs/interactive-pages.md`, "Check sources, Share link and Print" | verified in repo |
| Quick Card measured 2 December 2026, default model: 5.4 to 8.9 minutes, $2.52 to $3.68, on a 31-page paper, a 3-document 547-page project and a 616-page manual | `src/pages/docs/interactive-pages.md`, "How long it takes, and what it costs" | verified in repo |
| Amounts are API-equivalent, as Claude Code reports them, one run each; on a plan they are usage, not a bill | `src/pages/docs/interactive-pages.md`, "How long it takes" and "Limits" | verified in repo |
| Interactive Guide: a map of the parts, about six to ten sections each built around a tappable diagram, step-through, table, calculator or chart, a table of contents with progress, a quick-reference card at the end; sent after a note with the time and cost, Send anyway | `src/pages/docs/interactive-pages.md`, "What each makes" and "How long it takes" | verified in repo |
| The Quick Card stays one screen | `src/pages/docs/interactive-pages.md`, "The look, from 0.1.14" | verified in repo |
| Interactive Guide of the 616-page project: 20.5 minutes, $9.65, 12 sections | `src/pages/docs/interactive-pages.md`, "How long it takes" | verified in repo |
| For a manual the guide covers what it is, how it works, how to use and look after it, and what to do when something goes wrong | `src/pages/docs/interactive-pages.md`, "What each makes" | verified in repo |
| You can ask in your own words ("a checklist for winterizing", "a calculator for this table"), or press Artifact under an answer | `src/pages/docs/interactive-pages.md`, "What each makes" | verified in repo |
| In an item project the assistant quotes messages, button names and menu paths as the manual prints them, and does not invent repair steps, wiring, part numbers or specifications it has not read | `src/pages/docs/manuals.md`, "What the item kinds change" | verified in repo |
| Where the documents are silent the assistant says so | `src/pages/how-it-works.astro`, "Ask"; `src/pages/docs/manuals.md`, opening | verified in repo |
| The three buttons work in every kind of project: a manual, research papers, patents, recordings, legal papers, a crawled website or other documents | `src/pages/docs/interactive-pages.md`, opening | verified in repo |
| It builds only from the documents you import, so an SOP must already be a document (PDF or Word can be imported) | `src/pages/docs/interactive-pages.md`, opening ("built from its documents"); `src/pages/index.astro` FAQ "Which documents can I import?" | verified in repo |
| The reference is the page number printed in the manual, so it matches the paper copy | `src/pages/docs/manuals.md`, opening | verified in repo |
| Check sources goes through a page value by value and quote by quote and reads tables cell by cell; on the cited page, in a figure's description there, elsewhere, or not found; plain code, no model, nothing sent | `src/pages/docs/check-sources.md`, opening, "Under an answer", "On a page the assistant wrote" | verified in repo |
| On three guides, measured on 27 November 2026, 142 of 144, 103 of 117 and 116 of 122 values were found on their cited pages | `src/pages/index.astro` (`meters`, FAQ "Which AI is best at reading PDFs?") | verified in repo |
| "Not found on the cited page", never "wrong"; open the page and look | `src/pages/docs/check-sources.md`, "Reading the report" | verified in repo |
| A page is a file in your library on your Mac | `src/pages/docs/interactive-pages.md`, "Limits" | verified in repo |
| Download saves the file, Copy copies it; Print prints a kit page with every section open, any other page opens in a tab to print from there; a dark device prints the page light | `src/pages/docs/interactive-pages.md`, "Check sources, Share link and Print" and "The look, from 0.1.14" | verified in repo |
| Share link: private link, encrypted on your Mac, 1 day, 7 days (the default) or 30 days, revocable; opens in a browser without installing anything | `src/pages/docs/share-link.md`, opening and "Sharing a page" | verified in repo |
| Sharing needs a free Manualyst account that has been approved; a page holding an identifier from the project's profile (a serial number or similar) is refused; a page can be up to 3 MB | `src/pages/docs/share-link.md`, "What you need" and "Limits for now"; `src/pages/docs/interactive-pages.md`, "Check sources, Share link and Print" | verified in repo |
| The showcase has a clip of an interactive guide the assistant wrote to check a laptop's Thunderbolt port (evidence card, rear and side ports, plug-in animation, a ticked step), from a laptop's manual; and a clip of Check sources on a page the assistant wrote | `src/pages/showcase.astro` (`clips`: "artifact", "check-sources"; the Clips note: the 12-page user manual of a laptop); the files are in `public/media/clips/` | verified in repo |
| The showcase holds no Quick Card of a manual | `src/pages/showcase.astro` and `src/pages/showcase/` (six explainers of papers and patents, six clips, none a Quick Card) | verified in repo |
| The sandbox: a frame with an origin of its own (step 4's "sandboxed viewer") | `src/pages/docs/interactive-pages.md`, "Safe to open" | verified in repo |
| A card is written by a model: read the cited page before relying on a value, and run Check sources | `src/pages/docs/interactive-pages.md`, "Limits" | verified in repo |
| A torque or a fluid capacity as values to read the page for; if the manual says to have the item serviced the assistant says so; it is not a technician | `src/pages/docs/manuals.md`, "Limits" | verified in repo |
