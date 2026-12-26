# Facts ledger: manualyst-vs-gemini-notebook

**Folded (2026-12-12).** The post is gone: on the owner's call ("fold or drop"; the coordinator chose fold) it
was folded into the comparison page, `/compare/notebooklm` (`src/lib/compare.ts`), and its address
`/blog/manualyst-vs-gemini-notebook` answers a permanent redirect (308) there (`vercel.json` `redirects`). Every
line of the post was read against the page; what the page did not already say and still holds moved there:

| What moved | Where it is now | Source |
| --- | --- | --- |
| "A study notebook for a course fits Gemini Notebook well; the owner's manuals of your car, your dishwasher and your drill, and the answers you will act on, fit Manualyst." (the post's "Using both") | the FAQ answer "Can I use both?" (and so the page's FAQPage) | the post as approved on 2026-11-30; a judgment of fit, no new fact about either product |
| Manualyst has no phone app (the post's trade-offs) | the "Where it runs" row: "with no phone app" | the post's own line ("It has no phone app (from the source, a private link reaches your phone)"); site `src/pages/llms.txt.ts` ("Not available: Windows (planned), phone apps, ..."); site `/docs/phone` (phone access is a private link, from the source) |
| How to set up a profile: Owner's manuals (the link e062be4 added to the post) | the "Your exact item" row links `/docs/manuals` | site `src/pages/docs/manuals.md` |
| Interactive pages and Check sources, each linked (the post linked `/docs/interactive-pages` and the Check sources post) | the "What it makes from your sources" row links `/docs/interactive-pages`; the "Checking numbers and quotes" row links `/docs/check-sources` | site docs pages |

On 2026-12-25 the answer "Can I use both?" was reworded: papers and reports come before the owner's manuals. The page's
heading, its description and the order of its lists changed the same day. One line is new there: a paper's claims are
kept apart from its evidence (site `/docs/research-papers`, "What it changes"). Nothing about Google's tool changed.

Everything else in the post the page already said, in its cards, table, prose or FAQ (citations by printed page,
Check sources with no model call, recordings and YouTube transcribed on the Mac, papers, patents and court
papers, the profile, interactive pages, other languages and drawings, the library on the Mac, the requirements
sentence, no audio or video overviews; and on Google's side the Studio list, 80+ languages, interactive sites,
Google Docs, Slides and Sheets, Drive sync, public YouTube videos with captions, the free start in a browser and
on Android and iPhone, the HIPAA listing, uploads to Google and the privacy page). Not moved: the post's own
reading dates (the page keeps its own, `CHECKED`). The post's calendar row is gone with it; the calendar's
"Folded posts" note keeps the record. The tables below are the post's ledger as it was.

The post was written and approved on 2026-11-30, before it had a ledger; its sources then were the links in
the post. This ledger covers the update of 2026-12-12, when the post and the comparison page
(`src/pages/compare/notebooklm.astro`) were brought up to 0.1.13 and the page was reframed so Manualyst leads
(the review of 2026-12-12). It lists the facts of both: the post's lines first, then the page's.

App commit: 8ec5e6f47c56fc574da96de880785d1fae4bb52f (app main on 2026-12-12, after the 0.1.13 release commit 7613662)
Read on: 2026-12-12. Every Google, Apple and Anthropic page below was opened on that day.

Status words: "verified in repo" as in the blog skill. For another company's page, "read on the page": the
page said it, in the words quoted, when it was opened on 2026-12-12. None of Google's help pages shows a date of
its own (only the footer's copyright year).

Short names: NOTES-x is `desktop/release-notes/vx.md` at the app commit. ROW is a README.md Status row, by its
first words.

## Google, Apple and Anthropic, read on 2026-12-12

| Fact as written | Source | Status |
| --- | --- | --- |
| NotebookLM renamed Gemini Notebook in July 2026 ("We're renaming NotebookLM to Gemini Notebook.") | https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/ (dated 16 July 2026) | read on the page |
| "Sign up at no charge" with a Google account; paid plans raise the limits | https://support.google.com/gemininotebook/answer/16213268 ("Sign up at no charge by using your gmail account"; "higher limits and more features") | read on the page |
| 50 sources per notebook on the free plan, more on paid plans; limits "Subject to Change" | same page, its limits table ("No AI plan": 50) and heading "Usage Limits (Subject to Change)" | read on the page |
| Apps for Android 10 and up | https://support.google.com/gemininotebook/answer/16296687 ("running Android 10 and up") | read on the page |
| The mobile app takes fewer kinds of source and does not yet make notes, mind maps, reports or data tables | same page ("Only PDF, Website, YouTube, Audio, Copied Text, and odt, rtf, hwp, and hwpx files are supported as source types.", read again on 2026-12-25; "Generating notes, mind maps, reports, or data tables are not yet available") | read on the page |
| iPhone and iPad with iOS 17 or later (the help page names no iOS minimum) | https://apps.apple.com/us/app/gemini-notebook/id6737527615 ("Requires iOS 17.0 or later.", seller Google LLC) | read on the page |
| Audio and Video Overviews, mind maps, reports, data tables, flashcards, quizzes, slide decks, infographics | https://support.google.com/gemininotebook/answer/16206563 (the Studio list) | read on the page |
| Audio Overviews in "80+ languages" | https://support.google.com/gemininotebook/answer/16212820 ("You can generate Audio Overviews in 80+ languages.") | read on the page |
| Interactive sites | https://blog.google/innovation-and-ai/products/gemini-notebook/interactive-sites/ (dated 16 November 2026; "can turn your sources into interactive sites") | read on the page |
| Comics | https://blog.google/innovation-and-ai/products/gemini-notebook/comic/ (dated 8 December 2026) | read on the page |
| Google Docs, Slides and Sheets, PDF and other common document formats, images, audio, web pages, ePub, YouTube videos, pasted text; up to 500,000 words or 200 MB per source | https://support.google.com/gemininotebook/answer/16215270 (the source type list; "up to 500,000 words or up to 200MB for uploaded files") | read on the page |
| Only public YouTube videos with captions | same page ("Only public YouTube videos with captions, either user-uploaded or auto-generated, are supported.") | read on the page |
| Drive files kept in sync | same page ("Sources imported from Google Drive are auto-updated and will sync every few minutes.") | read on the page |
| Sources are uploaded to Google | same page ("uploaded files") | read on the page |
| Citations are "direct quotes, text, and images from your sources"; hover for the full quote; select to go "directly to the quote"; no page numbers | https://support.google.com/gemininotebook/answer/16179559 (the page does not mention page numbers) | read on the page |
| You can pick which sources answer a question | same page ("Select which sources in your notebook the model should use to answer your questions.") | read on the page |
| Slide decks "may contain visual or factual inaccuracies"; "sources are not taken into account during revisions" | https://support.google.com/gemininotebook/answer/16757456 | read on the page |
| Sharing: restricted, anyone with a link, public; chat view "hides sources and artifacts" but viewers may still reach them | https://support.google.com/gemininotebook/answer/16322204 ("Chat view hides sources and artifacts, but does not completely revoke a viewer's access to them.") | read on the page |
| "The content in Gemini Notebook will not be used to directly train our foundational AI models", unless you give feedback; Workspace: "will not be reviewed by human reviewers" | https://support.google.com/gemininotebook/answer/17004255 | read on the page |
| Gemini Notebook Enterprise on Google Cloud's HIPAA list | https://docs.cloud.google.com/docs/security/compliance/hipaa (the section "Last updated: 2026-11-11") | read on the page |
| FedRAMP High authorized through Gemini for Government; Standalone Gemini Notebook Enterprise among services that "aren't authorized for FedRAMP High or IL4" | https://docs.cloud.google.com/docs/security/compliance/deploy-gemini-gov (no date shown on this reading) | read on the page |
| An API and MCP server in "early access Public Preview" for personal accounts | https://developers.google.com/notebook/docs (no date shown on this reading) | read on the page |
| Anthropic's terms do not prevent "an end user from signing in to the unmodified Claude Code binary with their own Claude subscription" | https://code.claude.com/docs/en/legal-and-compliance, "Authentication and credential use" | read on the page |

## Manualyst, at the app commit

| Fact as written | Source | Status |
| --- | --- | --- |
| A Mac app, macOS 13 or later, Apple silicon and Intel | NOTES-0.1.12, "macOS 13 is the minimum" | verified in repo |
| Manualyst is free; answers run through Claude Code with a Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan has no Claude Code (12 December 2026, replacing "no free tier") | the site's requirements sentence, sourced in content/sources/claude-plan.md (app lib/claude.mjs runEnv; https://claude.com/pricing read 2026-12-12) | verified in repo and on the page |
| From 0.1.16 no account to download, run or update; sharing a page through a private link needs one (16 December 2026, replacing "to download, update and share") | `src/config.ts` ACCOUNT and FREE_DOWNLOAD; the app README's Status row "Downloads and updates without an account"; ROW "Share link" | verified in repo |
| Recordings and YouTube links transcribed on the Mac (Apple silicon, macOS 14 or later), cited by the moment and played from there; caption files without audio | NOTES-0.1.4; NOTES-0.1.5, "Transcripts without a recording", "Recordings over an hour" | verified in repo |
| Up to 9 hours 45 minutes, a YouTube video up to 4 hours | NOTES-0.1.5, "Recordings over an hour" | verified in repo |
| Speakers labeled after a one-time setup, and named | NOTES-0.1.5, "Speaker labels from the app"; NOTES-0.1.11, "Names for a recording's speakers" | verified in repo |
| A YouTube video's comments as a document, one thread a page; from 0.1.13 in the document graph | NOTES-0.1.11, "A YouTube video's comments"; NOTES-0.1.13, "A video's comments reach the document graph" | verified in repo |
| Patent claims kept apart from the description | NOTES-0.1.3, "Patents" | verified in repo |
| A legal paper's allegations kept apart from what a court ordered | NOTES-0.1.10, "A Legal kind" | verified in repo |
| Quick Card, Interactive Guide and Animated Explainer from one button each | NOTES-0.1.3, "Artifacts from the start" | verified in repo |
| Any page on request (a checklist, a calculator, a quiz); a page's references open the page; the page check in headless Chrome | `prompts/artifact.md` (one self-contained interactive page, its modules chosen by content); ROW "Artifact bridge"; ROW "Page check (`check_output`)" | verified in repo |
| The Map of the documents, with a document graph (graphify, Apple silicon) | NOTES-0.1.5, "Document graphs", "Map of the documents" | verified in repo |
| Share link: encrypted on the Mac, 1, 7 or 30 days, revocable, an approved account, not the Publish setting from 0.1.13, tested against stand-ins | NOTES-0.1.11; NOTES-0.1.13, "Share link works with Publish turned off"; ROW "Share link" ("nothing has run against the real service yet") | verified in repo |
| Check sources looks up each value with a unit and each quote on the page it cites, with no model call | NOTES-0.1.4; ROW "Check sources for chat answers (#49)" | verified in repo |
| From 0.1.15 the app can make a key-protected link to itself for your own phone (16 December 2026, replacing "from the source") | the site's `/docs/phone`; the app's `desktop/release-notes/v0.1.15.md` ("A phone link") | verified in repo |

## Update of 2026-12-12 (the content review for AI search), app commit 528bfb3

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| "using your own Claude plan or API key" | site src/config.ts REQUIREMENTS and its ledger content/sources/claude-plan.md | verified in repo |
| An empty chat makes a Quick Card, an Interactive Guide or an Animated Explainer of a whole project, every value with its page, and Check sources checks it | README.md Status "Patent kind, and the Quick Card, Interactive Guide and Animated Explainer buttons (#80)"; site docs/interactive-pages.md and its ledger | verified in repo |
