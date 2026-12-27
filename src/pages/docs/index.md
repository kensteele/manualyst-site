---
layout: ../../layouts/Doc.astro
title: "Docs"
description: "How to install, run and use Manualyst."
---

Manualyst answers questions from the papers, reports, recordings and other documents you import, and cites the page. It runs on your own computer.
Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.

Manualyst %APP_VERSION% for Mac is out: [download it](/download/mac), with no
account. From 0.1.16 its updates need none either. The `manualyst` command comes with the source, and
the app's **Setup and Checks** can install it too; a public source release is planned.

- [What Manualyst does, and its limits](/docs/limits): short answers on what it reads, what it costs, where documents are kept, how a citation names the page and the limits that apply.
- [Installing Manualyst on a Mac](/docs/install-mac): download, first open and updates.
- [Your Claude plan, an API key or a local model](/docs/claude-plan): Claude is not required; what a local model, a Claude plan or an API key takes, what a question or a page costs, what leaves your Mac and what a run may do.
- [A model in LM Studio or Ollama](/guides/lm-studio-ollama-rag): from 0.1.18, what the model needs, how to set it up, what is not available with it, and six models measured.
- [Research papers](/docs/research-papers): the Research kind, its answers and its explainers.
- [Patents](/docs/patents): the Patent kind, claims apart from the description, and its explainers.
- [Recordings](/docs/recordings): audio, video and YouTube links as transcripts made on your Mac, cited by the moment.
- [Check sources](/docs/check-sources): the numbers and quotes of an answer looked up on the pages they cite.
- [Document graphs and the Map of the documents](/docs/document-graphs): how a project's documents connect, each relation with its page; what a build costs.
- [Legal document review](/docs/legal): the Legal kind, for court papers, contracts and law; what it changes, and what it does not do.
- [Quick Card, Interactive Guide and Animated Explainer](/docs/interactive-pages): the three interactive pages of an empty chat, with their measured time and cost.
- [Owner's manuals](/docs/manuals): ask about a car, an appliance, electronics or a tool and get the page printed in its manual; your model's profile, recalls, drawings and other languages.
- [Share link and the Manualyst account](/docs/share-link): a private, encrypted link to a page the assistant made, and the free account it needs.
- [Use in other apps](/docs/other-apps): let Claude Code, Claude Desktop or another MCP client read a project's documents through Manualyst's read-only MCP server.
- [Docling](/docs/docling): better PDFs, installed by default on an Apple silicon Mac; what it takes and what changes without it.
- [Quick start from the terminal](/docs/quick-start): running from the source: what you need, importing a document, asking, the web UI.
- [Phone access](/docs/phone): reaching Manualyst on your Mac from your own phone through a private link.
- [Command line](/docs/cli): every command, with `--json` for scripts and agents (from the source, or installed from the app's Setup and Checks).

## Words used here

- A **document** is one imported file: PDF, Word (.docx), HTML, Markdown or plain text, an image
  (PNG, JPEG, WebP or HEIC), a recording, or (from 0.1.14) a website's crawled pages. Page references follow the printed page numbers when
  the document has them. Word, HTML, Markdown and text files are split into sections at their
  headings instead, and an image is one page, read by Docling's OCR
  ([Photos and screenshots](/docs/docling#photos-and-screenshots)).
- A **recording** is an audio or video file, or a YouTube video's audio, transcribed on your Mac
  and split into segments of a few minutes. Its citations show the moment, such as "Talk 12:47", and
  the viewer plays it from there. See [Recordings](/docs/recordings).
- A **project** is what you chat with: a name, a kind (a set of documents, research papers,
  patents, recordings or legal papers, a crawled website, code, or an appliance, electronics, a tool or a vehicle
  with its manual), one or more documents, and a short profile of the project's context or your own item. The command line calls it an assistant.
- A **patent** project (from 0.1.3) reads a patent the way it is cited: the claims apart from the
  description, the paragraph, claim or figure number next to the page, and each drawing tied to its
  numbered parts. It gives no opinion on infringement or validity. A US patent's pages are numbered
  by PDF page, since a granted patent prints column numbers, and a scanned one is read column by
  column. See [Patents](/docs/patents), and [Research papers](/docs/research-papers) for the Research
  kind.
- A **legal** project (from 0.1.10) keeps what a paper alleges apart from what a court ordered, and cites
  the page and the document's own locator. It gives no legal advice. See
  [Legal projects](/docs/legal).
- A **website** project (from 0.1.14) is made of crawled sites. Paste a site's address in the Library or
  the New project dialog: a bare address, such as example.com, crawls the site, 25 pages unless you choose
  more; an address with a path imports that one page. When the site has more pages than your limit, Claude picks those most worth reading from their addresses and titles, if you use Claude Code; otherwise the crawl takes the site's own order. Each page is cited with its address, and **Crawl again** brings the site up to
  date. Answers say a price or version is as of the crawl, and keep the site's own claims apart from what
  it documents. The crawler, agent-browser, is offered in **Setup and Checks** (about 9 MB). From 0.1.19 the
  project's settings and the top bar show how far a crawl is.
- A **code repository** project (from 0.1.15) holds a public GitHub repository, or a folder of code on this
  Mac, with or without documents beside it. Paste the repository's link among the links of the New project
  dialog or the Library, or press **Choose code folder**. Manualyst asks before it turns on local tools, the
  read-only tools that read code; tick **Local tools** for a message and its answer cites the file and its
  lines. It works with no graphify; with it, a code graph of what calls what is built too, with no model.
- A **document graph** is a map of how a project's documents connect, each relation with the page it was
  read on. See [Document graphs](/docs/document-graphs).
- A **citation** is a page reference in an answer, such as `[p. 31]`, or `[Vaswani 2017 p. 12]` when a
  project has several documents. In the web UI it opens that page.
