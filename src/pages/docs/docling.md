---
layout: ../../layouts/Doc.astro
title: "Docling"
description: "Docling reads a PDF's tables, figures and page structure. Setup installs it by default and asks first; you can say no and install it later."
---

Docling is the open-source converter that reads a PDF's layout: tables come out as rows, the
figures are cut out (and then described, so search finds them), and columns read in order.
Manualyst's setup installs it by default, and asks first.

## The question at setup

The first time the app starts, its setup screen asks once, **Install Docling?**, and says what it
takes:

- about 870 MB to download: Docling and its Python packages, into an environment of its own in
  Manualyst's folder; its models, about 520 MB, on first use; and Python itself, 25 MB, when the
  Mac has none that fits;
- about 2 GB of disk;
- about 3 minutes on an Apple silicon Mac with a fast connection.

**Install Docling** installs it. **Continue without Docling** opens the app without it.

## Without Docling

PDFs are read as text only: no tables as tables, no figures cut out or described, and weaker page
structure for papers. Word and HTML files need Docling. Scanned PDFs are read through Docling's OCR.

If you said no, the Library says what PDFs lose, with **Don't show again** to turn the note off,
and Setup and Checks lists Docling as not installed, by your choice.

## Web pages

A web page imported from a link, or a saved HTML file, is read with Docling as its main content,
without the site's navigation, sidebars and footer. Measured on eight saved public pages, the
share of words from outside the page's own content was 1.4% to 62.4% before this was added; now
it is under 3% on seven of them and 20.8% on a news article, where what is left is the byline and
image captions.

Notes and warnings, tables, code and tab panels are kept, a very short page is read whole, and
the page as fetched is kept beside it. A link with a user name or password in it is refused before
anything is downloaded, and a web page may be up to 25 MB.

## Installing it later

**Install Docling** in the Library's note, or the Fix button beside Docling in **Setup and
Checks...**, installs it whenever you like. Imports use it straight away.

If Docling is already on this Mac (installed with pipx, for example), Setup and Checks marks the
update line beside it as optional, not as if Docling were missing: to get a newer Docling later,
run `pipx upgrade docling` in Terminal. Manualyst does not look for new Docling versions.

## Rebuilding PDFs read without it

Once Docling is in, the Library names the PDFs that were read without it and offers to rebuild
them: **Rebuild with Docling**, or **Not now**. It never rebuilds by itself. A rebuild gives the
PDF its tables and figures and keeps its title and short name, but:

- the page text changes, and page numbers may change, so citations already saved in chats and
  pages may no longer point to the same page;
- a document in a language other than English needs its translations made again, a paid run that
  asks first, as any translation does.
