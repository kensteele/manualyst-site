---
layout: ../../layouts/Doc.astro
title: "Patents"
description: "The Patent kind, for granted patents and published applications: claims kept apart from the description, the paragraph, claim or figure number next to each page, drawings tied to their numbered parts, and no legal opinion. How to set it up, what it costs, and explainers made with it."
---

From 0.1.3 a project can be of the kind **Patent**: for granted patents, published applications and papers
from their file history. It reads a patent the way patents are cited. It does not make the assistant a
patent attorney, and **it gives no opinion on infringement, validity or patentability**.

## What it changes

The assistant is told to:

- read the front page for the number and its kind code, the dates (filing, priority, publication or
  grant), the applicant, assignee and inventors, the classification and related applications; a kind
  code A1 or A2 is a published application, whose claims can still change, and B1 or B2 a granted patent;
- keep the claims, which define what is covered, apart from the description and drawings, which explain
  it; tell independent claims from the dependent claims that narrow them, and quote a claim's own words
  when its scope matters. An embodiment described "for example" illustrates; it does not limit the claims;
- cite the page as in every project, then the patent's own locator after it: the paragraph of an
  application ("(paragraph [0042])"), the column and lines of a granted patent when the page shows them,
  the claim ("(claim 15)") or the drawing ("(FIG. 3)");
- use the reference numerals ("housing 120") to tie each drawing to the text that describes it;
- say what the documents state, never whether something infringes, whether a claim is valid or whether an
  invention can be patented, and note that status, ownership, term and fees change after publication;
- with web lookup ticked for a message, prefer the patent office's own records (USPTO Patent Center and
  Patent Public Search, the WIPO and EPO registers) and Google Patents, and give the date of what it found.

A US patent's pages are numbered by PDF page, since a granted patent prints column numbers rather than
page numbers, and a scanned patent is read column by column. A patent gets its number as its short name
(such as "US 9256420 B2"). The suggested questions are worded for patents: the problem and how the
invention works, the independent claims in plain words, the drawing of the main embodiment and its
numbered parts, and the key dates and assignee.

## Choosing it

Choose **New project** in the top bar, add the patent (its PDF, or a link to the PDF), and set
**Kind** to **Patents**, under "A set of documents". If you leave the kind to the app, Claude chooses one
from the pages: in the tests it chose Patent by itself for both granted patents imported. Without Claude Code, choose it yourself. A scanned patent
needs [Docling](/docs/docling), which reads the text in the scan; it also cuts out the drawings, which Claude then describes, if you use Claude Code, so a search finds a part by what a drawing shows.

## Checking an answer

Every reference opens its page. [Check sources](/docs/check-sources) looks up each quotation, word for
word, on the page it cites, and each value with a unit. It does not check what a claim covers in law.
A [document graph](/docs/document-graphs) of a patent project maps its claims and which claim depends on
which, the elements and steps each claim comprises, the figures that show each element, the embodiments
and the prior art, each relation with its page.

## Explainers of patents

The three buttons of an empty chat make a [Quick Card, an Interactive Guide or an Animated
Explainer](/docs/interactive-pages) of a patent, covering the problem, how the invention works with its
drawings and numbered parts, what the independent claims cover, and the key dates. Two granted patents on
the showcase were made this way, in one chat each, with the request, the time, the cost and the Check
sources report:

- [Boot, update, try, retry](/showcase/patent-self-update): US 9,256,420 B2, a device that updates its
  own software and retries when the new software will not boot. Its build took 39 minutes and $14.70.
- [Profiles from the server](/showcase/patent-widget-profiles): US 9,654,589 B2, a server that tells each
  device which applications to run, and when. Its build took 40 minutes and $17.74.

Both were built on Fable 5.2 at high effort (API-equivalent amounts), and Check sources found 94 of 94
and 66 of 66 of their quotations word for word on the cited page. An Animated Explainer of the first
patent made on 12 December 2026 with Opus 5.5 at high effort took 1,000 seconds and $6.33.

On a 59-page published application, a Quick Card took 8.6 minutes and $5.19, and Check sources found 27
of its 30 quotations on the cited page and reported none as not found.

## What leaves your Mac

The same as in any project: your question, the project's context and the pages the assistant reads go to Claude under your own plan or key; after an import, if you use Claude Code (it is set up, and not set to **Never use it** in Settings), Claude reads parts of the patent to draft the project's questions and describes the drawings of a small document. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac) a question and its pages go to that program instead. The patent stays in your library on your Mac. See [Your Claude plan, an API key or a local model](/docs/claude-plan) for the whole list.

## What it costs

The kind adds no Claude run of its own. On the two showcase patents, drafting the project took 14 to 15
seconds and $0.12 to $0.21, and describing 54 and 55 drawings about 2 minutes and $1.26 to $1.32. On a
plan these are usage, not a bill; [Your Claude plan, an API key or a local model](/docs/claude-plan) has more.

## Limits

- It is not legal advice and no opinion on infringement, validity or patentability. Those are for a
  patent attorney or agent.
- A patent's status, owner and term change after it is published; without web lookup the assistant
  knows only the documents in the project.
- These are instructions to a model, not a guarantee: an answer can still misread a claim or a scanned
  column. Read the cited page, and the claim itself, before you rely on it.

## Questions

### What are the claims in a patent, and how does Manualyst explain them?

The claims are the numbered sentences that define what a patent covers; the description and the drawings
explain it. In a project of the kind Patent, ask for the independent claims in plain words: the assistant
keeps the claims apart from the description, tells independent claims from the dependent ones that narrow
them, quotes a claim's own words where its scope matters, and cites the page with the claim number, such
as "(claim 15)". Two explainers on the showcase walk through what a granted patent's claims cover:
[Boot, update, try, retry](/showcase/patent-self-update) and [Profiles from the
server](/showcase/patent-widget-profiles).

### Can it show which drawing shows each part?

Yes. It uses the reference numerals, such as "housing 120", to tie each drawing to the text that
describes it, and cites the figure, such as "(FIG. 3)". With Docling the drawings are cut out and, if you use Claude Code,
described, so a search finds a part by what a drawing shows.

### Does it say whether a patent is infringed or valid?

No. The Patent kind gives no opinion on infringement, validity or patentability; those are for a patent
attorney or agent. It says what the documents state, and notes that a patent's status, owner and term
change after publication.
