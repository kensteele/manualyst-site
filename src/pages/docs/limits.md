---
layout: ../../layouts/Doc.astro
title: "What Manualyst does, and its limits"
description: "Manualyst in short answers: what it reads, what it costs, where documents are kept, how a citation names the page, and the limits that apply, with links to each detail."
---

Manualyst is a free Mac app that answers questions about the documents you import and cites the page number printed
in the document; a tap opens that page. These are short answers about what it does and where it stops, for
Manualyst %APP_VERSION%. Each links the page with the detail.

## What does Manualyst do?

It imports your documents into a library on your Mac, grouped into projects, and answers questions about one project
at a time through a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) (from 0.1.18) or Claude Code. Every answer cites the pages it relies on, by the page label printed in the document,
and Check sources looks each value and quote of an answer up on the page it cites. [How it works](/how-it-works).

## Which files and sources can it read?

- **Documents:** PDF, Word, HTML, Markdown and text files, or a link to one. Word and HTML need Docling, which the
  setup screen installs after asking once, on an Apple silicon Mac.
- **Pictures:** a PNG, JPEG, WebP or HEIC file is one page; with Docling its text is read from the picture.
- **Recordings:** audio and video files and YouTube links, transcribed on the Mac. [Recordings](/docs/recordings).
- **Websites:** from 0.1.14, a site's address is crawled into one document, 25 pages unless you choose more; an
  address with a path imports that one page.
- **Code:** from 0.1.15, a public GitHub repository's link, or a folder of code on this Mac, is added to a project;
  answers cite the file and its lines.
- **Folders:** from 0.1.15, a folder of documents, or a zip of one, is imported at once, after a list of what will
  be imported and what is skipped.

## Can it read handwriting?

We have not measured it on handwriting, so we promise nothing there. The text of a scan or a photo comes from Docling, on an
Apple silicon Mac. The Docling that Setup installs from 0.1.17 on macOS 14 or later reads it with
[macOS's own text recognition](/docs/docling#scanned-pages), and what we tested that on is printed text. For a handwritten
page, look at the page itself before you rely on an answer.

## What does it cost?

The app is free, and Manualyst has no subscription of its own. Claude is not required: from 0.1.18 a
[model that supports tool use, in LM Studio or Ollama](/guides/lm-studio-ollama-rag), can answer, with no plan, no key and no charge per answer.
It needs a Mac with enough memory, and we measured such models on fewer and easier questions than Claude.

If you choose Claude and not a local model, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra
plan or an Anthropic API key; Claude's free plan does not include Claude Code. On a plan, an answer counts against the plan's usage limits; with an API key it is billed at the API's rates.
[Your Claude plan, an API key or a local model](/docs/claude-plan).

## Where are my documents kept?

Your documents, search index, chats and profiles stay in one folder on your Mac. Your question, the project's profile
and the pages the assistant reads go to the model you choose, to write the answer: to a [model in LM Studio or
Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), where LM Studio can pass them to a computer you linked with
LM Link, or to Claude, under your own account. After an import, if you use Claude Code, Claude also reads parts of your documents to draft the project's questions and profile,
whichever model answers. For a small document it describes the figures and translates the pages too; for a large one these two wait for your go. If Claude Code is on your Mac and you do not want it used, choose **Never use it** in Settings; Manualyst then does not start it for anything. [Privacy](/privacy).

## Is it for one person or a team?

For one person. The library is on your Mac, and the app knows one user, you. It has no library that several people
share, no sign-in for a second person and no roles. Two links reach further, and they do different things:

- **The phone link** is for your own phone. Whoever has the whole link can use Manualyst as you: ask, read and change your
  library. So keep it to yourself. [Phone access](/docs/phone).
- **Share link** shows someone else one page the assistant made, such as a Quick Card, for 1, 7 or 30 days. They can read
  that page, but not ask questions or open your library. Making such a link takes an approved Manualyst account; reading the page
  takes none. [Share link](/docs/share-link).

## How does a citation name the page?

By the page label printed in the document, for example "p. 251", "p. iv" or "p. e878". A page with no printed
number is "pdf-N", its place in the file, and a section of a web page or a crawled site is "sec-N". When a project
holds several documents, the reference names the document too. A recording is cited by the moment, such as 12:47.

## What does Check sources report?

It looks up each value and quote of an answer, or of a page the assistant wrote, on the page it cites, with plain
code and no second model. It reports a value as found on the cited page, found elsewhere in the documents, or not
found, never as "wrong"; it is a heuristic and says so. [Check sources](/docs/check-sources).

## What are the limits?

| Limit | What applies |
| --- | --- |
| Mac | macOS 13 or later, Apple silicon or Intel |
| Tables and figures in PDFs, scans, Word and HTML | They need [Docling](/docs/docling), and Docling needs an Apple silicon Mac |
| Recordings and voice input | Apple silicon and macOS 14 or later |
| A recording | Up to 9 hours 45 minutes; a YouTube video up to 4 hours |
| A spoken question | One clip, up to 5 minutes |
| A website | 25 pages unless you choose more, 500 at most |
| A website on your own Mac or network | From 0.1.19, after a yes at your own risk, for one crawl, and only at the Mac; nothing is loaded from the internet meanwhile |
| A website's robots.txt | Followed. From 0.1.19, when it refuses, you can choose to go on for that one crawl, at your own risk |
| A website that turns programs away | From 0.1.19, one further try after a yes at your own risk, with Crawl4AI; it may not get further, solves no captcha and signs in nowhere |
| A folder | Over 500 files or 2 GB, you are asked first; a zip in the app's page is at most 300 MB |
| Code | Public GitHub repositories or a folder on this Mac; no private repositories and no other hosts |
| Figures described by themselves | Only for a small document, and only if you use Claude Code; a large one waits for your go |
| Answers | Read one project's documents; the web only when you tick the box for that message |
| A model in LM Studio or Ollama | From 0.1.18, one that is made for tool use and fits in memory; no web lookup, no pages or charts, no figures, one answer at a time |
| Documents per project | The documentation gives no number |
| Your own API key, without Claude Code | New in 0.1.18, not yet tried by us on a live account: [Anthropic, OpenAI or an OpenAI-compatible address](/docs/claude-plan#with-your-own-key-without-claude-code) |
| Windows and phone apps | Not available; a Windows version is planned |

## What does it not do?

It gives no legal or medical advice, and no legal texts come with the app. It does not make audio or video overviews.
It does not come with a model of its own: answers come from a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) that you
installed, from Claude, or from a service you [saved a key for](/docs/claude-plan#with-your-own-key-without-claude-code). From 0.1.15 the app
can make a [link for your own phone](/docs/phone); there is no phone app.

## Questions

### Is Manualyst free?

Yes. The app is a free download, with no account. It has no subscription of its own. From 0.1.18 a [model in LM Studio or
Ollama](/guides/lm-studio-ollama-rag) answers with no plan and no key, if your Mac has the memory for one. Answers from Claude
are a choice and are not free: they run through Claude Code with your own Claude Pro, Max or Ultra plan or an Anthropic API key, and
Claude's free plan does not include Claude Code. If you already pay for Claude, Manualyst adds no cost of its own.

### Does Manualyst need an internet connection?

With Claude, yes: each question goes to Claude through Claude Code, with your Claude sign-in. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) the question goes to
that program on your Mac, but we do not promise that it works without a connection: we have not tested it with the
network off, LM Studio can use a linked computer over LM Link, and both programs look online for their own updates. Your documents, the search
index and your chats are kept in a folder on your Mac, and recordings are transcribed there with Whisper.

### Is there a limit on the number of documents?

The documentation gives no number of documents per project or per library. The limits that do apply are in the table
above, such as 9 hours 45 minutes per recording and 25 pages per website crawl unless you choose more, and, if you
answer with Claude, the usage limits of your Claude plan. A model in LM Studio or Ollama has a limit of its own: how much text it can hold at once.

### Which languages does it read?

A document that is not in English has its pages translated into English for search after import, so an English
question finds the page. Quotes stay in the original language, with the translation marked as a machine translation.
The translation is an extra that Claude does: without Claude Code the pages stay in their own language, and search finds them by their own words.

### What does Manualyst add if I already pay for Claude?

For a few files, Claude alone may be all you want: in claude.ai it reads a PDF's
[text and visuals up to 100 pages, and text only up to 1,000](/claude/read-pdfs), and its projects
[keep many files](/claude/upload-limits). Manualyst adds a library on your Mac. Answers cite the
[page number printed in the document](/docs/manuals); a tap opens that page. Press [Check sources](/docs/check-sources), and it
looks up the answer's quotes, and its values with a unit, on the pages they cite. [Recordings](/docs/recordings) are transcribed on
your Mac and cited by the moment. When Claude answers in Manualyst, the answers count against your plan's usage limits; a
model in LM Studio or Ollama can answer instead.
