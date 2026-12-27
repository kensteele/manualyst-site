---
layout: ../../layouts/Guide.astro
title: "Pull figures and table values out of a PDF, with the page each came from"
metaTitle: "PDF data extraction with the page cited"
description: "PDF data extraction as questions and answers: Manualyst quotes a table value or a figure with the page it is printed on, and Check sources looks each one up."
section: "Use cases"
published: "2026-12-14"
updated: "2026-12-26"
---

To pull a value out of a PDF and know where it came from, import the PDF into Manualyst, a free Mac app,
and ask for it. Docling rebuilds the tables as rows and cuts out the figures, the answer quotes the value
with its printed page number, and Check sources looks the value up on that page.

## Is this PDF data extraction, or question and answer?

Question and answer, with a citation on each value. You ask for a torque, a fuse rating, a result or a
row of a table, and the answer gives it with its page, such as "p. 251". A tap opens that page.

It is not a bulk export. No command turns every table of a PDF into a CSV file or a spreadsheet, so do not
pick Manualyst for that job. Pick it when you need a handful of values, each one traceable to the page that
prints it. From 0.1.17 you can save a table in an answer as a CSV file, with the pages it cites.

| You want | What Manualyst does |
| --- | --- |
| One value, with proof of where it is printed | Answers with the value and its page; a tap opens the page |
| Several values gathered on one page | Writes an interactive page, such as a quick card or a guide, with a page reference on every value |
| To check the values you were given | Check sources looks up each one on the page it cites |
| A table of an answer in a spreadsheet | From 0.1.17, **Save as CSV** under the table, with a last column, Sources, for the document and page a row cites |
| Every table of a PDF as a CSV file | No such export |

## How are the tables of a PDF read?

With [Docling](/docs/docling), the open-source converter that reads a PDF's layout: tables come out as
rows, and columns read in order. Manualyst uses Docling's standard PDF pipeline with table structure in
accurate mode, as [Building on Docling](/blog/building-on-docling) describes.

Setup installs Docling by default, and asks first. It takes about 890 MB to download and about 2 GB of
disk, and it needs an Apple silicon Mac. Without it a PDF is read as text only: no tables as tables, and no figures cut out or described.

On a 643-page owner's manual, 148 pages of it with tables, Docling's standard pipeline read the whole
manual in 83 to 87 seconds on a Mac.

## Can it extract a value printed only in a figure?

Often, once the figure has a description. Docling says where each picture is, and Manualyst crops it
from the page at twice the PDF's resolution, so callout letters stay legible. Claude then describes the
figure and transcribes every label in it, and the description is indexed with the page. That step is an extra: without
Claude Code the tables and the text of a PDF are read just the same.

If you use Claude Code, Claude describes every figure of a document with fewer than 20, and in a larger one the figures on pages
with little text, where the picture is the content. For a large document that waits for your go, after
an estimate. The assistant can also look at any figure while it answers.

## How do I get a table value with its page?

1. **Install Manualyst** from the [download page](/download/mac) (version %APP_VERSION%) and say yes to
   Docling at setup, on an Apple silicon Mac. Claude is not required: answers run through a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) (from 0.1.18), or through Claude Code with [your own Claude plan or an API key](/docs/claude-plan).
2. **Import the PDF** into a project: a file, or a link to one.
3. **Ask for the value** in plain words, and name the table or the row if you know it.
4. **Tap the page reference** in the answer and read the value on the page itself.
5. **Press Check sources** under the answer. It lists each value next to a citation and says whether it
   is on the cited page.

For several values at once, ask for a page in your own words, such as "a calculator for this table", or
press **Create a Quick Card** in an empty chat. [Interactive pages](/docs/interactive-pages) says what
each button makes and what a run has taken.

## How does Check sources read a table?

Cell by cell. A number in a table is often printed without its unit, which sits in the column header.
So [Check sources](/docs/check-sources) reads a whole cell under a "%" header, the share in "n (p)" and
a rate printed as a fraction. Each of these looser readings runs only after an exact match fails.

It also reads numbers the way documents print them:

- **Raised decimal points.** Journals such as The Lancet print "61·4%". A raised dot between digits is
  read as a decimal point; a decimal comma is never read as one.
- **Rounding.** A rounded match counts only when the document is more precise and the unit agrees, and
  it is reported as rounded.
- **Statistics.** "61·4% (95% CI 58·2 to 64·5)" must match all three numbers in order, and "17/45 (38%)"
  both the counts and the share.

Check sources is plain code. No model reads anything, nothing is sent anywhere, and it costs nothing.

## What does "not found" mean?

That the check could not place the value on the cited page, not that the value is wrong. The report
says "not found on the cited page", never "wrong". The usual reasons are a value written another way
than on the page, or a value printed only in a drawing that has no description. Open the page and look.

The report can also say that a value is in a figure's description on the page, elsewhere in the
project's documents, or "number only": the number is on the cited page without the unit next to it, as
when a torque table puts the unit in the column header.

## How often does it find the values?

On three guides the assistant wrote, 142 of 144, 103 of 117 and 116 of 122 values were found on their
cited pages, measured in November 2026 with no model involved. The
[Check sources post](/blog/check-sources) has every measurement.

One [showcase](/showcase) clip shows the report on a guide the assistant wrote for a laptop whose manual
is printed in Ukrainian: 41 values, 23 found on the cited page, 13 in a figure's description and 3 not
found when it was captured. After that manual's figures were described, the values not found on its two
guides went from 8 to 0 and from 16 to 3. Those numbers were printed only in drawings.

## What are the limits?

- An answer is written by a model and can still miss a page or misread a table. Read the cited page
  before you rely on a number.
- Check sources checks values with a unit, statistics written whole and quotes next to a page
  reference. A bare number with no unit is not checked.
- With every question, the question, the project's profile and the pages the assistant reads go to the model you choose: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude under your own plan or key. The PDF, the search index and your chats stay in a folder on your
  Mac.

## Questions

### Can Manualyst extract tables from a PDF into CSV or Excel?

Not every table of a PDF at once. Manualyst reads a PDF's tables as rows, through Docling, so that it can
answer a question about a cell and cite the page. Ask for the table you need, and from 0.1.17 press **Save
as CSV** under the table in the answer. The file is made for a spreadsheet and has a last column, Sources, for
the document and page a row cites. The table is the one the assistant wrote, so check it against the page.

### How do I know an extracted value is the one printed in the PDF?

Tap the page reference: the page opens and you read the value yourself. Then press **Check sources**
under the answer. It looks up each value next to a citation on the page it cites and reports where it
found it: on the cited page, in a figure's description there, elsewhere in the project's documents, or
not found. A button beside each line opens the page.

### Does it work on a scanned PDF?

Yes, with Docling on an Apple silicon Mac. When most pages of a PDF have no text of their own, Docling reads them with OCR on
your Mac, so search and answers work on a scan too. This was measured on two scanned US patents of 91
and 85 pages; a scanned owner's manual has not been measured yet. OCR can slip on small print, so read
the cited page before you act on a number. On macOS 13 a scanned PDF can fail to import
([Scanned pages](/docs/docling#scanned-pages)).

### Can it read numbers from a chart or a drawing?

Often. If you use Claude Code, Claude describes a document's figures and transcribes the labels in them, and search reads those
descriptions, so a value printed only in a drawing can be found. In a long document the descriptions
are written only after you start them. Check sources reports a value it finds that way as in a figure's
description on the cited page.

### What does PDF data extraction cost in Manualyst?

The app is free, and it has no subscription of its own. From 0.1.18 a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) answers at no charge. If you choose Claude, answers run through Claude Code with your own Claude Pro, Max or Ultra plan or an Anthropic API key. Measured on a Claude subscription, two questions
about a research paper came to $0.19 and $0.20, API-equivalent. On a plan these count against its usage
limits; with an API key they are what the API bills.
