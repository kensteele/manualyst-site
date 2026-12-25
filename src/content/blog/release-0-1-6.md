---
title: "0.1.6: the graph skill, measured, and its citing rules in every chat"
metaTitle: "0.1.6: the graph skill, measured"
description: "The 0.1.6 release gives Manualyst's graph skill its full text, measured on public documents and code, puts its citing rules in every chat, and fixes what the setup screen says about Docling and Whisper."
pubDate: 2026-12-03
updated: 2026-12-25
tags: ["Releases", "Citations", "Claude Code"]
draft: false
ogAlt: "0.1.6: the graph skill, measured, and its citing rules in every chat"
---

Manualyst's own graph skill, the one your chats load, now has its full text: how to walk a document or code
graph for each kind of question, and how to cite only pages it has read. The 0.1.6 release, out on December 3,
2026, also puts the skill's citing rules into the assistant's own instructions, so every chat gets them, with
or without the skill, and it fixes what the setup screen says when Docling or Whisper is already on your Mac.

The numbers that matter: in real runs on public documents and code, 10 tasks each graded without a model, 28
of 30 runs passed in the app with the skill, against 10 of 20 without it. With the citing rules in the
instructions, runs without the skill passed 20 of 20 in the app.

On 0.1.2 to 0.1.5, the app offers this release itself.

## The graph skill walks a graph by the shape of the question

The skill gives the assistant a walk for each kind of question: how two things connect, what affects or depends
on something, what it is and consists of, and, in code, what calls it. It reads around what the graph points at
and fills the graph's gaps with search.

It cites only pages and lines it has read with the reading tools. A search hit, a quote in a graph result, or an
entry in a contents page, index or glossary shows where to look; it is not a page read. Each citation goes right
after its fact. The skill loads in the app, from the plugin the app ships, and outside
it, in Claude Code set up as **Use in other apps** shows.

## Measured run by run, with no model grading

The runs used Claude Code 2.1.335 and Opus 5.5 at high effort on a scratch library of public sources only: the
research paper arXiv 1706.03762 with its graph, the FAA's Airplane Flying Handbook with a graph of its front
matter and chapters 1 and 2 and again without one, and the Flask code at a pinned commit with its code graph.

A run passed only if, among other checks, its answer passed the app's own source check, every page it cited was read before the text
citing it, at least 80% of the expected pages or call sites were named, and the expected graph tool was called.
With the skill, 28 of 30 runs passed in the app and 25 of 30 outside it; without it, 10 of 20 and 7 of 20.

The skill was the first call on all 20 test questions that called for it, in the app and outside it, and in the
app on none of the 20 that did not. Outside, Claude Code defers MCP tools, so that second number is weaker
there. The one task that still failed with the skill, on a project without a graph, cited a glossary page it
had not read; the skill is not called on that task.

## Every chat now gets the rules for citing what it read

The rules the runs proved are now in the assistant's own instructions, so a run that does not load the skill
follows them too. A search hit, its snippet, or a contents, index or glossary entry is not a page read: the
assistant reads the page or leaves it out. Each fact is cited to its own page, right after it. Other apps
reading a project through **Use in other apps** get the same rules, shorter, and a project without a graph gets
these rules and nothing else.

Measured without the skill, 10 tasks and 2 runs each, 20 of 20 passed in the app (10 of 20 before) and 19 of
20 outside it (7 of 20 before). The task on a project without a graph, which the first round of runs failed 8
times in 8, now passes 4 of 4. The one failure left, outside the app, cites a page it found by search and did not read. Both
steps' evals cost $36.14 in all.

## The setup screen says what is already on your Mac

When the Whisper model is already downloaded on your Mac, in the Hugging Face cache, the setup screen says so
and reuses it after checking it against its pin. **Install Whisper** then gives the true download: about 299 MB
at most, where the button used to say about 1.9 GB, or nothing when setup's own packages are already there. The
[recordings guide](/docs/recordings) has the setup steps.

When Docling is already on your Mac, installed with pipx for example, the update line beside it no longer reads
as if Docling were missing. It is marked optional and says that Manualyst does not look for new Docling
versions; `pipx upgrade docling` in Terminal gets a newer one. *Since then (December 25, 2026): if yours works,
do not update it for now; a Docling installed or updated since December 8 can put a table's numbers in the wrong
rows ([what to do](/whats-new#steps-own-docling)).* The [Docling page](/docs/docling) has the rest.

## Measured on the release build

The published arm64 build, started from its downloaded disk image with a scratch library, answered its health
check with Claude Code 2.1.336. A 17-second spoken clip became a searchable transcript in 20 seconds, 2.2 of
them in Whisper. Stopped with SIGTERM, the app had no process left 0.12 seconds later. Both disk images are signed
and notarized. The checks also found that when the setup window opened and took focus while someone was typing
in another app, a stray key could start an install. A fix is under way so the window does not take focus on its
own and installs need a click. *Since then (December 12, 2026): fixed in 0.1.8.*

## Fixed

- The desktop app's project menu no longer offers **Install as an app**, which is for browsers. Chrome,
  Safari, an iPhone and a browser opened with **Open in Browser** still offer it ([phone access](/docs/phone)).
- Setup starts a fix only from your own click: the setup screen left alone starts nothing.

These fixes and the setup screen's new wording are checked by the test suite; they have not yet been tried by
hand in the signed app.

## Updating

On 0.1.2 to 0.1.5, Manualyst offers 0.1.6 in the app: click **Download and Install**. On 0.1.1, download it
once from the [download page](/download/mac) and replace the app; from then on, updates install from the app.
[What's new](/whats-new) has every release in short.

## Known limits

- A citation to a chapter-page label such as "2-16" is read by Check sources as the pages 2 to 16, and its
  page button opens page 2. *Since then (December 12, 2026): fixed in 0.1.8 for Check sources and the page buttons under an answer, and in 0.1.9 for pages the assistant writes.*
- Transcribing a recording needs an Apple silicon Mac with macOS 14 or later. Speaker labels need a free
  Hugging Face account and one sign-in in Terminal.
- Document graphs and code graphs need graphify, which the setup screen offers on an Apple silicon Mac.
- Voice input does not work in the app, and Windows and Linux come later. *Since then (December 12, 2026): voice input came in 0.1.8.*

Not yet checked live in the app, as of December 3, 2026: the update from 0.1.5 in the app, the setup screen's
Whisper and Docling lines and its no-click rule by hand, the project menu without Install as an app, and the
evals again after the next Claude Code upgrade.
