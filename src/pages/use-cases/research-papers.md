---
layout: ../../layouts/Guide.astro
title: "AI for research papers and literature review: answers that cite the journal's page"
metaTitle: "AI tools for literature review, cited by page"
description: "Among AI tools for literature review, Manualyst is a Mac app for the papers you already have: it keeps claims apart from evidence and cites the journal's page."
section: "Use cases"
published: "2026-12-14"
updated: "2026-12-26"
---

Manualyst is AI for researchers who have to show where each statement comes from. It answers questions about the research papers you import and cites the page number the journal printed; a tap opens that page. For a literature review or an evidence synthesis it keeps each paper's claims apart from its evidence and sets out how papers disagree. It is a free Mac app for papers you already have; it is not a database of papers.

## What do AI tools for literature review do, and where does Manualyst fit?

Manualyst fits the reading part of a review: the papers are on your Mac, and you need to know what each found, how, and on what evidence. A project of the kind [Research](/docs/research-papers) is for papers, preprints, reports, theses and notes, and every answer in it cites the page.

It is not a place to discover papers. Without web lookup, the assistant knows only the papers in the project. With web lookup ticked for a message, it prefers doi.org, arXiv, Semantic Scholar, PubMed and the publisher's page, for the published version of a preprint, corrections, retractions and later work, and it says which statements came from the web.

## How does it keep a paper's claims apart from its evidence?

The Research kind tells the assistant to separate the two in every answer: what a paper says it found, then the method, data, sample and analysis behind it, and the limitations the authors state. Abstracts and conclusions often say more than the results show, so the assistant is told to read the results.

When papers disagree, it sets out each one's method, population and measures before weighing them, and says which is newer and whether one answers the other. It names a paper by its authors and year, and each new paper gets a short name of its own, such as "Vaswani 2017", which its page references use.

To set papers side by side, ask for a table with one row for each paper and the page in each cell: a [literature review matrix](/guides/literature-review-matrix). That page has a template and four papers filled in.

## Which page does an answer cite?

The page number printed in the journal, such as "p. 251" or "p. e878", when the PDF has one, and the paper's name when the project holds several. A reference in an answer is a button: tap it and that page opens, so the citation in your notes matches the paper copy.

## How do I set up a literature review project?

Put the papers of the review in one project of the kind Research papers. The steps:

1. [Install Manualyst on your Mac](/docs/install-mac) (macOS 13 or later, Apple silicon or Intel). Claude is not required: answers run through a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) (from 0.1.18), or through Claude Code with [your own paid Claude plan or an Anthropic API key](/docs/claude-plan).
2. Choose **New project** in the top bar and add the papers: a PDF, or a link to one, such as an arXiv page's PDF.
3. Set **Kind** to **Research papers**, under "A set of documents", or leave the kind to the app.
4. Start from the suggested questions of an empty chat (Claude drafts them; without Claude Code, ask your own): the main findings with citations, which papers disagree and on what, the methods and data of each, and what evidence supports the central claim.
5. Tap each reference and read the page before you rely on a number.

To find a passage again, search the pages of the project or ask for it: [document search](/use-cases/document-search) says when to use which.

[Docling](/docs/docling), installed by default, gives better tables and cuts out each figure, which Claude then describes, if you use Claude Code, so a search finds a result shown only in a chart. It needs an Apple silicon Mac.

## Can it help with an evidence synthesis?

Yes, with the reading. Put the studies you have chosen in one project and ask for a table: each study's method, sample, main result and limitations, with the page cited in each row. From 0.1.17, **Save as CSV** under the table [saves it for a spreadsheet](/docs/check-sources#save-a-table-with-its-sources), with a last column, Sources, that names the document and page a row cites.

It is a table you ask for, written by a model, so read the cited pages before you use it. Finding the studies, choosing them and judging whether a method is sound stay with you.

## How do I check the numbers in an answer?

Press **Check sources** under the answer. [Check sources](/docs/check-sources) looks up each value with a unit and each quoted passage on the page it cites, with plain code and no model, and it costs nothing.

It also checks statistics without a unit when they are written whole: an estimate with its interval, such as "1.54 (1.09-2.19)", or a count with its percentage, such as "421/686 (61.4%)". A value found only in a figure's description, or only in a table cell, is reported as such. It reports "not found on the cited page", never "wrong", and it does not judge whether a method is sound.

## Can it map how the papers of a review connect?

Yes, with an optional [document graph](/docs/document-graphs). For a research project it maps claims and the findings that support them, methods, datasets, measures, populations, interventions, limitations and cited works, each relation with its page.

It is an extra. It needs graphify, a free tool that nothing installs without your click, and a build is one Claude run for each page, so without Claude Code there is no graph. A model reads the pages, so a graph can miss something or tie two things together wrongly; open the page before you rely on a relation.

## Can it explain a research paper, not only answer questions about it?

Yes. The three buttons of an empty chat make a [Quick Card, an Interactive Guide or an Animated Explainer](/docs/interactive-pages) of a paper, covering the question, the method, each key result with its evidence, and the limits. A Quick Card is one screen to take in at a glance, with the five to seven points that matter most.

Four arXiv papers on the [showcase](/showcase) were turned into explainers this way, in one chat each:

| Explainer | Field | Quotations Check sources found word for word on the cited page |
| --- | --- | --- |
| [Heat, solved by random walks](/showcase/heat-walks) | Graphics and numerical methods | 65 of 65 |
| [A robot that swims in syrup](/showcase/purcell-swimmer) | Robotics and fluid physics | 68 of 70 (the other 2 ran over a page break) |
| [Attention by synchronization](/showcase/oscillator-attention) | Machine learning and physics | 98 of 98 |
| [How the waggle dance code evolved](/showcase/bee-code) | Biology and evolution | 44 of 44 |

Their builds took 29 to 38 minutes and $7.45 to $12.62 each on Opus 5.5 at high effort (API-equivalent amounts; on a Claude plan this is usage, not a bill).

## What is the best AI for research papers?

No tool has been shown to be best, and Manualyst has not been measured against the others. What it offers is an answer you can check: the journal's page a tap away, and a report of which numbers and quotes are on that page.

Its limits:

- The kind is instructions to a model, not a guarantee: an answer can still miss a paper or misread a table.
- Without web lookup it cannot tell whether a preprint was published, corrected or retracted.
- Check sources finds values and quotations; it does not judge a method.

## Questions

### Can Manualyst find papers for my literature review?

It is built for papers you already have, not for finding new ones. You import each paper as a PDF or a link to one, and without web lookup the assistant knows only the papers in the project. With web lookup ticked for a message, it prefers doi.org, arXiv, Semantic Scholar, PubMed and the publisher's page, for a preprint's published version, corrections, retractions and later work, and it says which statements came from the web.

### Is Manualyst an AI research paper summarizer?

It can tell you what a paper found, but it is told to do more than repeat the abstract. In a Research project the assistant keeps what a paper says it found apart from the method, data, sample and analysis behind it and the limitations the authors state, and reads the results. Every answer cites the journal's printed page. For a one-screen overview, the Create a Quick Card button makes a quick reference card of the paper.

### What happens when two papers in my review disagree?

The assistant sets out each paper's method, population and measures before it weighs them, and says which is newer and whether one answers the other. That is part of the Research kind's instructions. One of the suggested questions of an empty chat asks which papers disagree and on what. With several papers in a project, each reference names its paper as well as the page, so you can open each passage and compare them.

### How long does a question about a paper take, and what does it cost?

In one measured run, a first question about a 31-page paper took 119 seconds and $1.21 over 12 turns, at API-equivalent amounts. The app is a free download; that run was Claude's. Answers use a model in LM Studio or Ollama, at no charge, or your own paid Claude plan or an Anthropic API key, and on a Claude plan this is usage, not a bill. Drafting a project from the showcase papers took 9 to 15 seconds and $0.07 to $0.17, and describing 7 to 21 figures $0.16 to $0.45.

### Do my papers stay on my Mac?

The papers, the search index and your chats stay in your library on your Mac. To write an answer, your question, the project's context and the pages the assistant reads go to the model you choose: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude under your own plan or key. After an import, if you use Claude Code (it is set up, and not set to **Never use it** in Settings), Claude also reads parts of the papers to draft the project's questions, and describes the figures of a small document. [Your Claude plan, an API key or a local model](/docs/claude-plan) lists everything that is sent and when.
