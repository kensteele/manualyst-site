# Facts ledger: notebooklm-source-limits

Read on: 2026-12-14 (every Google page, downloaded signed out from a US connection, its text searched as saved)

Why this page: Semrush checklist P2-6 and content plan row 4. "max sources for notebooklm" (Semrush 1,900 a month,
KD 42; no Google row), with "how many sources can you add to notebooklm" (320), "does notebooklm have a limit" (320),
"how many files can i upload to notebooklm" (210), "notebooklm source limit" (170) and "notebooklm limits" (210).

Short names. HELP is https://support.google.com/gemininotebook/answer/. SITE is this site's own pages.

| Fact as written on the page | Source | Status |
| --- | --- | --- |
| Sources per notebook: 50 free, 100 Plus, 300 Pro, 500 Ultra 20 TB, 600 Ultra 30 TB | https://support.google.com/gemininotebook/answer/16213268, row "All sources except notes" | verified on the page |
| Notes per notebook: 500, 500, 500, 600, 600 | https://support.google.com/gemininotebook/answer/16213268, row "Notes sources" | verified on the page |
| Notebooks per user: 100, 200, 500, 500, 500 | https://support.google.com/gemininotebook/answer/16213268, row "Notebooks" | verified on the page |
| Limits table headed "Usage Limits (Subject to Change)" | https://support.google.com/gemininotebook/answer/16213268 | verified on the page |
| Marketing page: "Up to 600 per notebook" for Google AI Ultra, no split | https://notebook.google/plans | verified on the page |
| "Sharing a notebook does not change the source limit for any collaborator." | https://support.google.com/gemininotebook/answer/16213268 | verified on the page |
| "Each source can contain up to 500,000 words or up to 200MB for uploaded files" | https://support.google.com/gemininotebook/answer/16215270 | verified on the page |
| Nothing says the per-source limit rises on a paid plan | https://support.google.com/gemininotebook/answer/16213268; https://support.google.com/gemininotebook/answer/16215270 | not stated on the page (the page says so) |
| Google Slides "up to 100 slides"; Google Sheets "limited to 100k tokens" | https://support.google.com/gemininotebook/answer/16215270 | verified on the page |
| YouTube: "Only public YouTube videos with captions"; transcript only; "There is no limit for the length of the video unless the caption file contains over 500,000 words." | https://support.google.com/gemininotebook/answer/16215270 | verified on the page |
| Websites: "Only the text content of the given HTML webpage is scraped"; images, embedded videos, nested pages not imported; paywalled pages not supported | https://support.google.com/gemininotebook/answer/16215270 | verified on the page |
| Audio transcribed at import; no speech not supported; no length limit stated beyond 200MB and 500,000 words | https://support.google.com/gemininotebook/answer/16215270 | verified on the page; length limit not stated |
| Mobile app: "Only PDF, Website, YouTube, Audio, Copied Text, and odt, rtf, hwp, and hwpx files are supported as source types." | https://support.google.com/gemininotebook/answer/16296687 | verified on the page, 2026-12-25; on 2026-12-14 the list ended at Copied Text |
| Usage "compute-based"; "the quota refreshes every 5 hours until you reach your weekly limit"; Plus two times, Pro four times, Ultra 5x or 20x Pro | https://support.google.com/gemininotebook/answer/17670842 | verified on the page |
| Work and school daily numbers: chats 50 to 5K a day, Audio Overviews 3 to 200 a day | https://support.google.com/gemininotebook/answer/16337734 ("Chats": "50/day / 200/day / 500/day / 1k/day / 5K/day"; "Audio Overviews": "3/day / 6/day / 20/day / 40/day / 200/day") | verified on the page |
| "Each notebook is independent. Gemini Notebook can't access information across multiple notebooks at the same time." | https://support.google.com/gemininotebook/answer/16206563 | verified on the page |
| Renamed from NotebookLM in July 2026 | https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/ | verified on the page |
| Manualyst: library folder on the Mac, grouped into projects | SITE index.astro FAQ ("Where do my documents go?"); docs | verified in repo |
| Manualyst's documentation gives no number of documents per project | SITE src/pages/docs/*.md, index.astro, how-it-works.astro searched for a per-project count: none | verified in repo (an absence; the owner has not stated a cap) |
| Manualyst documents: PDF, Word, HTML, Markdown, text, photos and screenshots, recordings, YouTube links; a website from 0.1.14 | SITE index.astro FAQ "Which documents can I import?"; src/content/blog/release-0-1-14.md | verified in repo |
| A recording up to 9 hours 45 minutes; a YouTube video up to 4 hours | SITE index.astro FAQ "Which documents can I import?" | verified in repo |
| An answer reads one project's pages; cites the printed page; the reference names the document when there are several | SITE how-it-works.astro ("limited to the one project"); CLAUDE.md of the app ("a ref names its manual when a project has several"); src/config.ts APP_IS | verified in repo |
| More than 12 documents shown by theme in interactive pages | SITE src/pages/docs/interactive-pages.md ("A project of more than 12 documents is shown as a collection, by theme, never document by document.") | verified in repo |
| Answers through Claude Code with Claude Pro, Max or Ultra or an Anthropic API key, or, from 0.1.18, through a model in LM Studio or Ollama; the plan's usage limits count when Claude answers | SITE src/config.ts REQUIREMENTS; the usage limits: SITE src/pages/docs/limits.md ("What does it cost?") | verified in repo |
