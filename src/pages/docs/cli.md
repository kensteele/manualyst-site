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
own copy, linked from `~/.local/bin`; the result says what to run when that folder is not on your
PATH.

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
manualyst help                                   # the commands and exit codes
manualyst project list --json
manualyst ask --assistant kitchen "How do I descale it?"
manualyst ask --chat new --assistant kitchen "..."   # a saved chat the web UI shows
manualyst search --assistant kitchen "error E4"      # the index, without Claude
manualyst search --read 30-32
manualyst chats list | search <words> | export <chat> out.html
manualyst chats check <chat> --message 3         # Check sources for an answer
manualyst costs                                  # what replies cost, per project, chat or reply
```

## Documents and projects

```bash
manualyst import fridge.pdf --new-assistant "Kitchen" --kind appliance
manualyst manual list | show <id> | rebuild <id> | remove <id>
manualyst manual check <id>                      # a newer version at the link it came from?
manualyst import talk.m4a --speakers --assistant kitchen   # a recording, transcribed, with speaker labels
manualyst import --url "https://www.youtube.com/watch?v=<video id>"   # a YouTube video's audio
manualyst import photo.jpg screenshot.png        # images, each as one page with the id pdf-1
manualyst manual speakers <id> "Speaker 1=Ada" "2=Ben"     # name a recording's speakers
manualyst assistant list | show <id> | set <id> web=off color=#2f7d6b
manualyst profile show | edit | import <file> | export [file]
manualyst service log <project>                  # the maintenance log (item projects, in preview)
manualyst service recalls <project> --check      # NHTSA for a vehicle, CPSC for other items
```

An image's figure is a converted copy when the file is a HEIC photo, lies on its side or is over
4 MB or 8,000 pixels on a side ([Photos and screenshots](/docs/docling#photos-and-screenshots)).
`MANUALYST_FFMPEG` and `MANUALYST_FFPROBE` name the converter, as for recordings, and
`MANUALYST_SIPS` names the sips program used when ffmpeg cannot convert a picture (`/usr/bin/sips`
on a Mac by default, never one from PATH). `manualyst doctor` has an Images line that says which
converter is used, or what is refused without one.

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
