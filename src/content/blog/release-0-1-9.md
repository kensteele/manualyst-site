---
title: "0.1.9: photos and screenshots become documents, read by OCR, stored without place or time"
description: "The 0.1.9 release imports PNG, JPEG, WebP and HEIC files as one-page documents. Docling reads the text in the picture, and the stored copy is upright and carries no place, time or camera data."
pubDate: 2026-12-06
tags: ["Releases", "Docling", "Artifacts"]
draft: false
ogAlt: "0.1.9: photos and screenshots become documents, read by OCR, stored without place or time"
---

A photo or a screenshot is now a document in Manualyst. A PNG, JPEG, WebP or HEIC file imports as one page:
Docling reads the text in the picture, and the picture is the page's figure, which Claude can describe. The
0.1.9 release also makes the page buttons in a page the assistant writes open chapter-page labels, and takes
the permalink marks out of imported documentation pages.

The numbers that matter: in the signed app on an Apple silicon Mac, the first import after launch took 45.3
seconds while Docling loaded, and the next two took 7.3 seconds each. The stored picture is at most 4 MB and
8,000 pixels on a side. A file over 40 MB or 100 megapixels is refused.

The release is out on December 6, 2026. On 0.1.2 to 0.1.8, the app offers it itself: click **Download and
Install**. What nobody has tried by hand yet is stated at the end.

## A picture is one page, and even a rating plate's few words can be searched

Drop the file on the import box or choose it in the file picker. With
[Docling](/docs/docling#photos-and-screenshots) installed, the page's text is Docling's reading (OCR) of the
whole picture. A few words are enough to be found by search, where a PDF page that short counts as blank.

The picture is also the page's figure, which Claude can describe like a figure cut out of a PDF. A
description is the step that uses your Claude subscription, and nothing new starts it by itself. Without
Docling the page has no text until then.

## What is stored is a copy without the photo's place, time and camera

What Docling reads, what Claude is sent and what a published page carries is never the file you imported.
It is a copy: upright, PNG or JPEG, within the limits above, and without the file's metadata (where and when
a photo was taken, the camera, the embedded thumbnail) except its color profile, which the colors need. The
file itself is kept beside the copy, untouched, in your library on your Mac.

As measured, ffmpeg 9.1 kept the EXIF block, GPS included, in a PNG it
wrote, even when told to drop metadata, so Manualyst strips a converter's output again in its own code.

From the source, someone on a guest link reads the copy and can no longer download the file an image was
imported from. Before, a guest could download any document's original, a photo's GPS with it.

## A phone's HEIC photo is never stored as one of its tiles

A HEIC photo, a picture on its side and one past the limits are converted with ffmpeg (the one **Setup and
Checks** installs for [recordings](/docs/recordings)) or with macOS's own sips. A HEIC can be stored as a
grid of tiles, and that is where an older ffmpeg fails without saying so.

On 16 generated HEIC files, ffmpeg 9.1 stored every one right. ffmpeg 7.1 and 8.0 reported success after
writing one 512-pixel tile of every tiled picture. So a HEIC goes to ffmpeg only when its version names
release 9 or later, and a snapshot build counts as too old. A converted copy is also held to the size
measured for the whole picture, and is never scaled up.

## A page the assistant writes now opens "p. 2-16", not page 2

The [0.1.8 release](/blog/release-0-1-8) made a chapter-page label such as "2-16" (page 16 of chapter 2) one
page for [Check sources](/docs/check-sources) and the page buttons under an answer. Its known limit was a
page the assistant writes (an artifact), whose button still asked for page 2.

In a project one of whose documents has such labels, a new artifact page now carries a second small script
of 1,947 bytes. Each page button also says what was written, and the app opens that label only where a
document has it, and the first page of a range of two labels. A project without such labels gets the same
artifact pages as before, byte for byte, which a test pins.

## Measured on the release build

The signed and notarized Apple silicon app ran from its disk image, driven by script,
and answered its health check 18.1 seconds after launch. Three generated pictures of printed text went
through its import route, with no Claude run.

A 1400 by 700 PNG, the first import after launch, took 45.3 seconds, 43.7 of them in Docling. A 1200 by 800
HEIC made by macOS's sips, not a phone, took 7.3 seconds and became a JPEG of that size. A JPEG
stored on its side, with a camera name and a GPS block, took 7.3 seconds and was stored upright at 1200 by
800.

All three stored pictures were upright, checked by pixel, and none held any EXIF, GPS or other metadata.
Each kept file was the imported file byte for byte, and OCR read every printed line. Apple accepted all 4
notarization submissions.

## Fixed

- On the setup screen, the rule that keeps a key typed for another app from starting an install now holds
  every button and link that saves an answer or opens something outside the window. A press that came too
  soon says so in a note under the button.
- A range written short after a chapter-page label, with the chapter given once, is read to its last page
  in Check sources, the page buttons and read aloud. Before, it was cut to its first page.
- A web page imported from a documentation site no longer keeps a heading's permalink mark at the end of
  its title and headings. On one Sphinx page, 6 marks before and 0 after. A mark is cut only when its link
  names its own heading or an element around it, so a footnote sign, "§ 5" or "C#" stays.

## Updating

On 0.1.1, download 0.1.9 once from the [download page](/download/mac) and replace the app. The
[release on GitHub](https://github.com/kensteele/manualyst-releases/releases/tag/v0.1.9) has both Mac builds
and their checksums, and [What's new](/whats-new) lists every change.

## Known limits

- Without Docling an imported image has no text until its figure is described. Identifiers in an image's
  text are not masked.
- With no ffmpeg 9 or later and no sips, a HEIC photo is refused. GIF files and a link to an image are not
  imported.
- An artifact page written before this update keeps its old buttons until its kit is refreshed, a command
  run from the source. A web page imported before it keeps its permalink marks until it is imported again.
- On the setup screen, a button pressed through VoiceOver or Voice Control just as the window comes forward
  acts at once.
- Windows and Linux come later.

None of this has been tried by hand in the signed app yet. The imports above went through the import route,
not the import box. No real phone photo, iPhone HEIC or screenshot has been imported there,
and none has been described by Claude. The artifact page buttons and the setup screen were run in headless
Chrome, not in the app and not with a screen reader.
