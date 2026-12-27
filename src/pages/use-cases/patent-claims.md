---
layout: ../../layouts/Guide.astro
title: "Patent claims, explained: read any patent's claims with page citations and an interactive explainer"
metaTitle: "Patent claim chart help: claims cited by page"
description: "A patent's claims define what it covers. Manualyst, a Mac app, explains them in plain words with the page and claim number, the start of a patent claim chart."
section: "Use cases"
published: "2026-12-14"
updated: "2026-12-26"
---

A patent's claims are the numbered sentences that define what the patent covers; the description and the drawings explain it. Manualyst, a free Mac app, reads a patent you import and explains its claims in plain words, quoting the claim's own words and citing the page with the claim number. It gives no opinion on infringement or validity.

## What are claims in a patent?

The claims are the part of a patent that defines what is covered. The description and the drawings explain the invention; they do not set its scope. An embodiment described "for example" illustrates the invention and does not limit the claims.

That split is the first thing the [Patent kind](/docs/patents) of a Manualyst project keeps. An answer says what a patent claim covers apart from what the description only shows, and quotes the claim's own words when its scope matters.

| Part of the patent | What it does | How an answer points to it |
| --- | --- | --- |
| Front page | Number and kind code, dates, applicant, assignee, inventors | The page |
| Claims | Define what is covered | The page, then the claim, such as "(claim 15)" |
| Description | Explains the invention and its embodiments | The page, then the paragraph of an application, such as "(paragraph [0042])", or the column and lines of a granted patent when the page shows them |
| Drawings | Show the parts, by reference numeral | The page, then the figure, such as "(FIG. 3)" |

## How do dependent claims work in patents?

A dependent claim narrows an independent claim. The Patent kind tells the assistant to tell the independent claims from the dependent claims that narrow them, so an answer can start from the independent claims and then say what each dependent one adds.

One of the app's suggested questions for a patent project asks for exactly that start: the independent claims in plain words. The two showcase patents show both shapes. One page has a section on what its three independent claims cover; the other builds up a patent's single claim piece by piece.

## What is a patent claim chart, and what does Manualyst give you for one?

A patent claim chart is a table that sets out a claim element by element, each beside the thing it is being compared with. Manualyst has no claim chart feature of its own. What it gives you is the patent's side of the table, from the patent's own text:

- the claim's own words, quoted, with the page and the claim number;
- the independent claims told from the dependent claims that narrow them;
- the drawing that shows a part, tied to the text by its reference numeral, such as "housing 120";
- with an optional [document graph](/docs/document-graphs), a map of the claims, which claim depends on which, the elements and steps each claim comprises and the figures that show each element, each relation with its page.

The other column, and any conclusion from it, is yours or your patent attorney's.

## How do I read a patent's claims with Manualyst?

Import the patent into a project of the kind Patents and ask. The steps:

1. [Install Manualyst on your Mac](/docs/install-mac) (macOS 13 or later, Apple silicon or Intel). Claude is not required: answers run through a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) (from 0.1.18), or through Claude Code with [your own paid Claude plan or an Anthropic API key](/docs/claude-plan).
2. Choose **New project** in the top bar and add the patent: its PDF, or a link to the PDF.
3. Set **Kind** to **Patents**, under "A set of documents", or, if you use Claude Code, leave the kind to the app and let Claude choose it from the pages.
4. Ask for the independent claims in plain words, or for the drawing of the main embodiment and its numbered parts.
5. Tap a reference to open its page, and read the claim itself.

A scanned patent needs [Docling](/docs/docling), which reads the text in the scan and cuts out the drawings, on an Apple silicon Mac. A US patent's pages are numbered by PDF page, since a granted patent prints column numbers rather than page numbers.

## What does an interactive explainer of a patent look like?

It is a page you drive, built from the patent, with every value and quote cited to its page. The three buttons of an empty chat make a [Quick Card, an Interactive Guide or an Animated Explainer](/docs/interactive-pages), covering the problem, how the invention works with its drawings and numbered parts, what the independent claims cover, and the key dates.

Two granted patents on the showcase were made this way, in one chat each:

- [Boot, update, try, retry](/showcase/patent-self-update) explains US 9,256,420 B2, a device that updates its own software and retries when the new software will not boot. You run the loop of claim 1 yourself, with every step tied to its claim and page.
- [Profiles from the server](/showcase/patent-widget-profiles) explains US 9,654,589 B2. It marks everything only the description shows as described, not claimed.

Their builds took 39 and 40 minutes and $14.70 and $17.74 on Fable 5.2 at high effort (API-equivalent amounts; on a Claude plan this is usage, not a bill).

## How do I check an answer about a claim?

Open the page, then press **Check sources**. Every reference opens its page, and [Check sources](/docs/check-sources) looks up each quotation, word for word, on the page it cites, and each value with a unit. It is plain code: no model reads anything, and it costs nothing.

On the two showcase explainers it found 94 of 94 and 66 of 66 quotations word for word on the cited page. It does not check what a claim covers in law.

## Which AI is best for patent work?

No tool has been shown to be best, and Manualyst has not been measured against other patent analysis tools. What it offers is an answer you can check: the claim quoted, the page a tap away, and a report of which quotations are on the cited page.

Know its limits before you rely on it:

- It is not legal advice, and it gives no opinion on infringement, validity or patentability. Those are for a patent attorney or agent.
- A patent's status, owner and term change after publication. Without web lookup the assistant knows only the documents in the project; with it ticked for a message, it prefers the patent offices' own records and Google Patents, and gives the date of what it found.
- The kind is instructions to a model, not a guarantee: an answer can still misread a claim or a scanned column.

## Questions

### Can Manualyst make a patent claim chart?

Not as a feature of its own: Manualyst %APP_VERSION% has no claim chart button. It answers questions about a patent's claims from the patent's own text, quoting the claim's words and citing the page with the claim number, and it tells independent claims from the dependent ones that narrow them. That is the patent's side of a chart. Whatever you compare the claims with, and what follows from the comparison, stays with you or your patent attorney.

### How does it cite a granted US patent that prints column numbers?

By PDF page, then the patent's own locator. A granted US patent prints column numbers rather than page numbers, so its pages are numbered by PDF page. After the page, an answer gives the column and lines when the page shows them, the claim, such as "(claim 15)", or the drawing, such as "(FIG. 3)". For a published application the locator is the paragraph, such as "(paragraph [0042])".

### Does it work on a published application as well as a granted patent?

Yes. The Patent kind is for granted patents, published applications and papers from their file history. The assistant reads the kind code on the front page: A1 or A2 is a published application, whose claims can still change, and B1 or B2 is a granted patent. On a 59-page published application, a Quick Card took 8.6 minutes and $5.19, and Check sources found 27 of its 30 quotations on the cited page and reported none as not found.

### What does the app send to Claude when I ask about a patent?

Your question, the project's context and the pages the assistant reads, under your own plan or key, if you chose Claude. If you pick a model in LM Studio or Ollama, that question goes there and not to Claude. After an import, if you use Claude Code (set up, and not set to **Never use it**), Claude also reads parts of the patent to draft the project's questions, and describes the drawings of a small document. The patent itself, the search index and your chats stay in your library on your Mac. [Your Claude plan, an API key or a local model](/docs/claude-plan) has the whole list of what is sent and when.

### What does it cost to read a patent this way?

The app is a free download, and the Patent kind adds no Claude run of its own. Claude is not required: a model in LM Studio or Ollama answers at no charge, or answers use your own paid Claude plan or an Anthropic API key. On the two showcase patents, drafting the project took 14 to 15 seconds and $0.12 to $0.21, and describing 54 and 55 drawings took about 2 minutes and $1.26 to $1.32, at API-equivalent amounts. On a plan these count as usage, not a bill.
