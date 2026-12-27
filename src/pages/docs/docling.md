---
layout: ../../layouts/Doc.astro
title: "Docling"
description: "Docling reads a PDF's tables, figures and page structure, and the text in a photo or screenshot. Setup installs it by default and asks first; you can say no and install it later."
---

Docling is the open-source converter that reads a PDF's layout: tables come out as rows, the
figures are cut out (and then described, if you use Claude Code, so search finds them), and columns read in order.
Manualyst's setup installs it by default, and asks first. It needs an Apple silicon Mac: Docling has no
build for an Intel one.

## The question at setup

The first time the app starts, its setup screen asks once, **Install Docling?**, and says what it
takes:

- about 890 MB to download: Docling and its Python packages, 337 MB, into an environment of its own
  in Manualyst's folder; its models, about 530 MB, on first use; and Python itself, 25 MB, when the
  Mac has none that fits;
- about 2 GB of disk;
- 9 minutes on a busy Apple silicon Mac, most of it the download (measured on 25 December 2026).

**Install Docling** installs it. **Continue without Docling** opens the app without it.

## Which Docling

From 0.1.17, Setup installs one version of Docling on an Apple silicon Mac with macOS 14 or later:
the one this version of Manualyst was tested with, Docling 2.151.1, from a fixed list of packages
that are each checked. Before, it installed whatever was newest that day.

- **Nothing is replaced without your click.** If Setup installed your Docling earlier, **Setup and
  Checks** offers the tested one with a button that begins "Optional:". On macOS 14 or
  later, an install that fails or is stopped leaves the Docling you had.
- **Documents you already imported are not read again** by themselves. One that you read again can get
  other page text and page numbers, so citations you saved may no longer fit.
- **On macOS 13** Setup still offers the newest Docling, which is not the tested one. It takes the place
  of the one Setup installed. If yours works, do not update it.
- **On an Intel Mac** Setup offers no Docling, because Docling has no build for one. PDFs are read as text
  there, and a Docling that is already there is left alone and still used.
- **Not during an import.** While one is running, the app refuses to install or update Docling. Terminal cannot
  see the app's imports and only reminds you, so wait for them first.

Docling's own models still come from Hugging Face, and Setup does not check them.

**A Docling from December 2026 can have two faults.** One installed or updated since 8 December can put a
table's numbers in the wrong rows, and since 17 December it can fail on a scanned PDF.
[What to do](/whats-new#tables-and-scans) has the steps for each kind of Mac.

## Scanned pages

When most pages of a PDF have no text of their own, Docling reads them with OCR on your Mac. The tested
Docling does it with macOS's own text recognition. The Docling that Setup installed before 0.1.17 used
RapidOCR, which downloaded its model files from modelscope.cn at the first scan; nothing in the app said so.
On macOS 13, and with a Docling you installed yourself, that can still be so. The text the two read can differ.

Check a scan's numbers against the page. The tested Docling can lose short lines, small print and some numbers
in tables: on three pages we typed by hand it had 270 of 287 numbers. RapidOCR had 279, but kept fewer
sentences whole. Scans were tested on macOS 26 only.

On macOS 13 and on an Intel Mac a scanned PDF can fail to import. Run it through an OCR program that adds a
text layer, and import that copy.

## When Docling fails on a PDF

From 0.1.17 a PDF that has a text layer is then read as text, without its tables and figures, and the import
says so. A scan still needs Docling.

## Without Docling

PDFs are read as text only: no tables as tables, no figures cut out or described, and weaker page
structure for papers. Word and HTML files need Docling. Scanned PDFs are read through Docling's OCR,
and so is an imported image: without Docling its page has no text until its figure is described
([Photos and screenshots](#photos-and-screenshots)).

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

## Photos and screenshots

A PNG, JPEG, WebP or HEIC file is imported like any document: drop it on the import box or choose
it in the file picker. It becomes a document of one page. The page's text is Docling's reading
(OCR) of the whole picture, so even the few words of a rating plate can be searched. The picture
is also the page's figure, and Claude can describe it like a figure from a PDF. As for any
document, a description is the step that uses your Claude plan or API key, and nothing new starts it
by itself. It is an extra: importing, search and answers work without Claude.

Measured on an Apple silicon Mac with generated pictures of printed text, an import
took 6 to 15 seconds, nearly all of it Docling, and OCR read every word. The first import after
the app starts takes longer while Docling loads: about 45 seconds in the signed app, and about 7
seconds for each of the next two. No real phone photo has been imported in the signed app yet.

What Docling reads, what Claude is sent and what a published page carries is a copy made for
reading, never the file itself:

- upright, PNG or JPEG, at most 4 MB and 8,000 pixels on a side;
- without the file's metadata (where and when a photo was taken, the camera, the embedded
  thumbnail), except its color profile, without which the colors would be wrong;
- with the pixels unchanged when a PNG or JPEG is already upright and within those limits.

The file you imported is kept beside the copy, untouched, in your library on your computer.
Identifiers in an image's text, such as a serial number on a plate, are not masked.

A HEIC photo, a picture stored on its side and one past those limits are converted, with ffmpeg
(the one **Setup and Checks** installs for [recordings](/docs/recordings); for HEIC, ffmpeg 9 or
later) or with macOS's own sips. As measured on generated photos, ffmpeg 7.1 and 8.0 wrote one
tile of a HEIC stored as a grid of tiles and reported success, so a HEIC goes to ffmpeg only
when its version names release 9 or later; a snapshot build, which names no release, counts as
too old.

A converted copy is also checked against the photo's own size before it is kept, and is
never scaled up. With neither converter, a HEIC photo and a picture past the limits are
refused, and a picture stored on its side is kept as stored. A file over 40 MB or 100 megapixels
is always refused. GIF files and a link to an image are not imported.

## Installing it later

**Install Docling** in the Library's note, or the button beside Docling in **Setup and Checks...** that
begins "Install Docling", installs it whenever you like, but not on an Intel Mac. Imports use it straight away.

## A Docling you installed yourself

If Docling is already on this Mac because you installed it yourself (with pipx, for example), Manualyst
uses it and never changes it. It is not the one Manualyst was tested with, and one from December can have
the [two faults](/whats-new#steps-own-docling) above. If yours works, do not update it for
now: `pipx upgrade docling` can bring both faults.

On an Apple silicon Mac with macOS 14 or later, `manualyst setup fix docling` in Terminal installs the tested
one beside yours, and Manualyst then uses that. [Command line](/docs/cli) says how to get the `manualyst`
command.

## Rebuilding PDFs read without it

Once Docling is in, the Library names the PDFs that were read without it and offers to rebuild
them: **Rebuild with Docling**, or **Not now**. It never rebuilds by itself. A rebuild gives the
PDF its tables and figures and keeps its title and short name, but:

- the page text changes, and page numbers may change, so citations already saved in chats and
  pages may no longer point to the same page;
- a document in a language other than English needs its translations made again, a paid run that
  asks first, as any translation does.
