---
title: "Building on Docling: page labels, figures and tables for real manuals"
metaTitle: "Building on Docling: page labels and figures"
description: "Docling turns a PDF into clean structure. Here is what Manualyst adds on top so an answer can cite the page printed in the manual, find a label in a drawing and check a table cell."
pubDate: 2026-11-30
tags: ["Docling", "PDF", "Search"]
updated: 2026-12-12
draft: false
ogAlt: "Building on Docling: page labels, figures and tables for real manuals"
---

[Docling](https://github.com/docling-project/docling), the open-source document converter that started at
IBM Research, does the hard part of reading a PDF: it finds the layout of each page, puts columns in reading
order, rebuilds tables as rows and draws a box around every picture. Manualyst uses its standard PDF pipeline
with table structure in accurate mode. Everything below is built on what Docling returns. None of it is a
change to Docling, and nothing here has been offered upstream.

What follows is what a manual needs on top of a good conversion, so that an assistant can answer with "see
p. 251" and be right.

## The page number printed on the page

A PDF numbers its sheets 1, 2, 3. A manual prints its own numbers, and they rarely match: a cover, a
contents section in roman numerals, a blank page or two. If an answer says "page 31" and the reader turns
to the 31st sheet, the citation is wrong even when the content is right.

So every page in Manualyst gets an id, chosen in this order:

1. the PDF's own page labels, when the file has them ("iv", "251");
2. a number printed alone at the top or bottom of the page, with gaps filled only when the offset to the PDF
   page is the same everywhere;
3. a journal's electronic page ("e878"), kept only as a run of at least three pages that agree on one offset,
   so a stray "e5" printed on one page is never taken for a label;
4. otherwise `pdf-N`, and for a document without pages (Word, HTML, Markdown, text) `sec-N`, one per section.
   (Since 0.1.9 a photo or screenshot imports as one page, `pdf-1`, its text read by Docling's OCR.)

Docling's footer items feed step 2 and 3; `pdftotext` always runs first and supplies the printed numbers and
running headers for Docling's pages to borrow. With several documents in one project, a reference also names
the document: `Guide:12`. [Owner's manuals](/docs/manuals) shows how to set up a project for one car,
appliance or tool and ask it.

Word and HTML files have no pages, so they are split at their headings into sections of at most about 1,200
words. The same rule exists twice, in the Python that drives Docling and in the JavaScript that reads Markdown
and text, and a test keeps the two in step.

## Every picture, cut out and kept

Docling tells us where each picture is. Manualyst crops it from the PDF page at twice the PDF's resolution, so
callout letters stay legible. Small boxes (under 40 points on both sides) are treated as icons: the symbols in
tables and beside warnings. They get almost no padding, so the neighbouring words stay out of the crop; real
figures get 6 points, enough to keep callout letters that sit just outside the box.

Each picture is stored once by the hash of its bytes, so a symbol printed on two hundred pages is stored once.
On a 643-page owner's manual this cut 1,515 pictures in 9 seconds: 610 figures and 905 icons.

## Pictures you can search

A drawing of a laptop's ports labels port 2 "Thunderbolt 5 Type-C (100W PD)". That text is in the picture,
not in the text layer, so a search for it finds nothing.

After a small document is imported, Manualyst asks Claude to describe its figures by itself if you use Claude Code (for a larger one
it shows the estimate first and waits for your go), one picture per run, with no tools at all:
an image in, a description out, every label in the picture transcribed. The description is cached by the
image's hash, the prompt's version and the model asked for, so re-extracting a manual, or a newer Docling,
does not pay for the same picture twice. Descriptions are indexed with the page, and a page that is only a
drawing becomes searchable once it has one.

Not every figure is worth a call. A document with fewer than 20 figures has all of them described; a larger
one only those on pages with fewer than 40 words of text, where the picture is the content. Icons never.

In a pilot, 8 figures were described in about 27 seconds, all 8 matching their pictures, with the text in them
copied word for word. A 12-page laptop manual printed in Ukrainian had its 3 figures described in 9 seconds
right after it was imported.

## Pages in another language

The same laptop manual is printed in Ukrainian. Its 12 pages were translated into English after the import,
in 28 seconds, again one page per run with no tools. The translation is stored next to the page, never instead
of it, and indexed as a fifth column in the search index, weighted like the page's own text. An English
question now finds the Ukrainian page. When the assistant quotes, it quotes the original and marks its own
translation as a machine translation.

<figure>
<img src="/media/stills/viewer-translated-light.webp" alt="The page viewer on a phone showing page 4 of the Ukrainian laptop manual in English, labelled as a machine translation, with a switch to the original." width="402" height="874" loading="lazy" style="width:min(100%,320px);height:auto">
<figcaption>Page 4 of the laptop manual in the page viewer: the stored English, labelled as a machine translation, with the Ukrainian original one tap away.</figcaption>
</figure>

## Tables, cell by cell

Docling writes tables as Markdown pipe tables. That matters later, when Manualyst checks the pages the
assistant writes for you. [Check sources](/blog/check-sources) looks up every number on the page it cites,
and a number in a table is often printed without its unit: the unit is in the column header. So the check reads
the pipe table cell by cell: the cell under a "%" header, the share in "n (p)", a rate printed as a fraction.
Each of those looser readings only runs after an exact match fails, and each has a negative test.

## Titles and languages

A PDF's metadata title is often wrong: a producer string ("ISO 15930 ... (PDF/X)"), a placeholder, a file
name. Manualyst decides the title before extraction, because the document's id is made from it: the metadata
title unless it looks untrustworthy, then a heading on the first page set clearly larger than the body, then
the file name. On a copy of a 20-document library the rules proposed 4 new titles and kept 16, with no wrong
one. The document's language is detected without a model, and the detector says "not sure" rather than guess:
18 English, 1 Ukrainian and 1 unknown, none wrong.

## Speed, and what we have not measured

Docling's standard pipeline read that 643-page manual, 148 pages of it with tables, in 83 to 87 seconds on a
Mac. Writing one Markdown file per page, with one serializer reused for every page, took the per-page export
from 364 seconds to 1.0 second, byte for byte the same output.

Some limits, plainly:

- Docling is optional. Without it, a PDF is read with `pdftotext`: page labels still work, but there are no
  rebuilt tables and no figures. Word and HTML need Docling, and so does reading the text in a photo.
- OCR runs through Docling when most pages have no text layer. It was measured on two scanned US patents of
  91 and 85 pages (30 November 2026): with full-page OCR every passage checked read in order, and Docling read
  the 91 pages in 69 seconds. A scanned owner's manual has not been measured yet.
- Upgrading Docling from 2.148.0 to 2.151.1 changed 116 of the manual's 643 pages, mostly for the better
  (warnings it had missed, 7 more figures), with one regression: a heading lost and a warning moved to the page
  before. The stored extraction stays on 2.148.0 for now.

Docling makes all of this possible. Thanks to the Docling project and its contributors. For the one change that
did go into Docling, on its speech side rather than its PDF side, see
[MLX Whisper in Docling, and what Manualyst adds on top](/blog/docling-mlx-whisper).
