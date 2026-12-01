---
layout: ../../layouts/Doc.astro
title: "Docs"
description: "How to install, run and use Manualyst."
---

Manualyst is an assistant for the manuals and documents you import. It runs on your own computer and
answers through Claude Code with your own Claude subscription. These pages are the user parts of the
app's README.

Manualyst %APP_VERSION% for Mac is out: [download it](/download/mac). The phone link and the
command line work from the source today and are not in the downloadable app yet; a public source
release is planned.

- [Installing Manualyst on a Mac](/docs/install-mac): download, first open and updates.
- [Quick start from the terminal](/docs/quick-start): running from the source: what you need, importing a document, asking, the web UI.
- [Phone access](/docs/phone): reaching the web UI from your own phone through a private link (from the source).
- [Command line](/docs/cli): every command, with `--json` for scripts and agents (from the source).

## Words used here

- A **document** is one imported file: PDF, Word (.docx), HTML, Markdown or plain text. Page
  references follow the printed page numbers when the document has them. Word, HTML, Markdown and
  text files are split into sections at their headings instead.
- A **project** is what you chat with: a name, a kind (an appliance, electronics, a tool, a vehicle,
  or a set of documents, research papers or patents), one or more documents, and a short profile of
  your own item or the project's context. The command line calls it an assistant.
- A **patent** project (from 0.1.3) reads a patent the way it is cited: the claims apart from the
  description, the paragraph, claim or figure number next to the page, and each drawing tied to its
  numbered parts. It gives no opinion on infringement or validity. A US patent's pages are numbered
  by PDF page, since a granted patent prints column numbers, and a scanned one is read column by
  column.
- A **citation** is a page reference in an answer, such as `[p. 31]`, or `[Warranty p. 12]` when a
  project has several documents. In the web UI it opens that page.
