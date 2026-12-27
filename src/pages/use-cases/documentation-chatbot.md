---
layout: ../../layouts/Guide.astro
title: "A documentation chatbot that cites the page: ask a product's manuals and docs site"
metaTitle: "Documentation chatbot that cites the page"
description: "Manualyst, a Mac app, is a documentation chatbot for you, the reader: it answers from the manuals and docs site you import and cites the page. Not a site widget."
section: "Use cases"
published: "2026-12-14"
updated: "2026-12-26"
---

Manualyst is a free Mac app that works as a documentation chatbot for you, the reader: import a product's
PDF manuals or crawl its docs site, then ask in plain words. Each answer cites the page or section it read,
and runs through a model in LM Studio or Ollama or your own Claude plan. It is not a chatbot you embed on your own website.

## What kind of documentation chatbot is this?

It is a chat for the person reading the documentation, not for the company that publishes it. You
import the manuals and documentation you rely on into a project on your Mac, and you ask that project.

It is not a chatbot you put on your own website for your customers. Manualyst is a Mac app (macOS 13 or
later, Apple silicon and Intel) with no phone app, and its web UI listens on your own computer only. The
[comparison with Gemini Notebook](/compare/notebooklm) and [Phone access](/docs/phone) say where it runs.

| You want | Manualyst |
| --- | --- |
| To ask a product's manuals and docs yourself, and see the page behind each answer | Yes: this is what it is for |
| A chat widget on your own site that answers your customers | No: it is an app on your Mac, for you |
| To let Claude Code or Claude Desktop read the same documents | Yes, from 0.1.5, through a read-only MCP server on your Mac |
| A phone app | No. From 0.1.15 the Mac app can make a key-protected link to itself for your own phone |

## Which documentation can I chat with?

PDF manuals and papers, Word, HTML, Markdown and text files, a link to one, photos and screenshots,
recordings, and from 0.1.14 a website's crawled pages. Word and HTML files need
[Docling](/docs/docling), which setup installs by default after asking once, on an Apple silicon Mac.

A project can hold several documents, so a product's PDF manual, its release notes and its docs site
can sit in one project and answer together. The [docs index](/docs) lists every kind.

## How do I chat with a docs site?

Paste the site's address and let Manualyst crawl it. This came with
[the 0.1.14 release](/blog/release-0-1-14).

1. **Install Manualyst** from the [download page](/download/mac) (version %APP_VERSION%), and set up one way to answer: a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag), or Claude Code with [your Claude plan or an API key](/docs/claude-plan). Claude is not required.
2. **Install the crawler.** Open **Setup and Checks** and download agent-browser, about 9 MB. It is not
   part of the app's own download.
3. **Paste the site's address** in the Library or in the New project dialog. A bare address, such as
   example.com, crawls the site: 25 pages unless you choose more. An address with a path imports that one
   page.
4. **Add the PDFs** you have for the same product to the same project.
5. **Ask.** Tap a reference in the answer to read the page it came from.
6. **Press Crawl again** on the site's document when the site has changed.

When the site has more pages than your limit, Claude picks those most worth reading from their addresses and titles, if you use
Claude Code. Otherwise the crawl takes the site's own order. A crawl follows the
site's robots.txt [unless you choose otherwise](#what-if-the-sites-robotstxt-refuses-the-crawl), stays within the start
page's host and folder, and reads 500 pages at most. From 0.1.19 the project's settings and the top bar show how far it is.

## How is an answer cited?

By the place the assistant read it, in the form the document itself uses. A PDF keeps the page numbers
printed in it, so "p. 251" matches the paper copy. A site has no printed pages, so it is cited by section.

| Document | How an answer cites it | What a tap opens |
| --- | --- | --- |
| PDF manual | The page number printed in it, such as "p. 251" or "p. iv"; "pdf-N" where no number is printed | That page |
| Crawled site | A section of the site's document (`sec-N`); each section starts with a Source line with the page's address | The section; the Source link asks before it opens the live page |
| Word, HTML, Markdown or text file | A section, split at the file's headings (`sec-N`) | That section |
| Recording | The moment, such as "Talk 12:47" | The recording, played from there |

With several documents in a project, a reference names its document, such as "[Warranty p. 12]".
[Check sources](/docs/check-sources) then looks up each value and quote of an answer on the page it
cites, with plain code and no model.

## What does a crawl keep from a documentation page?

The page's own content, without the site around it. A web page is read with Docling as its main content,
without the site's navigation, sidebars and footer. Notes and warnings, tables, code and tab panels are
kept.

A crawled site becomes one document in your project. Each page's sections stay together under the page's
title. Adding pages later appends sections, so the references already saved in your chats still point at
the same place.

## What if the answer is on a page the crawl did not read?

The chat can propose more pages, and you decide. Ask for something the crawled pages do not cover, and
the assistant can look at the site's sitemap and propose pages to add. Nothing is added until you press
**Add these pages**.

A project made only of crawled sites is a Website project. Its instructions tell the assistant to say
that a price or a version is as of the crawl, and to keep the site's own claims apart from what it
documents. The three buttons of an empty chat, the
[Quick Card, Interactive Guide and Animated Explainer](/docs/interactive-pages), are worded for a site
too.

## Can it read a docs site on my own computer or network?

Yes, from 0.1.19, over plain http too. Type the address whole, such as `http://localhost:3000`, with **Crawl the site** ticked, and
press **Crawl anyway...**. A yes, at your own risk, opens that one address for that one crawl. It has to be given at the
Mac that runs Manualyst, not over the phone link.

Nothing is loaded from the internet during such a crawl, so a site that builds its text with a script from there reads as
empty, and the app says why. The document starts as **Not for publishing**. An answer from it sends passages to the model
you chose, as with any document. If you use Claude Code, Claude may also read the pages right after the crawl, for example to suggest questions.

## What if the site's robots.txt refuses the crawl?

Manualyst follows robots.txt, the file in which a site says what programs may read, so the crawl stops. From 0.1.19 you
can press **Crawl anyway...** and go on for that one crawl, at your own risk: the site's terms may forbid it, and the
site may block your computer. The page limit and the pause between pages stay, and the document says that robots.txt was
not followed.

## What if the site turns the crawl away?

From 0.1.19 you can let Manualyst try once more, at your own risk, with a browser that looks more like a person's. It needs
Crawl4AI, the second crawler in Setup and Checks. It may not get further either: it solves no captcha and signs in nowhere. What
works then is to open the pages in your own browser, save them as HTML files, and add those files to the project.

## What does it cost, and what leaves my Mac?

Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code. On a Claude plan, answers
count against its usage limits. With a key, they are billed at the API's rates.

Your documents, search index and chats stay in one folder on your Mac. Your question, the project's
profile and the pages the assistant reads go to the model you choose, to write the answer: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude, under your own account. [Your Claude plan, an API key or a local model](/docs/claude-plan) has the measured runs and the whole list of what leaves your Mac.

## What are the limits?

- An answer is written by a model: it can miss a page or misread a table. Read the cited page before you
  act on a number.
- The assistant knows only the documents in the project. A crawl of 25 pages will not hold everything a
  large site says.
- A crawled page reads as of the crawl. **Crawl again** brings it up to date, and refuses when the site
  is rate limiting rather than shrink the document.

## Questions

### Can I put this documentation chatbot on my own website?

No. Manualyst is a Mac app for the person who reads the documentation. It has no widget to embed and no
hosted chat for your customers. Its web UI listens on your own computer only. What you can share is a
page the assistant made, such as a guide or an explainer, through a private
[Share link](/docs/share-link) that lasts 1, 7 or 30 days and can be revoked. Documents, chats and
projects are not shared.

### Can I chat with documentation that is only online, not in a PDF?

Yes, from 0.1.14. Paste the site's address in the Library or the New project dialog, and Manualyst
crawls its pages into your project: 25 pages unless you choose more. The crawler, agent-browser, is offered in Setup and Checks and is about 9 MB. Each crawled
page keeps its address, so an answer points at the page it came from.

### Does the chatbot cite where each answer comes from?

Yes. An answer about a PDF cites the page number printed in it, such as "p. 251", and a tap opens that
page. An answer about a crawled site cites the section it read, and each section starts with the
address of its page. Where the documents say nothing, the assistant says so instead of filling the gap.
Check sources then looks up each value and quote on the page it cites.

### Can other people ask my documentation chatbot?

No. Manualyst answers for the person at the Mac, through that person's own model in LM Studio or Ollama, or Claude plan. To show someone a
result, share a page the assistant made through a private link: [Share link](/docs/share-link).

### Does it keep up when the documentation changes?

Only when you ask. A crawled site is read once, and its answers are as of that crawl. Press **Crawl
again** on the site's document to bring it up to date. When the site is rate limiting, or a crawl comes
back much smaller than the document, Crawl again refuses and the document stays as it was; from 0.1.19 you can
choose to keep the smaller crawl. With web
lookup ticked for a message, the assistant can also search and fetch public pages.
