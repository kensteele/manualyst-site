---
layout: ../../layouts/Doc.astro
title: "Check sources: look up AI numbers and quotes"
description: "Look up the quotes of an answer, or of a page the assistant wrote, and its values with a unit, on the pages they cite, with plain code and no model."
---

Check sources looks up the numbers and quotes in an answer on the pages they cite. It is plain
code: no model reads anything, nothing is sent anywhere, and it costs nothing. It changes nothing
either: the answer and the chat stay as they were.

It is part of Manualyst, a [Mac app](/download/mac) for macOS 13 or later whose answers run through your own [Claude plan or an Anthropic API key](/docs/claude-plan), or, from 0.1.18, a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag). The check itself uses none of them.

## Under an answer

Every chat answer that cites a page, or a moment in a recording, has a **Check sources** button.
The report lists:

- each value next to a citation (a percentage, an estimate with its interval, a torque, a fuse rating) and whether
  it is on the cited page, in the description of a figure there, elsewhere in the project's
  documents (and where), or not found;
- each quoted passage with a reference, and whether it is on that page word for word.

A page button beside each line opens the page, so you can look for yourself.

### The quoted words, marked on their page

From 0.1.17, press **Check sources** first. Then tap a citation in the answer, or a quote in the report: its
page opens with the quoted words marked and in view.

- Only quotes are marked, not values. The report still says where it found each value.
- A quote is marked only where its place on the page is sure. A line that holds several quotes and citations,
  joined by a dash or a colon, can lose some of its marks, and one rare wording can mark the wrong quote.
  Words that are also in a web page's address get no mark.
- The marks last until Manualyst's page is reloaded. Then press **Check sources** again.
- When a page is shown in translation, a line above the text says that the quoted words are in the original.

### What it reads

An answer's line (a paragraph, a list item or a table row) is the unit: a value goes with a
citation on its own line, and a list or table under a lead-in such as "**Sizes** [p. 2]:" goes with
that citation. Values with no citation on their line are not checked, and neither is a bare count, such as "7 of 50"; a count with
its percentage, such as "421/686 (61.4%)", is. Quoted question blocks and
code are left out.

From 0.1.17 a value in an answer is also found when the page writes it a little differently: "8 quarts"
where the page says "8-quart", and "10 to 15 PSI" where it says "PSIG". "1/4 inch" is read as one number, never
as 4 inches. In twenty saved answers the check found 118 of 133 quotes and values on their cited pages; before,
107.

## On a page the assistant wrote

A guide, a checklist or an explainer the assistant writes for you has the same button in its
viewer. It goes through the page value by value and quote by quote, and reads tables cell by cell.

## Save a table with its sources

From 0.1.17 a table of a saved reply has a **Save as CSV** button under it. The file is made for a spreadsheet and
holds the table's cells without their citations, and a last column, **Sources**, that names the document and
page a row cites. In Terminal, `manualyst chats table` prints the same rows
([Command line](/docs/cli#a-replys-table)).

- It saves a table the assistant wrote. Check its values against the pages, as for any answer.
- A row with no citation of its own gets the page of a lead-in that ends in a colon, such as "**Sizes** [p. 2]:",
  when one stands before the table.
- Sources is empty where a row seems to name a page in a way Manualyst cannot read for sure, and a page written
  in an unusual way ("P14") can be missed: check Sources against the row when a table names pages in its own way.
- A citation that names no document gets the title of the project's one document as it is today, also when the
  answer was written about an earlier one. Two documents with one title keep the citation as the answer wrote it.
- A negative number has an apostrophe before it, so that a spreadsheet does not run it as a formula. Where a
  spreadsheet splits the file at ";", a cell can still be read as a formula.

## Reading the report

It is a heuristic, and its wording says so: a value it cannot place is "not found on the cited
page", never "wrong". The usual reasons are a value written another way than on the page, or a value
printed only in a drawing that has no description. Open the page and look. A value that only the
page's machine translation has is found there, and the report says so.

On a very large page the check stops after a fixed amount of work, so it never holds up the app,
and says how many references it checked.

## Questions

### How do I check that an AI answer's numbers are on the cited page?

Press **Check sources** under an answer that cites a page. It lists each value next to a citation and
each quoted passage, and whether it is on the cited page, in a figure's description there, elsewhere in
the project's documents, or not found, with a button that opens each page.

### What does "number only" mean in the report?

The number is on the cited page, but without the unit next to it, as when a torque table prints its values
plain and puts the unit in the column header, "Torque (lb-ft)", and the answer says "150 lb-ft". Open the
page and check that the number is the one the answer means. A percentage is the exception: in a table
whose column or row is headed with %, a plain cell counts as found.

### Can I check a guide or an explainer the assistant made?

Yes. A page the assistant wrote for you has the same **Check sources** button in its viewer. It goes
through the page value by value and quote by quote and reads its tables cell by cell, so a quick card or
an explainer is checked the way an answer is.
