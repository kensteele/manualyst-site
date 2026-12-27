---
layout: ../../layouts/Doc.astro
title: "Research papers"
description: "The Research kind, for papers, preprints, reports and theses: answers that keep a paper's claims apart from its evidence, cite the page the journal printed, and check the numbers. How to set it up, what it costs, and explainers made with it."
---

A project of the kind **Research** is for papers, preprints, reports, theses and notes. Ask it what a
paper found, how, and on what evidence, and every answer cites the page: the page number printed in the
journal (such as "p. 251" or "p. e878") when the PDF has one, and the paper's name when the project
holds several.

## What it changes

The assistant is told to:

- name a paper by its authors and year when it discusses it, as well as by its citation;
- keep a paper's claims apart from its evidence: what it says it found, then the method, data, sample
  and analysis behind it, and the limitations the authors state. Abstracts and conclusions often say more
  than the results show, so it is told to read the results;
- when papers disagree, set out each one's method, population and measures before weighing them, and say
  which is newer and whether one answers the other;
- with web lookup ticked for a message, prefer doi.org, arXiv, Semantic Scholar, PubMed and the
  publisher's page (for the published version of a preprint, corrections, retractions and later work),
  say which statements came from the web, and never present a web summary as a paper's own words.

A new paper gets a short name of its own, such as "Vaswani 2017", which its page references use. The
suggested questions of an empty chat are worded for papers: the main findings with citations, which papers
disagree and on what, the methods and data of each, and what evidence supports the central claim.

## Choosing it

Choose **New project** in the top bar, add the papers (a PDF, or a link to one, such as an arXiv
page's PDF), and set **Kind** to **Research papers**, under "A set of documents". If you leave the kind
to the app, Claude chooses one from the documents, and Research is one it can choose; without Claude Code, choose it yourself. A project you have
can change its kind in **Settings for** the project; the change applies to new chats.

[Docling](/docs/docling), installed by default on an Apple silicon Mac, gives better tables and cuts out each figure, which Claude then describes, if you use Claude Code, so a search finds a result shown only in a chart.

## Checking an answer

Every reference opens its page. [Check sources](/docs/check-sources) under an answer, or under a page the
assistant wrote, looks up each value with a unit and each quoted passage on the page it cites. It also
checks statistics without a unit when they are written whole: an estimate with its interval,
such as "1.54 (1.09-2.19)", or a count with its percentage, such as "421/686 (61.4%)". A value found only
in a figure's description, or only in a table cell, is reported as such. It reports "not found on the
cited page", never "wrong".

A [document graph](/docs/document-graphs) of a research project maps claims and the findings that support
them, methods, datasets, measures, populations, interventions, limitations and cited works, each relation
with its page.

## Explainers of a paper, each cited to its pages

The three buttons of an empty chat make a [Quick Card, an Interactive Guide or an Animated
Explainer](/docs/interactive-pages) of a paper, covering the question, the method, each key result with
its evidence, and the limits. Four papers on the showcase were made this way, in one chat each, with the
time, cost and Check sources report of every run:

- [A robot that swims in syrup](/showcase/purcell-swimmer) (robotics and fluid physics)
- [Attention by synchronization](/showcase/oscillator-attention) (machine learning and physics)
- [How the waggle dance code evolved](/showcase/bee-code) (biology and evolution)
- [Heat, solved by random walks](/showcase/heat-walks) (graphics and numerical methods)

Their builds took 29 to 38 minutes and $7.45 to $12.62 each on Opus 5.5 at high effort
(API-equivalent), and Check sources found 68 of 70, 98 of 98, 44 of 44 and 65 of 65 of their quotations
word for word on the cited page (the swimmer's other 2 ran over a page break).

## What leaves your Mac

The same as in any project: your question, the project's context and the pages the assistant reads go to Claude under your own
plan or key, and after an import, if you use Claude Code (it is set up, and not set to **Never use it** in Settings), Claude reads parts of the papers to draft the project's questions, and describes the figures of a small document. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac) a question and its pages go to that program instead. The papers stay in your library on your Mac. See [Your Claude plan, an API key or a local model](/docs/claude-plan) for the whole list.

## What it costs

The kind adds no Claude run of its own. Measured on the showcase papers, drafting a project took 9 to 15
seconds and $0.07 to $0.17, and describing 7 to 21 figures $0.16 to $0.45. A first question about a
31-page paper took 119 seconds and $1.21 (12 turns). On a plan these are usage, not a bill; [Your Claude plan, an API key or a local model](/docs/claude-plan) has more.

## Limits

- The kind is instructions to a model, not a guarantee: an answer can still miss a paper or misread a
  table. Read the cited page before you rely on a number.
- Without web lookup the assistant knows only the papers in the project, so it cannot tell whether a
  preprint was published, corrected or retracted. With it, it says which statements came from the web.
- Check sources finds values and quotations; it does not judge whether a method is sound.

## Questions

### Which page does it cite in a journal article?

The page number the journal printed. In a project of the kind Research, every answer cites it, such as
"p. 251" or "p. e878", and a tap opens it. The assistant keeps a paper's claims apart from its evidence
and reads the results, not only the abstract.

### Can it check the numbers in its answer?

Check sources looks up each value with a unit and each quoted passage on the page it cites, with plain
code and no model, and reads whole statistics such as an estimate with its interval. It reports "not
found on the cited page", never "wrong"; it does not judge whether a method is sound.

### Can it make an interactive explainer of a paper?

Yes. The Animated Explainer button of an empty chat makes one from the paper, with every value and quote
cited to its page. The four papers on the showcase took 29 to 38 minutes and $7.45 to $12.62 each to
build on Opus 5.5 at high effort (API-equivalent).
