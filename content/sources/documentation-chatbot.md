# Facts ledger: documentation-chatbot

Read on: 2026-12-14

Targets "documentation chatbot", with "chat with documentation" and "AI chatbot for documentation" (the AI-prompt clusters "Document and AI Chatbot for Documentation"); no Google volume was measured for these phrases, and the page says nothing about volume. The page states what the app is for a reader of documentation, and says plainly that it is not a chatbot to embed on one's own website.

Short names: README is the app's README.md, its Status table, read on 2026-12-14; ROW-CRAWL, ROW-RULES, ROW-DOC, ROW-SETUP, ROW-DIALOG, ROW-CHAT and ROW-KIND are its rows "Site crawl imports", "Site crawl: the crawl's rules", "Site crawl: the document", "Site crawl: setup and the doctor", "Site crawl: the New project dialog", "Site crawl: the chat proposes more pages" and "Site crawl: the Website kind". POST is the site's `src/content/blog/release-0-1-14.md`. "docs/x" is the site's `src/pages/docs/x.md`.

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| Setup installs Docling after asking once, on an Apple silicon Mac (added 2026-12-25) | app c2503b0 lib/doclingchoice.mjs `DOCLING_INTEL`; docs/docling, first paragraph | verified in repo |
| Manualyst is a free Mac app; answers run through your own Claude plan | `src/config.ts` REQUIREMENTS; docs/index, first paragraph | verified in repo |
| Import a product's PDF manuals or crawl its docs site, then ask; each answer cites the page or section it read | docs/manuals, first paragraph; POST, "A site's address becomes pages you can ask about"; ROW-DOC (sections, each with its Source line) | verified in repo |
| It is not a chatbot you embed on your own website; no widget and no hosted chat for customers | No site file or README row describes an embed, a widget or a hosted chat; `src/lib/compare.ts` row "Where it runs" ("A Mac app ..., with no phone app. Your library is a folder on your Mac"); docs/phone ("The web UI listens on 127.0.0.1 only"). Stated as the coordinator's task for this page asks | verified in repo |
| A Mac app, macOS 13 or later, Apple silicon and Intel, with no phone app | `src/lib/compare.ts` row "Where it runs"; `src/pages/index.astro` FAQ "What do I need to run Manualyst?" | verified in repo |
| Its web UI listens on your own computer only | docs/phone, second paragraph | verified in repo |
| From 0.1.5, Claude Code, Claude Desktop or another MCP client on your Mac can search and read a project's documents through a read-only MCP server, with the tools Manualyst's own chats use | docs/other-apps, first paragraph | verified in repo |
| Six read-only tools: list the documents, show a document's sections, search, search by pattern, read pages, look at a figure | docs/other-apps, "What the other app gets" | verified in repo |
| From 0.1.15 the Mac app can make a key-protected link to itself for your own phone; there is no phone app | docs/phone, first paragraph; `src/pages/index.astro` FAQ "Is there a Windows version or a phone app?"; the app's `desktop/release-notes/v0.1.15.md` ("A phone link"); read on 2026-12-16 | verified in repo |
| Importable: PDF manuals and papers, Word, HTML, Markdown and text files, a link to one, photos and screenshots, recordings, and from 0.1.14 a website's crawled pages | `src/pages/index.astro` FAQ "Which documents can I import?"; docs/index, "Words used here" (a document) | verified in repo |
| Word and HTML files need Docling; setup installs it by default after asking once | docs/docling, first paragraph and "Without Docling"; `src/pages/index.astro` FAQ "What do I need to run Manualyst?" | verified in repo |
| A project holds one or more documents | docs/index, "Words used here" (a project) | verified in repo |
| Crawling a site came with the 0.1.14 release | POST, first paragraph | verified in repo |
| Download page, version %APP_VERSION%; Claude Code with your Claude plan or an API key | docs/quick-start, first paragraph; docs/manuals, step 1 | verified in repo |
| agent-browser is offered in Setup and Checks, about 9 MB, and is not part of the app's own download | POST, second paragraph and "A site's address becomes pages you can ask about"; ROW-SETUP | verified in repo |
| Paste the address in the Library or the New project dialog; a bare address crawls the site, 25 pages unless you choose more; an address with a path imports that one page | POST, "A site's address becomes pages you can ask about"; ROW-DIALOG | verified in repo |
| Crawl again brings the site's document up to date | POST, same section; ROW-DOC | verified in repo |
| When the site has a sitemap, Claude picks the pages most worth reading | POST, same section; docs/index, "Words used here" (a website project) | verified in repo |
| A crawl follows robots.txt unless, from 0.1.19, the user chooses to go on (app README.md row "Site crawl: a site that refuses, at the owner's own risk (0.1.19)", read 2026-12-26), stays within the start page's host and folder, and reads 500 pages at most | ROW-RULES ("robots.txt is honored for the agent Manualyst", "a crawl stays in its scope: the start page's host and folder after redirects", "25 pages by default and 500 at most") | verified in repo |
| A PDF keeps the page numbers printed in it; "p. 251", "p. iv"; "pdf-N" where no number is printed | docs/manuals, "Which page does p. 31 mean?" | verified in repo |
| A crawled site is cited by section (`sec-N`); each section starts with a Source line with the page's address | ROW-DOC ("One document per site (format md)", "Each page's sections stay its own, under the page's title, and start with a line Source: <the page's address>"; "kept every earlier section id"); `src/content/blog/building-on-docling.md`, "The page number printed on the page", item 4 (`sec-N` for Word, HTML, Markdown, text); POST ("Each page is cited with its address") | verified in repo |
| The Source link asks before it opens the live page | ROW-DOC ("which the viewer shows as a link that asks before it opens") | verified in repo |
| Word, HTML, Markdown and text files are split into sections at their headings (`sec-N`) | `src/pages/how-it-works.astro`, "Import"; `src/content/blog/building-on-docling.md`, same item | verified in repo |
| A recording is cited by the moment, such as "Talk 12:47", and the viewer plays it from there | docs/index, "Words used here" (a recording) | verified in repo |
| A tap on a citation opens that page | docs/index, "Words used here" (a citation); docs/manuals, first paragraph | verified in repo |
| With several documents, a reference names its document, such as "[Warranty p. 12]" | docs/manuals, "Which page does p. 31 mean?" | verified in repo |
| Check sources looks up each value and quote of an answer on the page it cites, with plain code and no model | docs/check-sources, first paragraph | verified in repo |
| A web page is read with Docling as its main content, without the site's navigation, sidebars and footer; notes and warnings, tables, code and tab panels are kept | docs/docling, "Web pages" | verified in repo |
| A crawled site becomes one document; each page's sections stay together under the page's title; adding pages appends sections, so references already saved keep pointing at the same place | ROW-DOC ("One document per site", "Adding pages appends sections, so the ids already cited stay") | verified in repo |
| Asked for something the crawled pages do not cover, the chat can look at the sitemap and propose pages; nothing is added until Add these pages is pressed | POST, "The chat proposes more pages, and you decide"; ROW-CHAT | verified in repo |
| A project made only of crawled sites is a Website project; its instructions tell the assistant to say a price or version is as of the crawl and to keep the site's own claims apart from what it documents | POST, "A project of crawled sites is a Website project"; ROW-KIND (Hermetic only, so written as what the instructions say, not as a measured result) | verified in repo |
| The Quick Card, Interactive Guide and Animated Explainer are worded for a site too | POST, same section; docs/interactive-pages, first section ("a crawled website (from 0.1.14)"); ROW-KIND | verified in repo |
| Manualyst is free, and its answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code | `src/config.ts` REQUIREMENTS, word for word | verified in repo |
| On a plan, answers count against its usage limits; with a key they are billed at the API's rates | `src/pages/index.astro` FAQ "Does it cost anything?" | verified in repo |
| Documents, search index and chats stay in one folder on your Mac; the question, the project's profile and the pages the assistant reads go to Claude under your own account | `src/pages/index.astro` FAQ "Where do my documents go?"; docs/claude-plan, "What leaves your Mac" | verified in repo |
| An answer can miss a page or misread a table; read the cited page before you act on a number | docs/manuals, "Limits" | verified in repo |
| The assistant knows only the documents in the project | docs/manuals, "Limits" | verified in repo |
| A crawl of 25 pages will not hold everything a large site says | POST, "The chat proposes more pages, and you decide" | verified in repo |
| Crawl again refuses when the site is rate limiting rather than shrink the document; a crawl that comes back much smaller is refused and the document stays as it was | POST, "A site's address becomes pages you can ask about"; ROW-DOC | verified in repo |
| Share link: a page the assistant made, through a private link that lasts 1, 7 or 30 days and can be revoked; documents, chats and projects are not shared | docs/interactive-pages, "Check sources, Share link and Print"; `src/lib/compare.ts` row "Sharing" | verified in repo |
| Where the documents say nothing, the assistant says so instead of filling the gap | docs/manuals, first paragraph | verified in repo |
| Guest links, a second link that could read and ask, were removed in 0.1.16, in the app and from the source; to show someone a result, share a page through Share link | the app's `desktop/release-notes/v0.1.16.md` ("Removed"), its README's Status row "Guest links off (#261)" and `scripts/access.mjs` (the answer of `manualyst access guest`), read at app 2329c15 on 2026-12-16 | verified in repo |
| With web lookup ticked for a message, the assistant can search and fetch public pages | docs/claude-plan, "What leaves your Mac" | verified in repo |
