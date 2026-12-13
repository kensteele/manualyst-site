---
title: "0.1.5: document graphs, transcripts from caption files, a project in other MCP clients"
metaTitle: "0.1.5: document graphs and caption transcripts"
description: "The 0.1.5 release draws a cited graph of a project's documents, imports caption files as transcripts with no audio, and lets Claude Code or Claude Desktop read a project through Manualyst's own read-only tools."
pubDate: 2026-12-03
updated: 2026-12-12
tags: ["Releases", "Recordings", "Claude Code"]
draft: false
ogAlt: "0.1.5: document graphs, transcripts from caption files, a project in other MCP clients"
---

Manualyst can now build a graph of the things a project's documents name and how they relate, with every
relation tied to a page and a quote from it. The 0.1.5 release, out on December 3, 2026, also imports caption
files and timed transcripts as recordings without any audio, and gives Claude Code, Claude Desktop or another
MCP client a ready configuration to read a project through Manualyst's own read-only tools.

The numbers that decide what runs by itself: with graphify set up and the project's graph switch on, a document
builds its graph on import, a paid run that does not ask first, only at 40 pages and 120,000 characters of
text or less; anything larger is offered. Recordings may now run up to 9 hours 45 minutes, transcribed in 15-minute parts, and a
YouTube video up to 4 hours. Manualyst's own skills add about 800 tokens to each request's prompt.

On 0.1.2, 0.1.3 or 0.1.4, the app offers this release itself.

## A project's documents become a graph the assistant can walk

With graphify set up (the setup screen's **Fix** for graphify, on an Apple silicon Mac), **Build graph** is on
each document in the Library and, for all of a project's documents, in the project's settings. The open-source
[Graphify](https://github.com/Graphify-Labs/graphify) assembles it from Claude's reads of
the pages. In your own chats the assistant can then search the graph, follow its relations and see what depends
on a thing, each answer with its pages.

A project with a graph also gets **Map of the documents** in its project menu: the graph drawn on screen, with
search, filters and a path between two nodes, or a List view of the same nodes. It was checked in headless
Chrome on a synthetic 600-page document with 20,000 nodes and 40,000 relations. Guests never see it.

One live run from the command line on December 2, 2026 read 15 pages of a public research paper on my default
model, Claude Opus 5.5, two pages at a time. Claude Code reported $0.889, or $0.059 a page, API-equivalent. It
kept 149 of 149 nodes and 76 of 78 relations; the 2 dropped ones quoted text that named neither end, and the
graph check found all 76 quotes on their pages.

## Paid runs you start hold to the count you were shown

Before Build graph runs, it asks once, with the pages to read, the cost on your default model and on Sonnet,
about how long, and the pages it leaves out. For a whole project that is one question and one go, with the sum
over its documents.

The go carries the page count you saw. If a document needs more pages by then, nothing starts and you are asked
again with the new count; a document with fewer pages runs what is left. Describe and translate now hold to
their counts the same way. New projects have the graph switch on and existing ones keep it off, and
`MANUALYST_AUTO_ENRICH=0` turns automatic runs off. This part is checked by the test suite with stand-ins
for graphify and Claude, not yet by a click in the app.

## Transcripts come from caption files, with no audio needed

Caption files (.vtt, .srt) and Markdown or text transcripts whose lines carry their own times
(`[00:12:30] Ada: ...`) import as a recording's transcript. They are searchable, cited by the moment, and keep
the speakers' names the file gives.

For a YouTube link, the import dialog's **Use YouTube's captions** takes the video's own captions instead of
transcribing the audio. Neither path needs Whisper, so both work on an Intel Mac.

## Long recordings no longer grow in memory

Recordings over an hour are transcribed and labelled in 15-minute parts. Running the transcription and speaker
models directly on 10 hours of synthetic speech in three voices, on an Apple silicon Mac with 128 GB, Whisper's
peak memory fell from 38.4 GB to 7.6 GB, and the speaker model's from 36.3 GB to 5.0 GB. A recording just
under an hour is still heard in one run, so the highest peak is there: 11.1 GB on that audio. Speaker labels now install from the setup screen:
**Set up speaker labels** says what is needed (a free Hugging Face account, the model's conditions, one
sign-in in Terminal, about 290 MB) before it installs anything.

## Claude Code and Claude Desktop can read a project

Project settings have **Use in other apps**, an advanced option: a ready configuration for Claude Code, Claude
Desktop or another MCP client to read that project's documents through Manualyst's own tools, read only. Your
profile and maintenance log are not offered there. From a source checkout, the same is
`manualyst project mcp <project>`.

It was run for real on December 3, 2026 with Claude Code 2.1.335 and Haiku, on a scratch library of one sample
document, for $0.003 API-equivalent. The client listed six document tools and neither the profile nor the maintenance log tool, and answered an
error-code question from the document's section with a citation. Asked for the profile's serial number, it said
no tool had it.

Your own chats now load Manualyst's own skills and none of your personal Claude Code skills, plugins or memory;
`MANUALYST_SKILLS=off` turns them off.

## Measured on the release build

The published arm64 build, started from its downloaded disk image with a scratch library, had its server up in
3 seconds with Claude Code 2.1.335. A 17-second spoken clip became a searchable transcript in about 4 seconds,
with no Claude run. Both disk images are signed and notarized. The app's window was not looked at in that check.

## Fixed

- Check sources reads compound units whole: "100 lb-ft" (or ft-lb, pound-feet) is a torque, no longer "100
  lb", and "5 amp hours" is 5 Ah, no longer 5 A.
- Check sources says "in the translation" for a value found only in a page's machine translation.
- Check sources no longer shows an older report when a page's translation is saved again with the same length
  within a millisecond.

## Updating

On 0.1.2, 0.1.3 or 0.1.4, Manualyst offers 0.1.5 in the app: click **Download and Install**. On 0.1.1, download
it once from the [download page](/download/mac) and replace the app; from then on, updates install from the app.
[What's new](/whats-new) has every release in short.

## Known limits

- Transcribing a recording needs an Apple silicon Mac with macOS 14 or later. Speaker labels need a free
  Hugging Face account and one sign-in in Terminal.
- Document graphs and code graphs need graphify, which the setup screen offers on an Apple silicon Mac.
- Voice input does not work in the app, and Windows and Linux come later. *Since then (December 12, 2026): voice input came in 0.1.8.*

Not yet checked live in the app, as of December 3, 2026: Build graph from the Library and for a whole project,
Map of the documents on an iPhone or iPad, the configuration in Claude Desktop, Set up speaker labels from
the setup screen, a real recording over an hour with people talking, and a caption import on an Intel Mac.
