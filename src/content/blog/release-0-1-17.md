---
title: "0.1.17: the quoted words, marked on their page"
description: "With the 0.1.17 release a quote in an answer is marked on the page it cites, a table saves as CSV with its sources, and Setup installs one tested Docling."
pubDate: 2026-12-25
tags: ["Releases"]
draft: false
ogAlt: "0.1.17: the quoted words, marked on their page"
---

From the 0.1.17 release, a tap on a citation can open its page with the quoted words marked. A table in a reply
saves as a CSV file with its sources, and Setup installs one tested version of Docling, the program that reads
tables and scanned pages.

**Did a scanned PDF fail to import, or did you import documents with tables since 8 December?** Updating
Manualyst alone repairs neither. [What to do](/whats-new#tables-and-scans) has the steps for each kind of Mac.

In the app, choose **Check for Updates...**, then **Download and Install**. From 0.1.16 no account is needed; on
0.1.11 to 0.1.15, sign in to your Manualyst account first. Or download it from the
[download page](/download/mac). If you have 0.1.10 or earlier, the app cannot find this update, so download it
once and replace the app. Your library and chats are kept.

## Tables and scans since December

A Docling installed or updated since 8 December can put a table's numbers in the wrong rows, and nothing marks
them. We saw it in one table of a flight handbook. One that Setup installed or updated since 17 December can also
fail on a scanned PDF: the import ends with "Docling failed" and nothing is stored.

On an Apple silicon Mac with macOS 14 or later, one button in **Setup and Checks** puts the tested Docling in
place. Then import the failed scans again, and read again each document whose tables matter to you. On macOS 13 and
on an Intel Mac the tested Docling is not available, and [the steps](/whats-new#tables-and-scans) say what to do
instead.

## The quoted words, marked

Press **Check sources** under an answer. Then tap a citation, or a quote in the report: its page opens with the
quoted words marked and in view. The marks last until the page is reloaded; then check again.

Only quotes are marked, not values, and only where the place on the page is sure.
[Check sources](/docs/check-sources#the-quoted-words-marked-on-their-page) has the cases that get no mark.

## Check sources finds more

A value in an answer is now found when the page writes it a little differently: "8 quarts" where the page says
"8-quart", and "10 to 15 PSI" where it says "PSIG". "1/4 inch" is read as one number.

In twenty saved answers it found 118 of 133 quotes and values on their cited pages. Before, it found 107.

## A table as a CSV file, with its sources

**Save as CSV** under a reply's table saves it for a spreadsheet. The last column, Sources, names the document and
page a row cites. In Terminal, `manualyst chats table <chat>` prints the same with your profile's identifiers
hidden, and `manualyst chats list --all` shows each chat's ID. [Command line](/docs/cli#a-replys-table) has the
options.

## One tested Docling

On an Apple silicon Mac with macOS 14 or later, Setup now installs the one Docling version this Manualyst was
tested with. Before, it installed the newest of the day. Nothing is replaced without your click, and an install
that fails or is stopped leaves the Docling you had. Documents you already imported stay as they are until you
read them again.

The tested Docling reads scanned pages and photos with macOS's own text recognition, on your Mac, so the text can
differ from before. Earlier ones from Setup used RapidOCR, which downloaded its model files from modelscope.cn at
the first scan; nothing in the app said so. On macOS 13, and with a Docling you installed yourself, that can still
be so. Docling's own models still come from Hugging Face.

On an Intel Mac Setup no longer offers Docling, which has no build for one. PDFs are read as text there, and a
Docling that is already there is left alone. On macOS 13 Setup still offers the newest Docling, which can have both
faults above. A Docling you installed yourself, with pipx for example, is never changed. If yours works, do not
update it for now.
[Docling](/docs/docling#which-docling) has the details.

Tested before release, both versions with the tested Docling: 0.1.17 and 0.1.16 give the same page text on
all 965 pages of seven test documents. We asked both the same twenty questions, once each: both cited the
pages we had noted as needed for every answer, and no page that does not exist. In our citation test, ten
other questions asked twice of 0.1.17 alone, 20 of 20 answers passed. All these answers ran without
Manualyst's skills.

## Fixed

- A folder of code that lies inside a larger git project is now copied without the files that the project's ignore
  file leaves out. In 0.1.15 and 0.1.16 only a folder with its own `.git` was: such files were copied into the app's
  folder, where an answer could read them and send them to Claude. Key files such as `.env` were left out. If you
  added such a folder, add it again: that replaces the copy. A folder that the project ignores as a whole is still
  copied when you choose it, less what its own ignore files leave out.
- A folder of code cannot start a program. In 0.1.15 and 0.1.16, adding a folder prepared to do harm could run a
  program named in its git settings. A repository added by its GitHub link was not affected.
- When Docling fails on a PDF that has a text layer, the PDF is read as text, and the import says so. A scan still
  needs Docling.
- With Claude Code 2.1.349 and later an answer could be stopped at its start, and the next ones went without
  Manualyst's skills. Both are fixed.
- An answer with hundreds of spaces between two citations could hold Check sources for seconds. It no longer does.

## Known limits

- Check a scan's numbers against the page. The tested Docling can lose short lines, small print and some numbers in
  tables. On three pages we typed by hand it had 270 of 287 numbers; RapidOCR had 279, but kept fewer sentences
  whole. Scans were tested on macOS 26 only.
- The tested Docling puts one paragraph a page early in two of our test documents, and leaves out one table of
  airport signs.
- A line that holds several quotes and citations, joined by a dash or a colon, can lose some of its marks, and one
  rare wording can mark the wrong quote. Words that are also in a web page's address get no mark.
- Sources in a CSV file is empty where a row seems to name a page in a way we cannot read for sure, and a page
  written in an unusual way ("P14") can be missed: check Sources against the row when a table names pages in its
  own way.
- In a CSV file, a citation that names no document gets the title of the project's one document as it is today, also
  when the answer was written about an earlier one. Two documents with one title keep the citation as the answer
  wrote it. A negative number has an apostrophe before it, and where a spreadsheet splits the file at ";", a cell can
  still be read as a formula.
- A folder of code that holds other git repositories, inside a larger git project, is copied without them: add each
  repository by itself.
- Windows and Linux come later.

[What's new](/whats-new) has every release in short.
