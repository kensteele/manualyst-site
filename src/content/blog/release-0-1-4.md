---
title: "0.1.4: recordings cited to the moment, Docling by default, Check sources for answers"
metaTitle: "0.1.4: cited recordings and Docling by default"
description: "The 0.1.4 release turns recordings and YouTube links into transcripts that answers cite by the moment, installs Docling after asking once, and checks the numbers in chat answers against their pages."
pubDate: 2026-12-02
updated: 2026-12-12
tags: ["Releases", "Citations", "Check sources", "Docling"]
draft: false
ogAlt: "0.1.4: recordings cited to the moment, Docling by default, Check sources for answers"
---

Manualyst can now answer from recordings. The 0.1.4 release, out on December 2, 2026, takes an audio or video
file or a YouTube link, transcribes it on your Mac, and cites the moment an answer comes from ("12:47"). The
same release installs Docling by default after asking once, and puts Check sources under chat answers, not
only under the pages the assistant writes.

The numbers that decide whether it fits your Mac: recordings need Apple silicon and macOS 14 or later, and may
run up to one hour for now. Docling is about 870 MB to download and about 2 GB on disk, which is why setup
asks first. Check sources runs no model, so checking an answer starts no Claude run. *Since then (December
12, 2026): from 0.1.5 a recording may run up to 9 hours 45 minutes, a YouTube video up to 4 hours.*

On 0.1.2 or 0.1.3, the app offers this release itself. The rest of this post is what each change does, what
was measured on it, and what it does not do yet.

## Answers now cite the moment in a recording

Import a recording like any document, and it becomes a transcript you can search and ask about. Answers cite
the exact moment, and the page viewer plays the recording from there. A YouTube source also gets an **Open on
YouTube at 12:47** link, which asks before opening your browser. Formats a phone may not play get a playback
copy at import.

Transcription runs on your Mac with Whisper, and for a YouTube link only the audio is downloaded. Nothing is
sent anywhere and no Claude run is spent on it. A transcript is cut into segments of 2 to 4 minutes at a
change of speaker or a pause, and a citation names the moment.

Measured on an Apple silicon Mac: an 11:39 recording with speaker labels took 42 seconds to import, and a
3:43 NASA video, released under CC BY, took 29 seconds from its YouTube link. With speaker labels, which for now
are set up from Manualyst's command line in a source checkout, the transcript says "Speaker 1", "Speaker 2",
and you can give them names. [Recordings you can cite](/blog/recordings-cited-transcripts)
walks through it step by step.

## Docling is installed by default, after one question

Docling, the open-source document converter that began at IBM Research, reads tables, figures and page
structure that plain text extraction misses. Setup now asks once before installing it, with its cost. If you
say no, a note says what you are missing, and you can install it later. One real install took 175 seconds on
a fast connection.

After installing, the Library offers to read documents imported without Docling again, one at a time and
only when you click. That reading can change a document's page numbers, so citations saved earlier may point
at the old numbers, and a translated document's translations are made again (a paid run that asks first).
[Building on Docling](/blog/building-on-docling) explains what Manualyst adds on top of it.

## Check sources now checks chat answers

Until this release, [Check sources](/blog/check-sources) checked only the pages the assistant writes. From
0.1.4 it checks chat answers too. A **Check sources** button under any answer that cites a page lists each value and quote beside a
citation, and whether it is on the cited page, in a figure's description there, elsewhere, or not found. It
reads only your library. It is a heuristic, so it says "not found on the cited page", never "wrong".

The feature started from ten saved real answers, checked first with the rules written for pages. In the
answers about research papers, 35 of 57 values were found on the cited page that way, and 2 of 7 statistics.
With the rules for answers, 57 of 71 values and 21 of 22 statistics were. In the first pass, 14 of the 19
values reported as found elsewhere were on the page of a citation that introduces a list: the next citation
had taken them.

Check sources is also faster on very large pages, and it now stops at a counted limit with a note instead of
taking minutes. Every page shape known to slow it down now runs end to end at 3 MB in about 1.5 seconds or
less, and 60,000 generated pages gave the same reports as the old code, apart from very long chains of
digit groups.

## Code graphs for cloned repositories, if you want them

For projects with local tools, a project's cloned repositories can get a code graph, built by the
open-source [Graphify](https://github.com/Graphify-Labs/graphify). It answers "what calls this" and "what does a
change affect" with file and line references. It runs no model and stays off unless you install it: the
setup screen's **Fix** for graphify, on an Apple silicon Mac.

## Measured on this release: a Quick Card in 5 to 9 minutes

The three buttons in an empty chat (Quick Card, Interactive Guide, Animated Explainer) came in 0.1.3. On the
0.1.4 code, a Quick Card took 5.4 to 8.9 minutes in three projects: a 31-page research paper, and two projects
of two and three documents. Claude Code reported $2.52 to $3.68 per card, API-equivalent, on my default model,
Claude Opus 5.5, with two runs sharing the machine. An Interactive Guide of the two-document project took
20.5 minutes and inlined 16 figures from its documents. Every page passed its page check before the run ended.

## Fixed

- The app quits right away at the setup screen; before, it could keep running after it was told to quit.
- Commands that open the library at the same moment no longer fail with "database is locked".
- A lock file is never read half-written, so two runs can no longer work on the same chat or document at once.
- Setup and Setup and Checks agree on whether a tool is installed.

## Updating

On 0.1.2 or 0.1.3, Manualyst offers 0.1.4 in the app: click **Download and Install**. On 0.1.1, download it
once from the [download page](/download/mac) and replace the app; from then on, updates install from the app.
Your library and chats stay where they are. If you never answered the Docling question, the setup screen asks
it once at the next launch.

## Known limits

Recordings need an Apple silicon Mac with macOS 14 or later, and stop at one hour for now: Whisper holds the
whole recording in memory, which peaked at 7.7 GB for an hour of audio, so longer recordings wait for
transcription in parts. Speaker labels are set up from Manualyst's command line in a source checkout, since
the app's setup screen does not offer them yet, and they need a free Hugging Face account. *Since then
(December 12, 2026): from 0.1.5 a recording may run up to 9 hours 45 minutes (a YouTube video up to 4 hours),
transcribed in 15-minute parts, and the setup screen has Set up speaker labels.*

Check sources for answers ties a value to the citation on its own line, so a value with no citation on its
line is not checked: 17 of the 123 values in those ten answers. Voice input does not work in the app, and
Windows and Linux come later. *Since then (December 12, 2026): voice input came in 0.1.8.*
