---
layout: ../../layouts/Guide.astro
title: "AI document search that cites the page"
metaTitle: "AI document search that cites the page"
description: "Search your own PDFs, Word files, web pages and recordings with AI: ask in plain words and get an answer with its page, or search the pages yourself. On a Mac."
section: "Use cases"
published: "2026-12-25"
updated: "2026-12-26"
---

Manualyst is an AI document search for documents you import on a Mac. Ask in plain words, and the answer cites the page
number printed in the document; a tap opens that page. Or search the pages yourself and open a hit. It searches one
project at a time. It does not search company drives, your email or files you have not imported.

## What is AI document search?

A search that takes a question and gives an answer from your documents, with the place it came from. An ordinary search
finds files or pages that hold your words, and leaves the reading to you.

The place matters more than the answer. A search tool that answers with no page asks you to trust it. One that names the
page lets you look. In Manualyst every answer cites the pages it relies on, and where the documents say nothing, the
assistant says so.

## Should I ask a question or search the pages?

Search when you know the words; ask when you know only what you want to find out. Manualyst does both, over the same
documents.

| Compared | Page search | A question in a chat |
| --- | --- | --- |
| What you type | A few words, such as "warranty exclusions" | A question, such as "What does the warranty leave out, and for how long?" |
| What you get | Up to 20 pages, best first, each with a piece of its text and where it matched | An answer in sentences, or a table if you ask for one, with its pages |
| What it reads | Page text, headings, figure descriptions and stored translations | The same pages, which the assistant searches and then reads |
| Who does the work | Code on your Mac; no AI model as installed | A model in LM Studio or Ollama, or Claude, on your own plan or API key |
| Best for | A name, a part number, a phrase you remember | An answer spread over several pages or documents |
| Watch out for | A page that says it in other words can be missed | A model writes it, so read the page before you rely on it |

Page search is the **Search** button at the top of a project. All the documents of the project are ranked together, so
the best page comes first whichever document it is in. It matches words.

## Which documents can it search?

The ones you import into a project. This is what works, and what does not:

| Searched | Not searched |
| --- | --- |
| PDFs, with the page numbers printed in them | Excel and PowerPoint files |
| Word, HTML, Markdown and text files | Company drives and shared folders, as a whole |
| Pictures and scanned pages, read with OCR | Email |
| Websites, crawled into a document: 25 pages unless you choose more | Other projects: an answer reads one |
| Recordings and YouTube links, once transcribed on your Mac (Apple silicon, macOS 14 or later) | Files on your Mac that you did not import |
| A folder of documents, or a zip of one, imported at once | Private GitHub repositories |

Code is a case of its own: a public GitHub repository, or a folder of code, can be added to a project and asked about, once you
allow the read-only tools that read it. Page search does not cover it.

Word, HTML, scans and the tables and figures of a PDF need [Docling](/docs/docling), which runs on Apple silicon only. On
macOS 13 a scanned PDF can fail to import ([Scanned pages](/docs/docling#scanned-pages)). The whole list is under
[What Manualyst does, and its limits](/docs/limits).

## Can it search a whole company's documents?

No. Manualyst is an app for one person at one Mac. It does not connect to a company's cloud drive, chat or file server,
and it does not know who may see which file. If that is what you need, look for an enterprise search product.

It fits a smaller job: a set of reports, papers, contracts or manuals that you must know well and will be asked about.
You can import a folder at once, and it lists what it will import and what it skips before it starts.

## How do I search my documents with AI?

1. [Install Manualyst](/docs/install-mac) (macOS 13 or later). Claude is not required: answers run through a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) (from 0.1.18), or through Claude Code with your own paid Claude plan or an
   Anthropic API key ([what each takes](/docs/claude-plan)). Page search needs none of them.
2. Choose **New project**, and add the documents that belong together: files, a folder or links.
3. To find a page, press **Search** and type a few words. A hit opens in the page viewer.
4. To get an answer, ask in the chat. Name what you want: "Which of these reports give a figure for water use, and on
   which page?"
5. Tap a page in the answer to read it.
6. Press [Check sources](/docs/check-sources) to look up the answer's quotes, and its values with a unit, on the pages it
   cites.

Put the documents you want to ask together in one project: an answer reads one project only.

## How does it find text in scans, drawings and other languages?

It searches words that were added to the page at import. OCR gives a scan its text. Claude describes a figure in words,
so a search finds a label printed only in a drawing. A page in another language gets an English translation, so an English word finds it. Both are extras: without Claude Code, search finds
the page's own text. Each hit says whether it matched the text, a heading, a figure's description or the machine
translation.

In a large document, describing figures and translating pages wait for your go, after an estimate. Until then a search
finds only the page's own text.

## How do I know the answer is right?

Open the page. That is what the citation is for, and no check replaces it.

Check sources helps with quotes and with values that have a unit. It looks each one up on its page with plain code and says whether it
was found there. It runs when you press it, and it is a heuristic: "not found" means look yourself, not that the value
is wrong. It does not check a bare count, or a sentence that has no value or quote, and it cannot tell you about a page
the search
missed.

## What stays on my Mac?

The documents, the search index and your chats stay in one folder on your Mac, and a page search sends nothing. A
question does: the question, the project's profile and the pages the assistant reads go to the model you choose: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude, under your own account. After an import, if you use Claude Code (it is set up, and not set to **Never use it** in Settings), Claude also reads parts of the documents, to draft the project's questions, describe figures and
translate pages. [Privacy](/privacy) has the whole list.

## Questions

### Is there an AI that can search my documents and show the page?

Yes, Manualyst does that on a Mac, for documents you import. Ask a question and the answer cites the page number printed
in the document, such as "p. 251"; a tap opens the page. A page with no printed number is cited by its place in the
file. The app is a free download, and its answers use a model in LM Studio or Ollama, or your own paid Claude plan or an Anthropic API key.

### Can it search across several documents at once?

Yes, across all the documents of one project. They are ranked together, and an answer names the document as well as the
page. It does not search across projects, so put documents you want to ask together in the same one. The documentation
gives no limit on the number of documents in a project.

### Does page search use AI?

Not as installed. Page search is ordinary code on your Mac: it ranks pages by the words you type, sends nothing and costs
nothing. A search by meaning exists as an option that is set from a shell, with an embedding model on your Mac that
writes no answers ([what runs on local models](/docs/claude-plan)); the app has no switch for it. Some
of the words it searches were written by Claude earlier, such as the description of a figure or a translation, and a
hit says so when it matched one of those.

### Can it search Excel or PowerPoint files?

Not as they are. You can save a presentation as a PDF and import that. A spreadsheet fits badly, because a wide sheet
breaks across pages. To go the other way, from documents to a table, see the
[literature review matrix](/guides/literature-review-matrix).
