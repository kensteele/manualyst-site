---
title: "MLX Whisper in Docling, and what Manualyst adds on top"
description: "In 2025 I added MLX Whisper to Docling's speech pipeline; it shipped in Docling 2.58.0. Manualyst builds on Docling's PDF side. What went upstream, what stays in the app, and what has not been offered."
pubDate: 2026-11-30
tags: ["Docling", "Open source", "Apple silicon"]
draft: false
author: "Ken Steele"
ogAlt: "MLX Whisper in Docling, and what Manualyst adds on top"
---

Manualyst reads PDFs with [Docling](https://github.com/docling-project/docling), the open-source document
converter from the Docling project. A year before Manualyst existed, I sent Docling one change of my own, for a
different part of it: speech recognition on a Mac. This post is the record of that change, with links to every
fact, and a map of what Manualyst builds on Docling's PDF side, which lives in the app and has not been offered
upstream.

## Upstream: MLX Whisper in Docling's speech pipeline

Docling converts recordings too. Its ASR (automatic speech recognition) pipeline runs OpenAI's Whisper and turns
an audio file into a document. On a Mac it ran Whisper's own implementation, which did not use the Apple silicon
GPU. [mlx-whisper](https://pypi.org/project/mlx-whisper/) runs the same Whisper models on Apple's MLX framework,
which does.

I opened [issue 2364](https://github.com/docling-project/docling/issues/2364) and
[pull request 2366](https://github.com/docling-project/docling/pull/2366), "MLX Whisper Support for Apple
Silicon", on 2 October 2025. It was merged on 21 October 2025 as commit
[657ce8b](https://github.com/docling-project/docling/commit/657ce8b01cecd4983075142a64c076abb35e80ae) and
released the next day in [Docling 2.58.0](https://github.com/docling-project/docling/releases/tag/v2.58.0).

What it changed, as merged:

- **An MLX framework for ASR.** Docling's list of ASR frameworks had an MLX entry commented out as "disabled for
  now". The change turned it on, with its own options (`InlineAsrMlxWhisperOptions`) and a model that calls
  mlx-whisper.
- **The usual model names pick the fast path.** `WHISPER_TINY`, `WHISPER_BASE`, `WHISPER_TURBO` and the other
  sizes choose mlx-whisper when the Mac's GPU (MPS) is available and mlx-whisper is installed, and Whisper's own
  implementation otherwise. Code that already used them gets MLX on a Mac without a change.
- **Explicit variants.** Every size also has an `_MLX` and a `_NATIVE` version (`whisper_turbo_mlx`,
  `whisper_turbo_native` on the command line) for anyone who wants one implementation whatever the hardware.
- **More audio formats, in one place.** The audio file extensions and MIME types moved into Docling's format
  tables, which added M4A, AAC, OGG, FLAC and the sound of MP4, AVI and MOV files to WAV and MP3.
- **Packaging, an example and tests.** mlx-whisper joined the `asr` extra, installed only on Apple silicon Macs;
  `docs/examples/mlx_whisper_example.py` shows it in use, and tests cover the model choice and both
  implementations.

The pull request reported these timings for one 10-second sample on an Apple silicon Mac:

| Model | Whisper (CPU) | mlx-whisper (GPU) |
| --- | --- | --- |
| tiny | 1.24 s | 0.81 s |
| base | 8.55 s | 0.45 s |
| turbo | 9.50 s | 1.26 s |

That is one short sample on one machine, measured for the pull request and not again for this post. The small
model barely changes; the larger ones are where the GPU pays off.

Peter Staar and Michele Dolfi of the Docling team reviewed it and approved it. Michele Dolfi also simplified the
model settings and the command line's handling before the merge, and is a co-author of the final commit. Since
then Docling's maintainers and contributors have kept building on this part:
[MLX presets for the ASR pipelines](https://github.com/docling-project/docling/pull/4771) (Peter Staar),
[temperature and anti-hallucination options passed to mlx-whisper](https://github.com/docling-project/docling/pull/5067)
(Krushil Dhankecha), [not starting MLX while presets are imported](https://github.com/docling-project/docling/pull/5090)
(Christoph Auer) and [mlx-audio support](https://github.com/docling-project/docling/pull/5181) (Peter Staar).
What I describe above is the change as it shipped in 2.58.0; today's code is theirs as much as mine.

Manualyst itself does not use the speech pipeline. It reads documents, through Docling's standard PDF pipeline.
Update: from 0.1.4 Manualyst also transcribes recordings, with mlx-whisper run directly, not through Docling.

## What Manualyst adds on Docling's PDF side

Everything in this section is Manualyst's own code, built on what Docling returns.
[Building on Docling](/blog/building-on-docling) tells that story in full; here is the map, then the two parts it
only mentions.

- **[The page printed on the page](/blog/building-on-docling#the-page-number-printed-on-the-page).** Page ids come from the PDF's page labels or the numbers printed on the
  pages, so "p. 251" is the page a reader finds in the paper copy. A journal's electronic pages ("e878") count
  only as a run of three or more with one offset; pages with no label are `pdf-N`, and sections of Word, HTML,
  Markdown and text files `sec-N`.
- **[Figures, cut out and described](/blog/building-on-docling#every-picture-cut-out-and-kept).** Every picture Docling finds is cropped from the PDF at twice its
  resolution, stored once by the hash of its bytes, and, if you use Claude Code, described by Claude in a run with no tools. Descriptions
  are cached by image, prompt version and model, and searched with their page.
- **[Translation folded into search](/blog/building-on-docling#pages-in-another-language).** If you use Claude Code, pages of a document that is not in English are translated after import
  and indexed next to the original, so an English question finds them; quotes stay in the original.
- **[Tables read cell by cell](/blog/building-on-docling#tables-cell-by-cell).** Docling's Markdown tables let [Check sources](/blog/check-sources) find a
  number printed without its unit, which sits in the column header.
- **[Titles decided before extraction](/blog/building-on-docling#titles-and-languages).** A metadata title that is a producer string, a placeholder or the file
  name gives way to the first page's heading, then the file name.

### One serializer for every page: 364 s to 1.0 s

Manualyst keeps one Markdown text per page, because answers cite pages. Docling's `export_to_markdown(page_no=n)`
does exactly that for one page, but each call builds a new serializer, and each serializer walks the whole
document several times: the caption and footnote indexes, the set of excluded items, the body. Called once per
page, the work grows with pages times items. On a 643-page owner's manual, building the per-page records took
364 seconds, four times as long as the conversion itself (83 to 87 s).

Manualyst's `page_markdown()` reuses one serializer for every page. Its indexes are built once, the excluded
set comes from a page index, and the walk over the body visits only the items that can print something on that
page, with their parents. The same step now takes 1.0 second, and its output is byte for byte what
`export_to_markdown(page_no=n)` returns, on all 643 pages. A unit test compares the two on a synthetic document
and guards the shortcut, which leans on one of docling-core's internal methods (checked against Docling 2.151.1
with docling-core 2.108).

### Checking an upgrade page by page

A newer Docling is not automatically a better extraction of your documents. When 2.151.1 came out, the same
manual was extracted again and compared page by page with the stored 2.148.0 extraction: 116 of its 643 pages
differed. Most of the changes were gains (warnings it had missed, contents pages read more like tables, 7 more
figures), and one was a regression: a heading lost, and a warning moved to the page before. The app is checked
against 2.151.1; the stored extraction of that manual is still the 2.148.0 one, not rebuilt.

## Not offered upstream

Nothing in the second half of this post has been offered to Docling. Whether any of it belongs there, or already
exists in a newer release, has not been checked against Docling's tracker yet, so I am not calling any of it
missing from Docling. If something does go upstream, it will be written up here with its pull request.

Thanks to Docling's maintainers and contributors, and to Peter Staar and Michele Dolfi for reviewing the MLX
Whisper change.
