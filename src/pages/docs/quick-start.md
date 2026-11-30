---
layout: ../../layouts/Doc.astro
title: "Quick start from the terminal"
description: "Run Manualyst from source on a Mac: requirements, importing a document, asking, and the web UI."
---

The desktop app is on its way. Until it is out, Manualyst runs from its source folder on a Mac. The
source will be published with the first public release; this page is what you will do with it.

## What you need

- Node.js 22.13 or later.
- poppler, for reading PDFs (`brew install poppler`, or the setup utility below).
- Claude Code (`claude`), signed in with your Claude subscription.
- Optional and recommended: Docling, for better tables, reading order and the figures in PDFs.

There are no npm dependencies, so `npm install` is not needed.

## First steps

```bash
npm run import -- ~/Downloads/dishwasher.pdf --new-assistant "Kitchen" --kind appliance
npm run doctor            # checks Node, the library, the tools, the claude CLI, Docling
npm run ask -- --assistant kitchen "What does error E4 mean?"
npm run serve             # the web UI on http://127.0.0.1:8795
```

Add a second manual to the same project, or start a project for a set of documents:

```bash
npm run import -- range.pdf --assistant kitchen
npm run import -- policy.docx notes.md --new-assistant "Work" --kind documents
npm run import -- --url https://example.com/dryer.pdf --assistant kitchen
```

A link is downloaded over https (plain http only with `--allow-http`), and an address on your own network is refused, so a link
cannot be used to reach other machines in your home or office.

## The setup utility

It installs what is missing into one folder, `~/Library/Application Support/Manualyst`, and checks
every download against a pinned checksum.

```bash
npm run setup -- status      # what is installed and what is missing
npm run setup -- install     # folders, the manualyst command, poppler and Claude Code if missing, sign-in
npm run setup -- login       # sign in to Claude (opens the browser)
npm run setup -- uninstall --keep-data
```

`npm link` in the source folder puts the `manualyst` command on your PATH, so every
`npm run <x> --` is also `manualyst <x>` from any folder. See [Command line](/docs/cli).

## Your own item

A manual covers every variant; your profile says which one you have. Edit it with
`npm run profile -- edit`, or Profile in the web UI: model, options, accessories, changes. It is
given to the assistant with every question and lives in your library on your computer.
