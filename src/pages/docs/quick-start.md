---
layout: ../../layouts/Doc.astro
title: "Quick start from the terminal"
description: "Run Manualyst from source on a Mac: requirements, importing a document, asking, and the web UI."
---

Most people should [download the Mac app](/download/mac) (version %APP_VERSION%) and
[install it](/docs/install-mac). This page is for running Manualyst from its source
folder instead. The source is not public yet; a public source release is planned. The `manualyst` command
alone can also be installed from the app ([Command line](/docs/cli)).

## What you need

- Node.js 24.16 or later (the Mac app bundles its own runtime, so it needs none).
- poppler, for reading PDFs (`brew install poppler`, or the setup utility below).
- One way to answer. Claude is not required: from 0.1.18 a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) that supports tool use is enough. Or use Claude Code (`claude`), signed in with your Claude plan or set up with an Anthropic API key
  ([what each takes](/docs/claude-plan)).
- Docling, for better tables, reading order and the figures in PDFs: the setup utility installs
  it on an Apple silicon Mac, unless you decline.
- For recordings (optional): a Mac with Apple silicon and macOS 14 or later; the setup utility
  installs ffmpeg, yt-dlp and Whisper.
- For photos (optional): a HEIC photo, a picture on its side and one over 4 MB or 8,000 pixels on
  a side are converted with ffmpeg (for HEIC, a release of ffmpeg 9 or later) or with macOS's own sips. PNG,
  JPEG and WebP files within those limits need neither.

There are no npm dependencies, so `npm install` is not needed.

## First steps

```bash
npm run import -- ~/Downloads/dishwasher.pdf --new-assistant "Kitchen" --kind appliance
npm run doctor            # checks Node, the library, the tools, a way to answer, Docling
npm run ask -- --assistant kitchen "What does error E4 mean?"
npm run serve             # the web UI on http://127.0.0.1:8795
```

Add a second manual to the same project, or start a project for a set of documents:

```bash
npm run import -- range.pdf --assistant kitchen
npm run import -- policy.docx notes.md --new-assistant "Work" --kind documents
npm run import -- --url https://example.com/dryer.pdf --assistant kitchen
npm run import -- rating-plate.jpg --assistant kitchen    # a photo or screenshot, as one page
```

A link is downloaded over https (plain http only with `--allow-http`), and an address on your own network is refused, so a link
cannot be used to reach other machines in your home or office.

## The setup utility

It installs what is missing into one folder, `~/Library/Application Support/Manualyst`, and checks
every download against a pinned checksum.

```bash
npm run setup -- status      # what is installed and what is missing
npm run setup -- install     # folders, the manualyst command, poppler, Docling, and Claude Code and its sign-in unless something else can answer
npm run setup -- install --with-recordings   # audio and video too; --with-speakers adds speaker labels
npm run setup -- login       # only if you want Claude to answer: sign in to it (opens the browser)
npm run setup -- uninstall --keep-data
```

`npm link` in the source folder puts the `manualyst` command on your PATH, so every
`npm run <x> --` is also `manualyst <x>` from any folder. See [Command line](/docs/cli).

## Your own item

A manual covers every variant; your profile says which one you have. Edit it with
`npm run profile -- edit`, or Profile in the web UI: model, options, accessories, changes. It is
given to the assistant with every question and lives in your library on your computer.
