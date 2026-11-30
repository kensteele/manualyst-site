---
layout: ../../layouts/Doc.astro
title: "Docs"
description: "How to install, run and use Manualyst."
---

Manualyst is an assistant for the manuals and documents you import. It runs on your own computer and
answers through Claude Code with your own Claude subscription. These pages are the user parts of the
app's README.

- [Opening Manualyst on a Mac](/docs/install-mac): the first open of the unsigned app, step by step.
- [Quick start from the terminal](/docs/quick-start): what you need, importing a document, asking, the web UI.
- [Phone, tunnel and guest links](/docs/phone): reaching the web UI from a phone, and sharing it safely.
- [Command line](/docs/cli): every command, with `--json` for scripts and agents.

## Words used here

- A **document** is one imported file: PDF, Word (.docx), HTML, Markdown or plain text. Page
  references follow the printed page numbers when the document has them. Word, HTML, Markdown and
  text files are split into sections at their headings instead.
- A **project** is what you chat with: a name, a kind (an appliance, electronics, a tool, a vehicle,
  or a set of documents or research papers), one or more documents, and a short profile of your own
  item or the project's context. The command line calls it an assistant.
- A **citation** is a page reference in an answer, such as `[p. 31]`, or `[Warranty p. 12]` when a
  project has several documents. In the web UI it opens that page.
