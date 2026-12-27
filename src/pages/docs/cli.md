---
layout: ../../layouts/Doc.astro
title: "Command line"
description: "The manualyst command, its JSON output and exit codes."
---

The `manualyst` command comes with the source, and the Mac app can install it too. The source is
not public yet; a public source release is planned.

## Installing it from the Mac app

In the app, **Setup and Checks** has an optional row, "The manualyst command in Terminal", with
**Install the manualyst command**. One click makes `manualyst` work in Terminal, running the app's
own copy, linked from `~/.local/bin`. Open a new Terminal window after it. If Terminal says "command not
found", that folder is not on your PATH: write `~/.local/bin/manualyst` in place of `manualyst`.

- Nothing installs it without that click, and a `manualyst` there that is not Manualyst's is never
  replaced.
- An update keeps it working. After you move the app, the next launch points the command at the
  new place.
- The row is not offered while the app still runs from its disk image or its download.

This install is checked by the app's tests; it has not been tried by hand in the signed app yet.

## The commands

Everything the web UI can change, the command line can too. Each `npm run <x> --` command is also
`manualyst <x>` from any folder once the command is linked. A project is called an assistant here.

```bash
# The commands and exit codes
manualyst help
manualyst project list --json
manualyst ask --assistant kitchen "How do I descale it?"

# A saved chat the web UI shows
manualyst ask --chat new --assistant kitchen "..."

# A model in LM Studio or Ollama (0.1.18)
manualyst provider list
manualyst ask --provider ollama --model <id> "..."
manualyst provider unload

# A key of your own (new, not yet tried by us on a live account)
manualyst provider key anthropic

# Who can answer here (0.1.19); it chooses nothing
manualyst setup answer

# Claude Code: never start it, or use it again (0.1.19)
manualyst provider claude never
manualyst provider claude use

# The index, without Claude
manualyst search --assistant kitchen "error E4"
manualyst search --read 30-32
manualyst chats list | search <words> | export <chat> out.html

# Every chat with its ID
manualyst chats list --all

# Check sources for an answer
manualyst chats check <chat> --message 3

# What replies cost, per project, chat or reply
manualyst costs
```

### What an ask starts on

From 0.1.19 `manualyst ask` follows the project's own choice, then
[your default](/docs/claude-plan#who-answers-by-default). It says which of the two it used. To ask another model for one question, use
`--provider` and `--model`; `--provider claude-code` asks Claude Code.

If neither is set and Claude Code may be used, it starts on the same model as the app, Opus 5.5 at high effort, and not on
the one in your Claude Code settings. (`ANTHROPIC_MODEL` still counts.) To leave the model to Claude Code, set
`MANUALYST_DEFAULT_MODEL` and `MANUALYST_DEFAULT_EFFORT` to nothing.

`--advisor off` asks without an advisor. Without `--advisor`, the project's choice or your default decides, and if neither
says, your Claude Code settings do.

## Documents and projects

```bash
manualyst import fridge.pdf --new-assistant "Kitchen" --kind appliance
manualyst manual list | show <id> | rebuild <id> | remove <id>

# Let Docling read a document's file again
manualyst manual rebuild <id> --reextract

# A newer version at the link it came from?
manualyst manual check <id>

# A recording, transcribed, with speaker labels
manualyst import talk.m4a --speakers --assistant kitchen

# A YouTube video's audio
manualyst import --url "https://www.youtube.com/watch?v=<video id>"

# Images, each as one page with the id pdf-1
manualyst import photo.jpg screenshot.png

# Name a recording's speakers
manualyst manual speakers <id> "Speaker 1=Ada" "2=Ben"
manualyst assistant list | show <id> | set <id> web=off color=#2f7d6b
manualyst profile show | edit | import <file> | export [file]

# The maintenance log (item projects, in preview)
manualyst service log <project>

# NHTSA for a vehicle, CPSC for other items
manualyst service recalls <project> --check
```

A plain `rebuild` uses the reading of Docling's that Manualyst has stored, when there is one. With `--reextract`
Docling reads the document's file again. Page text and page numbers can change, so citations you saved may no longer
fit. A translation or a document graph of the pages that changed is not made again until you start it.

An image's figure is a converted copy when the file is a HEIC photo, lies on its side or is over
4 MB or 8,000 pixels on a side ([Photos and screenshots](/docs/docling#photos-and-screenshots)).
`MANUALYST_FFMPEG` and `MANUALYST_FFPROBE` name the converter, as for recordings, and
`MANUALYST_SIPS` names the sips program used when ffmpeg cannot convert a picture (`/usr/bin/sips`
on a Mac by default, never one from PATH). `manualyst doctor` has an Images line that says which
converter is used, or what is refused without one.

`manualyst doctor` checks what Manualyst needs on your Mac. From 0.1.18 one way to answer is enough for it, and Claude is not required: a
model in LM Studio or Ollama, Claude Code, or a service with your own key. From 0.1.16 its report names no project and no
document: it says how many have a problem, and writes your home folder as `~`, so you can paste it into an
issue. `manualyst doctor --names` says which project or document each note is about. In 0.1.15 and
earlier the report itself has those names, so read it before you share it.

## Quotes on their pages

```bash
# The last answer, or another with --message
manualyst chats check <chat> --marks
```

From 0.1.17 `--marks` prints one line of counts, then each quote it found in its passage of the page, with the
quoted words in brackets, then the report. Only quotes are marked, not values. With `--json` the marks are the
report's last key, `marks`. [Check sources](/docs/check-sources) says what is looked up.

## A reply's table

```bash
# The last answer's first table, with its sources
manualyst chats table <chat>

# Another answer, its second table, as Markdown
manualyst chats table <chat> --message 3 --table 2 --format md
```

From 0.1.17 `chats table` prints a table of a reply with a last column, Sources, that names the document and
page a row cites: the rows that **Save as CSV** saves in the app.
[Check sources](/docs/check-sources#save-a-table-with-its-sources) says when Sources is empty or can be wrong. It writes no file; `--format` is `csv` (the
default), `tsv` or `md`. Your profile's identifiers are hidden unless you add `--reveal`. In rare layouts a part
of one can still be printed, so read the output before you pass it on.

## Docling

```bash
# On an Apple silicon Mac with macOS 14 or later
manualyst setup fix docling
```

From 0.1.17 it installs the one Docling version Manualyst was tested with, on an Apple silicon Mac with macOS 14
or later. On macOS 13 it installs the newest Docling, in place of the one Setup installed: if yours works, leave
it. A Docling you installed yourself, with
pipx for example, stays as it is, and Manualyst uses the tested one. Wait until no import is running: Terminal
cannot see the app's imports and only reminds you. On an Intel Mac it is refused (exit 2). A Docling of Setup's
that is newer than the tested one is replaced only with `--yes`. [Docling](/docs/docling) has the rest.

## A video's comments

```bash
# How many there are, without keeping any
manualyst manual comments <id> --dry-run

# Read them into a document of their own
manualyst manual comments <id>

# At most 500 of them, in no project
manualyst manual comments <id> --max 500 --no-project
```

`<id>` is a recording imported from a YouTube link, or a transcript of one. The comments become a
document, "Comments on" the video's title, in the recording's projects. No Claude run is used. A video
with more than 10,000 comments, and comments read before, which are replaced, need `--yes`; at most
100,000 are read. See [Recordings](/docs/recordings).

## Document graphs

```bash
# One document: the pages, the cost and what is left out
manualyst manual graph <id> --project kitchen --dry-run

# Read them and build the graph
manualyst manual graph <id> --project kitchen --yes

# Every document of a project
manualyst manual graph --project kitchen --dry-run
manualyst manual graph --project kitchen --yes

# What a document's graph holds, and its quotes checked again
manualyst manual graph status <id>
manualyst manual graph check <id>
```

A build is one Claude run for each page. Without `--yes`, a project's build, a document over 40 pages or
120,000 characters, and more than 40 pages to read exit 3 with the estimate. **A smaller document starts
at once**, so use `--dry-run` first to see the cost. `--limit N` reads at most N pages of one document.
`--dry-run`, `status` and `check` run no model. Without graphify a build exits 2.
[Document graphs](/docs/document-graphs) says what a graph is for.

## A project in other apps

```bash
manualyst project mcp kitchen
manualyst project mcp kitchen --json
```

It prints a configuration that lets Claude Code, Claude Desktop or another MCP client read the project's
documents, the same as **Use in other apps** in the project's settings. It changes nothing.
`--repo owner/name` adds a code repository that the project's local tools cloned, once it has a code
graph. [Use in other apps](/docs/other-apps) says what that app can see.

## Your Manualyst account and share links

```bash
# Signed in or not, and whether the account may share
manualyst account status

# Emails a 6-digit code and asks for it
manualyst account login
manualyst account logout

# The pages a chat wrote, then what a link would share
manualyst outputs list <chat>
manualyst outputs share <chat> <path> --dry-run

# Make the link: 1d, 7d (the default) or 30d
manualyst outputs share <chat> <path> --expires 1d --once --yes

# The links made, and ending one
manualyst outputs shares
manualyst outputs unshare <id> --yes
```

- The code is typed, or piped in on stdin with `login --email <address>`. To pipe it, first run
  `login --email <address> --send`, which emails the code. It is never an argument,
  since a command line can be read by other programs and stays in the shell's history. The address is
  printed masked unless you add `--reveal`.
- `share` and `unshare` exit 3 without `--yes` and say what would happen. `share` exits 1 when the page
  may not be shared, and says why. `--once` makes a link that opens once.
- `shares` lists the links of every chat, or of one with `shares <chat>`, without their keys;
  `--reveal` prints the whole links. `unshare` takes the link's id, not the link, because the link
  holds the key.

The account and the approval that sharing needs are in
[Share link and the Manualyst account](/docs/share-link). From 0.1.13 sharing does not depend on the
project's Publish setting.

## For scripts and agents

- `--json` prints exactly one JSON value on stdout; progress stays on stderr. An error is
  `{"error": "...", "code": N}`.
- Exit codes: 0 ok, 1 error, 2 unavailable (a missing dependency), 3 needs your confirmation,
  64 usage.
- Removing something, publishing, a large translation and turning on a tunnel exit 3 without
  `--yes`, saying what would happen and the exact command that confirms it. Nothing asks on a
  terminal. `--dry-run` shows what a change would do.
- What is printed of a profile or a chat hides identifiers such as serial numbers as
  `[hidden: Serial number]`; `--reveal` shows them.
