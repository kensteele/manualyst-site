---
layout: ../../layouts/Doc.astro
title: "Docling"
description: "Docling reads a PDF's tables, figures and page structure, and the text in a photo or screenshot. Setup installs it by default and asks first; you can say no and install it later."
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
by itself.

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
