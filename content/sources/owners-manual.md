# Facts ledger: owners-manual
Read on: 2026-12-14
Targets "owner's manual" (Semrush 5,400 a month, KD 28, as given in the writer's task); secondary: owners manual, user manual pdf, car manual, how to find your car manual online, software user manual, manual ai. Searchers mostly want one specific manual, so the page leads with general steps to find it, then importing it into Manualyst.

Short names: MANUALS is the site's src/pages/docs/manuals.md; INSTALL is src/pages/docs/install-mac.md; DOCLING is src/pages/docs/docling.md; INDEX is src/pages/docs/index.md; PLAN is src/pages/docs/claude-plan.md; HOW is src/pages/how-it-works.astro; HOME is src/pages/index.astro; CONFIG is src/config.ts; R0114 is src/content/blog/release-0-1-14.md.

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| On macOS 13 a scanned PDF can fail to import (added 2026-12-25) | app e25ba9d desktop/release-notes/v0.1.17.md, Fixes, first item; docs/docling, "Scanned pages" | verified in repo |
| A manual's tables and drawings, and a scanned manual, need Docling, which runs on Apple silicon only (added 2026-12-25) | app c2503b0 lib/doclingchoice.mjs `DOCLING_INTEL`; docs/docling, first paragraph | verified in repo |
| Manualyst is a free Mac app; import a PDF, ask, and get the printed page | HOME (the page's description; "The printed page on every answer"); MANUALS opening paragraph | verified in repo |
| A quick start guide, the warranty or a spec sheet can be added beside the manual | MANUALS "How do I ask about my manual and get the page?" step 2 | verified in repo |
| A manual covers every variant; the profile says which one you have; an answer says when an "if equipped" passage could go either way | MANUALS "Your exact model: the profile" | verified in repo |
| A link to a PDF can be pasted in place of a file; it is fetched over https | MANUALS step 2 ("a PDF, or a link to one"); HOW "Import" ("A link is fetched over https") | verified in repo |
| Docling is installed by default by setup; a PDF most of whose pages have no text of their own is read with OCR on the Mac | MANUALS "Does it work with a scanned manual?"; DOCLING opening and "Without Docling" | verified in repo |
| OCR has been checked on two scanned patents, not yet on a scanned owner's manual | HOW, the paragraph under the Docling table ("checked on two scanned patents of 91 and 85 pages, not yet on a scanned owner's manual") | verified in repo |
| A PNG, JPEG, WebP or HEIC file becomes a document of one page; its text is read with OCR, so the few words of a rating plate can be searched | DOCLING "Photos and screenshots" | verified in repo |
| From 0.1.14, a site's address is crawled into one document, 25 pages unless you choose more; an address with a path imports that one page | INDEX (the website project paragraph); R0114 "A site's address becomes pages you can ask about" | verified in repo |
| macOS 13 or later, Apple silicon or Intel | INSTALL opening sentence | verified in repo |
| The current version (%APP_VERSION%) | CONFIG `APP_VERSION` (filled in by src/layouts/Guide.astro) | verified in repo |
| New project; add the PDF or a link to it | MANUALS step 2 | verified in repo |
| Kinds Vehicle, Appliance, Electronics, Tool, Something else; Claude chooses one from the documents if left to the app | MANUALS step 3 | verified in repo |
| Claude drafts the profile from your documents; what no source states stays "unknown" | MANUALS "Your exact model: the profile" | verified in repo |
| An empty chat suggests questions for the kind, such as "What does this error code mean?" for an appliance | MANUALS step 5 | verified in repo |
| /how-it-works follows a PDF from import to a checked answer; /docs/quick-start is for running from the source | HOW (its heading "From a PDF to an answer you can check"); src/pages/docs/quick-start.md opening | verified in repo |
| Every answer cites the page number printed in the manual, such as "p. 251"; a tap opens that page; it matches the paper copy | MANUALS opening paragraph | verified in repo |
| "p. 31" means the page printed 31, not the 31st sheet of the PDF; a page with no printed number is cited as "pdf-N", its place in the file | MANUALS "Which page does p. 31 mean?" | verified in repo |
| Where the manual says nothing, the assistant says so instead of filling the gap | MANUALS opening paragraph | verified in repo |
| The site's example: a 12-page laptop manual printed in Ukrainian; an English question finds the page; the quote stays in the original with a machine translation | HOW "Describe and translate" (the excerpt and its caption); MANUALS "Drawings, tables and other languages" | verified in repo |
| An answer can still miss a page or misread a table; read the cited page before acting on a number, a torque or a fluid capacity | MANUALS "Limits" | verified in repo |
| A dishwasher is an Appliance project | src/pages/docs/quick-start.md "First steps" (dishwasher.pdf imported with the appliance kind). The car as Vehicle follows MANUALS' own wording; a laptop as Electronics and a drill as Tool are the writer's reading of the kinds' names and need the owner's eye | verified in repo |
| The kind adds rules for that sort of item to every answer | MANUALS "What the item kinds change" | verified in repo |
| Vehicle: whether the manual says to keep driving, then the driveway checks | MANUALS, the kinds table, Vehicle row | verified in repo |
| Appliance: the manual's warnings about gas, shock, leaks or fire, then power, water, filters, seals | MANUALS, the kinds table, Appliance row | verified in repo |
| Electronics: power and cables, inputs, a restart, settings; a factory reset only last | MANUALS, the kinds table, Electronics row | verified in repo |
| Tool: the manual's safety warnings before any adjustment; torque and speeds quoted exactly | MANUALS, the kinds table, Tool row | verified in repo |
| The checks you can do yourself come before the ones that need a technician; no invented repair steps, wiring, part numbers or specifications | MANUALS "What the item kinds change" | verified in repo |
| "Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code." | CONFIG `REQUIREMENTS`, word for word | verified in repo |
| The app is a free download, with no account | CONFIG FREE_DOWNLOAD; INSTALL step 1 and "Do I need an account to use Manualyst?"; HOME FAQ "Does it cost anything?"; read on 2026-12-16 | verified in repo |
| The manual, its pages, the search index and chats are kept in one folder on the Mac; the question, the profile and the pages the assistant reads go to Claude under your own plan or key | MANUALS "What leaves your Mac"; HOME FAQ "Where do my documents go?"; PLAN "What leaves your Mac" | verified in repo |
| Answers come from a model in LM Studio or Ollama, or from Claude, through Claude Code with your own Claude plan or an API key; the assistant is told to read the pages before it answers | HOME ("Goes to the model that answers"); HOW "Ask" | verified in repo |
| No subscription of its own; on a plan, answers count against the plan's usage limits; with an API key they are billed at the API's rates | HOME FAQ "Does it cost anything?" | verified in repo |
| Vehicle answers: brakes, steering, airbags, tires, fuel, overheating or a red warning lamp | MANUALS, the kinds table, Vehicle row | verified in repo |
| A car's manual is large, so describing its drawings waits for your go, with an estimate first | MANUALS "Drawings, tables and other languages" ("such as a car's manual, that waits for your go: the app shows an estimate first") | verified in repo |
| Recalls: NHTSA by make, model and year for a vehicle | MANUALS "Recalls and the maintenance log" | verified in repo |
| If the manual says to have the item serviced, the assistant says so; it is not a technician | MANUALS "Limits" | verified in repo |
| A crawled site: pasted in the Library or the New project dialog; each page cited with its address; Crawl again brings it up to date; agent-browser is offered in Setup and Checks, about 9 MB | INDEX (the website project paragraph); R0114 | verified in repo |
| Word, HTML, Markdown and text files import, split into sections at their headings | HOW "Import" | verified in repo |

## General advice with no site source

These sentences are not facts about Manualyst and no site file states them. They were asked for by the writer's task ("general, true steps to find one"), are worded as where to look and not as a promise, name no maker and no address, and need the owner's eye before the page ships:

- The model number is on the product's label or rating plate (often on the back, the underside or inside a door), or in the settings of a device with a screen.
- A maker's own support site usually lists a model's manual, as a PDF, with that model's downloads or documents, if the maker publishes it.
- One PDF often covers several variants; check that it names your model.
- A copy from somewhere other than the maker may be for another model year or region.
- For a car: the glovebox usually holds the printed copy; a maker's owner site, if it offers manuals, lists them by model and year; a car's manual changes from year to year.
- Many software user manuals are websites, not files.
