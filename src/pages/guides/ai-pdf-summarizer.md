---
layout: ../../layouts/Guide.astro
title: "An AI PDF summarizer that cites the page"
metaTitle: "AI PDF summarizer that cites the page"
description: "Use Manualyst, a free Mac app, as an AI PDF summarizer: ask for a summary of a paper or a report, and each point cites the printed page, one tap away."
section: "Guides"
published: "2026-12-14"
updated: "2026-12-26"
---

Manualyst is a free Mac app you can use as an AI PDF summarizer whose work you can check. Import a PDF,
ask for a summary in chat, and the answer cites the page number printed in the document. A tap opens that
page, and Check sources looks up the summary's numbers and quotes on the pages it cites.

## How do I summarize a PDF with Manualyst?

You ask for the summary in a chat. Manualyst has no separate Summarize button: a summary is an answer
like any other, so it cites its pages like any other.

1. **Install Manualyst** (version %APP_VERSION%) on a Mac with macOS 13 or later, Apple silicon or Intel
   ([Installing Manualyst on a Mac](/docs/install-mac)). Claude is not required: its answers run through a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) (from 0.1.18), or through Claude Code with your own Claude plan or an Anthropic API key ([what each setup takes](/docs/claude-plan)). Tables, figures and
   scanned pages need [Docling](/docs/docling), which runs on Apple silicon only.
2. **Import the PDF.** Choose **New project** in the top bar and add the file, or a link to it. Pick
   a kind, or leave it to the app and Claude chooses one from the documents (without Claude Code, pick it yourself).
3. **Ask for the summary you want**, in plain words: "Summarize chapter 4", "What are the main findings,
   with citations?", "Sum up the report's recommendations in five points".
4. **Tap a page reference** in the answer to read the page yourself.
5. **Press Check sources** under the answer to see whether each cited quote, and each value with a unit, is on its page.

## What makes a summary that cites the page different?

You can check it. A PDF summarizer that returns a paragraph with no references leaves you to trust it or
reread the document. A summary from Manualyst points at the page behind each point, so checking one claim
takes one tap.

The page is the one printed in the document, not the sheet's place in the file. [How Manualyst reads a
PDF](/how-it-works) explains it: a reference to page 31 means the page printed 31, not the 31st sheet. A
page with no printed number is cited as "pdf-N", and in a project with several documents the reference
names the document too, as in "[Warranty p. 12]".

The assistant reads the pages before it answers, through read-only tools that search the project's
documents. Where the documents are silent, it says so.

## Which kinds of summary can Manualyst make?

Three, all documented: an answer in chat, a one-screen Quick Card, and an Interactive Guide. The card and
the guide are [interactive pages](/docs/interactive-pages) made by buttons in an empty chat, and they
cover the whole project, not one chapter.

| What you ask for | What you get | Measured time and cost |
| --- | --- | --- |
| A question in chat ("Summarize chapter 4") | An answer in the chat, each point with its page reference | Not measured for a summary. Two questions about a research paper cost $0.19 and $0.20 (2 December 2026) |
| **Create a Quick Card** | One screen: a headline and the five to seven points that matter most, as tiles that open to their detail and page, around one diagram or chart | 5.4 to 8.9 minutes, $2.52 to $3.68, on a 31-page paper, a 547-page project and a 616-page manual (2 December 2026) |
| **Create an Interactive Guide** | About six to ten sections, each built around a tappable diagram, step-through, table, calculator or chart, with a quick-reference card at the end | 20.5 minutes, $9.65, for a 616-page project (2 December 2026) |

The amounts are API-equivalent, as Claude Code reports them, and one run each. On a Claude plan they are
usage, not a bill. The Quick Card is sent at once; before a guide, the app says what such runs have taken
and waits for **Send anyway**.

## How does Check sources check a summary?

It looks up each quote of the summary, and each value with a unit, on the page it cites, with plain code. No model reads
anything, nothing is sent anywhere, and it costs nothing. [Check sources](/docs/check-sources) lists:

- each value next to a citation (a percentage, an interval, a rating) and whether it is on the cited
  page, in the description of a figure there, elsewhere in the project's documents, or not found;
- each quoted passage with a reference, and whether it is on that page word for word.

A page button beside each line opens the page. The report is a heuristic and says so: a value it cannot
place is "not found on the cited page", never "wrong".

It checks numbers and quotes, not the summary's reasoning. A sentence with no value and no quotation is
not checked, and neither is a value with no citation on its line. For those, the page reference is your
check.

## Which documents can it summarize?

Any document you can import: PDF papers, reports and manuals, Word, HTML, Markdown and text files, or a link to
one. Word and HTML need Docling, which setup installs after asking once, on an Apple silicon Mac. Scanned PDFs are read through
Docling's OCR on your Mac.

The kind of project shapes the answer. In a [Research project](/docs/research-papers) the assistant keeps
a paper's claims apart from its evidence and is told to read the results, since abstracts and conclusions
often say more than the results show. That matters for a document summarizer: a summary of the abstract
alone is not a summary of the paper.

A PDF that is not in English has its pages translated into English after import, so an English request
finds the page. Quotes stay in the original language, with the translation marked as a machine
translation. The translation is an extra that Claude does: without Claude Code the pages stay in their own language, and search finds them by their own words.

If you use it as an AI textbook summarizer, ask chapter by chapter. The measured runs on this site are
papers, patents and manuals; no textbook has been measured here.

## What leaves my Mac when I ask for a summary?

Your question, the project's profile and the pages the assistant reads go to the model you choose, to write the answer: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude, under your own account. The documents you import, their search index and your chats stay in one
folder on your Mac. After an import, if you use Claude Code (it is set up, and not set to **Never use it** in Settings), Claude also reads parts of the document to draft the project's
suggested questions and profile. [Your Claude plan, an API key or a local model](/docs/claude-plan) has the whole list.

## What are the limits?

- PDF summarization is done by a model. It can miss a page or misread a table, so read the cited page
  before you rely on a number.
- Check sources reads values and quotes only, and "not found" often means a value written another way
  than on the page, or printed only in a drawing that has no description.
- Manualyst needs a Mac, and a model in LM Studio or Ollama, or a paid Claude plan or an Anthropic API key. On a plan, an answer counts
  against the plan's usage limits.

## Questions

### Is there a free AI PDF summarizer for Mac?

Manualyst is one, if a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) writes the summary: from 0.1.18 that takes no plan and no key, only a Mac with enough memory. The app is a free download, with no account. It has no subscription of its own. Answers from Claude are a choice and are not free to run. They go through Claude Code with your own Claude Pro, Max or Ultra plan or an Anthropic API key, and Claude's free plan does not include Claude Code. On
a plan, a summary counts against your plan's usage limits; with an API key it is billed at the API's
rates.

### Which is the best PDF summarizer?

No tool has been shown to be the best PDF summarizer, and Manualyst has not been measured against the
others. What it offers is a summary you can check: each point cites the page number printed in the PDF,
a tap opens that page, and Check sources looks up the numbers and quotes there. On three guides the
assistant wrote, measured on 27 November 2026, 142 of 144, 103 of 117 and 116 of 122 values were found on
their cited pages.

### Can it summarize a scanned PDF?

Yes, with Docling, which setup installs by default on an Apple silicon Mac. When most pages of a PDF have no text of their own,
Docling reads them with OCR on your Mac, so search and answers work on a scan too. OCR can slip on small
print, so read the cited page before you rely on a number. It has been checked on two scanned patents of
91 and 85 pages, not yet on a scanned owner's manual. On macOS 13 a scanned PDF can fail to import
([Scanned pages](/docs/docling#scanned-pages)).

### Can I always get a short summary first?

Yes. A project's Instructions, up to 4,000 characters, change the focus, tone and format of every answer,
and "always give a short summary first" is one of the app's own examples. They come after the built-in
rules and never replace them: the assistant still looks things up, reads pages before answering and cites
them.

### Can I share a summary with someone else?

A Quick Card or a guide, yes; a chat answer, no. Share link passes on a page the assistant made through a
private link, encrypted on your Mac, for 1, 7 or 30 days, and you can revoke it. It needs an approved
Manualyst account. Only pages the assistant made can be shared, not a document, a chat or a project.
[How Share link works](/docs/share-link).
