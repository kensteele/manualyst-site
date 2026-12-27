# Facts ledger: pdf-data-extraction

Read on: 2026-12-14; the rows on Docling's size and on CSV again on 2026-12-25, for 0.1.17

Targets "PDF data extraction", with "extract tables from PDF" (the AI-prompt cluster "PDF Data Extraction and Parsing"); no volume was given in the task, and the page states none. The page says what the app does with a PDF's tables and figures (question and answer with the page cited, then Check sources), and says plainly that it is not a bulk CSV export (from 0.1.17 one table of an answer can be saved as CSV).

Short names: "docs/x" is the site's `src/pages/docs/x.md`; CS-POST is `src/content/blog/check-sources.md`; DL-POST is `src/content/blog/building-on-docling.md`; README is the app's README.md, its Status table, read on 2026-12-14.

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| On macOS 13 a scanned PDF can fail to import (added 2026-12-25) | app e25ba9d desktop/release-notes/v0.1.17.md, Fixes, first item; docs/docling, "Scanned pages" | verified in repo |
| Manualyst is a free Mac app | `src/config.ts` REQUIREMENTS; docs/index, first paragraph | verified in repo |
| Docling rebuilds a PDF's tables as rows and cuts out its figures | docs/docling, first paragraph; `src/pages/how-it-works.astro`, "Import" | verified in repo |
| An answer cites the page number printed in the document, such as "p. 251", and a tap opens that page | docs/manuals, first paragraph | verified in repo |
| Check sources looks each value up on the page it cites | docs/check-sources, first paragraph | verified in repo |
| Values such as a torque, a fuse rating, a percentage | docs/check-sources, "Under an answer" | verified in repo |
| No command turns every table of a PDF into a CSV file or a spreadsheet; from 0.1.17 a table of an answer can be saved as CSV, with a last column, Sources | app c2503b0 desktop/release-notes/v0.1.17.md, New, "Save as CSV"; app c2503b0 public/index.html `addTableSave`, `saveTable`; lib/browser.mjs `tableFile`; scripts/chats.mjs `table` | verified in repo |
| The assistant writes interactive pages, such as a quick card or a guide, with a page reference on every value | docs/interactive-pages, first paragraph; docs/manuals, "Drawings, tables and other languages" | verified in repo |
| Docling is the open-source converter that reads a PDF's layout: tables come out as rows, columns read in order | docs/docling, first paragraph | verified in repo |
| Manualyst uses Docling's standard PDF pipeline with table structure in accurate mode | DL-POST, first paragraph | verified in repo |
| Setup installs Docling by default and asks first; about 890 MB to download and about 2 GB of disk, and it needs an Apple silicon Mac | docs/docling, "The question at setup" and "Which Docling"; app c2503b0 lib/doclingchoice.mjs `DOCLING_COST`, `DOCLING_INTEL` | verified in repo |
| Without Docling a PDF is read as text only: no tables as tables, no figures cut out or described | docs/docling, "Without Docling" | verified in repo |
| A 643-page owner's manual, 148 pages of it with tables, read in 83 to 87 seconds on a Mac | DL-POST, "Speed, and what we have not measured"; README row "Docling extraction" | verified in repo |
| Docling says where each picture is; Manualyst crops it at twice the PDF's resolution, so callout letters stay legible | DL-POST, "Every picture, cut out and kept" | verified in repo |
| Claude describes the figure with every label in it transcribed; the description is indexed with the page | DL-POST, "Pictures you can search" | verified in repo |
| Every figure of a document with fewer than 20 is described, and in a larger one the figures on pages with little text, where the picture is the content | DL-POST, "Pictures you can search"; docs/manuals, "Drawings, tables and other languages" | verified in repo |
| For a large document the descriptions wait for your go, after an estimate | docs/manuals, "Drawings, tables and other languages"; docs/claude-plan, "What it uses: measured runs" | verified in repo |
| The assistant can also look at any figure while it answers | docs/manuals, "Drawings, tables and other languages" | verified in repo |
| Download page, version %APP_VERSION%; Claude is not required: answers run through a model in LM Studio or Ollama (from 0.1.18), or through Claude Code with your own Claude plan or an API key | docs/quick-start, "What you need"; docs/manuals, step 1 | verified in repo |
| Import a PDF as a file or a link to one | docs/manuals, step 2 | verified in repo |
| Check sources under an answer lists each value next to a citation and says whether it is on the cited page | docs/check-sources, "Under an answer" | verified in repo |
| You can ask for a page in your own words, such as "a calculator for this table"; Create a Quick Card is a button of an empty chat | docs/interactive-pages, first paragraph and "What each makes" | verified in repo |
| A number in a table is often printed without its unit, which sits in the column header; the check reads the table cell by cell: a whole cell under a "%" header, the share in "n (p)", a rate printed as a fraction | CS-POST, "Reading numbers the way documents print them" (Tables); DL-POST, "Tables, cell by cell" | verified in repo |
| Each looser reading runs only after an exact match fails | CS-POST, same section, last paragraph | verified in repo |
| Journals such as The Lancet print "61·4%"; a raised dot between digits is read as a decimal point; a decimal comma is never read as one | CS-POST, same section (Raised decimal points) | verified in repo |
| A rounded match counts only when the document is more precise and the unit agrees, and is reported as rounded | CS-POST, same section (Rounding) | verified in repo |
| "61·4% (95% CI 58·2 to 64·5)" must match all three numbers in order, and "17/45 (38%)" both the counts and the share | CS-POST, "What it reports" | verified in repo |
| Check sources is plain code: no model reads anything, nothing is sent anywhere, and it costs nothing | docs/check-sources, first paragraph | verified in repo |
| The report says "not found on the cited page", never "wrong"; the usual reasons are a value written another way, or a value printed only in a drawing that has no description | docs/check-sources, "Reading the report" | verified in repo |
| The report can say a value is in a figure's description on the page or elsewhere in the project's documents | docs/check-sources, "Under an answer" | verified in repo |
| "number only": the number is on the cited page without the unit next to it, as when a torque table puts the unit in the column header | docs/check-sources, Questions, "What does number only mean in the report?" | verified in repo |
| On three guides, 142 of 144, 103 of 117 and 116 of 122 values were found on their cited pages, measured in November 2026 with no model | CS-POST, "How often it is right"; README row "Check sources" | verified in repo |
| A showcase clip shows the report on a guide for a laptop whose manual is printed in Ukrainian | `src/pages/showcase.astro`, clip "check-sources" and the clips' note | verified in repo |
| That report: 41 values, 23 found on the cited page, 13 in a figure's description, 3 not found when it was captured | CS-POST, the figure under "What it reports" (its alt text and caption) | verified in repo |
| After the manual's figures were described, the values not found on its two guides went from 8 to 0 and from 16 to 3; those numbers were printed only in drawings | CS-POST, "How often it is right", last item | verified in repo |
| An answer can still miss a page or misread a table; read the cited page before you rely on a number | docs/manuals, "Limits"; docs/research-papers, "Limits" | verified in repo |
| Check sources checks values with a unit, statistics written whole and quotes next to a page reference; a bare number with no unit is not checked | CS-POST, "What it does not do"; docs/research-papers, "Checking an answer" | verified in repo |
| The question, the project's profile and the pages the assistant reads go to Claude under your own plan or key; the PDF, the search index and chats stay in a folder on your Mac | docs/claude-plan, "What leaves your Mac"; `src/pages/index.astro` FAQ "Where do my documents go?" | verified in repo |
| A page the assistant wrote can be downloaded as a file | docs/interactive-pages, "Check sources, Share link and Print" ("Download saves the file") | verified in repo |
| A button beside each line of the report opens the page | docs/check-sources, "Under an answer" | verified in repo |
| When most pages of a PDF have no text of their own, Docling reads them with OCR on your Mac; OCR can slip on small print | docs/manuals, Questions, "Does it work with a scanned manual?" | verified in repo |
| OCR was measured on two scanned US patents of 91 and 85 pages; a scanned owner's manual has not been measured yet | DL-POST, "Speed, and what we have not measured" | verified in repo |
| Search reads the figure descriptions; in a long document they are written only after you start them | docs/manuals, Questions, "Can it find a part that only appears in a drawing?" | verified in repo |
| No model is called, so a check costs nothing and gives the same answer every time; it changes nothing: the answer and the chat stay as they were | CS-POST, Questions, "Does Check sources use AI to check the answer?"; docs/check-sources, first paragraph | verified in repo |
| The app is free and has no subscription of its own; from 0.1.18 a model in LM Studio or Ollama answers at no charge; from Claude, answers run through Claude Code with your own Claude Pro, Max or Ultra plan or an Anthropic API key | `src/config.ts` REQUIREMENTS; `src/pages/index.astro` FAQ "Does it cost anything?" | verified in repo |
| Two questions about a research paper came to $0.19 and $0.20, API-equivalent, measured on a Claude subscription; on a plan these count against its usage limits, with an API key they are what the API bills | docs/claude-plan, Questions, "How much of my plan does one question use?" | verified in repo |
