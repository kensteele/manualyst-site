---
layout: ../../layouts/Doc.astro
title: "Check sources"
description: "Look up each number and quote of an answer, or of a page the assistant wrote, on the page it cites, with plain code and no model."
---

Check sources looks up the numbers and quotes in an answer on the pages they cite. It is plain
code: no model reads anything, nothing is sent anywhere, and it costs nothing. It changes nothing
either: the answer and the chat stay as they were.

## Under an answer

Every chat answer that cites a page, or a moment in a recording, has a **Check sources** button.
The report lists:

- each value next to a citation (a torque, a fuse rating, a percentage, an interval) and whether
  it is on the cited page, in the description of a figure there, elsewhere in the project's
  documents (and where), or not found;
- each quoted passage with a reference, and whether it is on that page word for word.

A page button beside each line opens the page, so you can look for yourself.

### What it reads

An answer's line (a paragraph, a list item or a table row) is the unit: a value goes with a
citation on its own line, and a list or table under a lead-in such as "**Sizes** [p. 2]:" goes with
that citation. Values with no citation on their line are not checked. Quoted question blocks and
code are left out.

## On a page the assistant wrote

A guide, a checklist or an explainer the assistant writes for you has the same button in its
viewer. It goes through the page value by value and quote by quote, and reads tables cell by cell.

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
