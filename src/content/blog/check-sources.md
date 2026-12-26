---
title: "Check sources: looking up numbers and quotes without another model call"
metaTitle: "Check sources: numbers and quotes, no model"
description: "When the assistant writes you a guide, Check sources looks up each value and quote on the page it cites, with plain code and no second model. What it checks, how it reads tables, and how often it is right."
pubDate: 2026-11-30
updated: 2026-12-12
tags: ["Check sources", "Citations"]
draft: false
ogAlt: "Check sources: numbers and quotes looked up on the page they cite"
---

Ask Manualyst for a guide, a checklist or an explainer and the assistant writes an interactive page: every
value with its page reference. A long one holds fifty numbers or more. Checking each one by hand means opening
fifty pages. Asking a second model to check the first one means trusting a second model.

Check sources does neither. It is ordinary code: it reads the page the assistant wrote, finds every value and
every quotation that stands next to a page reference, opens the cited page in your library and looks for it
there. No model is called, so a check costs nothing and gives the same answer every time.

## What it reports

For each value with a unit, it says whether it was found:

- **on the cited page**;
- **in a figure's description** on that page, when the number is printed only in a drawing;
- **in the translation**, when the value is only in the page's stored machine translation into English;
- **number only**, when the number is on the page without the unit the guide gives it;
- **elsewhere** in your documents, and where;
- or **not found**.

It also lists references to pages that do not exist. Statistics are compared whole, never by their estimate
alone: "61·4% (95% CI 58·2 to 64·5)" must match all three numbers in order, and "17/45 (38%)" both the counts
and the share.

Quotes get their own check. Every passage in quotation marks with a page reference is looked up word for word
on the cited page: found, across two pages, at a page break, on another page, worded differently (with a word
by word difference), not found, or too short to check (under four words). Words are compared without case,
punctuation or spacing, so a quote is not "wrong" because a PDF split a word over two lines. Page breaks are
decided from the PDF's own text layer, because a converter files a paragraph that runs over a break whole on
its first page.

<figure>
<img src="/media/stills/check-sources-light.webp" alt="The Check sources report on a phone: 67 references, 41 values, 23 found on the cited page, 13 in a figure's description, 3 not found; each value listed under its page." width="402" height="874" loading="lazy" style="width:min(100%,320px);height:auto">
<figcaption>Check sources on a guide the assistant wrote for a laptop whose manual is printed in Ukrainian. "3 hours" was reported not found when this was captured: on p. 4 the manual's text reads the 3 as the Cyrillic letter "З". Since 0.1.5 a value found only in the page's machine translation, as this one is, is reported as in the translation.</figcaption>
</figure>

## It says "not found", never "wrong"

A heuristic should sound like one. The report says "not found on the cited page", not "wrong". A value can be
right and still not be found: printed as a fraction in a table, rounded on the page, with a unit the page
prints in another alphabet.

That wording came from measuring. An independent check of all 681 numbers on one explainer against the PDF
found no wrong value, while Check sources, before the looser readings below, found only 28 of its 54 values with a
unit on the cited pages. Looking at the misses turned up real gaps in the reader, not in the page.

## Reading numbers the way documents print them

Most of the work is in reading numbers as a document prints them:

- **Raised decimal points.** Journals such as The Lancet print "61·4%". An early version read that as "4%"
  and so reported some values as found when they were not. A raised dot between digits is now a decimal
  point, in the page and in the document alike; a decimal comma is never read as one.
- **Tables.** Documents converted with Docling keep their tables as rows. A number in a table is often
  printed without its unit, which sits in the column header, so the check reads the table cell by cell: a
  whole cell under a "%" header, the share in "n (p)", a rate printed as a fraction.
- **Rounding.** A page may print 38.4 where the guide says 38. Rounded matches count only when the document
  is more precise and the unit agrees, never for a range's bounds, and they are reported as rounded.
- **Appendices.** A reference such as "appendix p 25" is looked for only in the appendix document, by its
  printed page label.
- **Compound units.** From 0.1.5 "100 lb-ft" is a torque, never "100 lb", and "5 amp hours" is 5 Ah, never
  5 A, on the page and in the guide alike.

Each of these looser readings runs only after an exact match fails, is reported as what it is, and has a
negative test: the same shape with a wrong value must stay "not found".

## How often it is right

All of these were measured between 27 and 29 November 2026 on real pages the assistant wrote, with no model
involved:

- On three guides, 142 of 144, 103 of 117 and 116 of 122 values were found on the cited pages.
- On an explainer of a 50-page research paper, the looser readings took values found on their pages from 28
  of 54 to 49 of 53. Every one of the 68 values across all pages that became "found" was opened on its page by
  hand; none was false.
- The same explainer's first version had been read by an independent check. Of its 190 quotes, the quote check
  found 152 on the cited page, 4 across a page break (the independent check: 4), 6 on another page (6 of the
  independent check's 7) and 4 worded differently (4 of its 5).
- On a guide for a laptop whose manual is printed in Ukrainian, values found went from 4 of 41 to 23 once the
  check read Ukrainian unit symbols. After the manual's figures were described, the values not found on its two
  guides went from 8 to 0 and from 16 to 3: those numbers were printed only in drawings.

Reports are kept for the same file, version and documents, so opening one again is instant: a second pass over
24 pages took 21 ms instead of 2,539 ms.

## What it does not do

*Updated December 2, 2026:* from the 0.1.4 release, Check sources also checks chat answers. A **Check
sources** button under any answer that cites a page or a moment in a recording lists each value and quote
beside a citation and where it was found, the same way as for a page the assistant writes. The [Check sources
docs](/docs/check-sources) show both.

It checks values with a unit, statistics and quotes next to a page reference; a bare number with no unit is
not checked. Quotes are compared with the document's original text only, so a quote taken from a machine
translation is not reported as found. On a very large page the check stops at a set amount of work and says
how many references it checked. Finding a value on the cited page says the page supports that number, not
that the sentence around it is right. Treat the report as a list of places to look, which is what it is for.

## Questions

### Does Check sources use AI to check the answer?

No. Check sources is ordinary code: it finds each value and quotation next to a page reference, opens the
cited page in your library and looks for it there. No model is called, so a check costs nothing and gives the
same answer every time.

### Can Check sources tell me an answer is wrong?

No, and it does not try. It reports "not found on the cited page", never "wrong", because a value can be right
and still not be found: printed in a table without its unit, rounded on the page, or in another alphabet.
Treat a value it did not find as a page to read yourself.

### How often does it find the values on the cited page?

On three guides the assistant wrote, measured in November 2026, it found 142 of 144, 103 of 117 and 116 of
122 values on their cited pages. Every value that the looser readings turned into "found" was opened on its
page by hand, and none was false.
