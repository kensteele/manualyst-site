---
title: "0.1.7: document graphs you can find, and a graph build you can watch and stop"
metaTitle: "0.1.7: document graphs you can find and stop"
description: "The 0.1.7 release shows document graphs before graphify is installed, recommends graphify on the setup screen, and puts a graph build's progress and a graph-only Stop in the chat bar."
pubDate: 2026-12-04
updated: 2026-12-12
tags: ["Releases", "Apple silicon"]
draft: false
ogAlt: "0.1.7: document graphs you can find, and a graph build you can watch and stop"
---

Document graphs, new in [0.1.5](/blog/release-0-1-5), are now something you can find. Until the 0.1.7 release,
out on December 3, 2026, every document-graph control stayed hidden until graphify was installed, and nothing
said so. Now the setup screen recommends it, a project's settings say what a graph gives you, and a graph build
shows its progress in the chat bar with a Stop that stops only the graph.

The numbers that matter: graphify is about 27 MB, and the page checks for it again at most every 10 seconds when
you come back to the window. On the release build, the app answered its health check 17 seconds after launch,
and a 17-second spoken clip became a searchable transcript in 19 seconds.

On 0.1.2 to 0.1.6, the app offers this release itself. Read on if you have not set up graphify yet, or if you
want to know what a graph build is doing while it runs.

## The setup screen recommends graphify, and says it builds both graphs

The setup screen's graphify row now reads **Document and code graphs (optional)** and says the install covers
both. On an Apple silicon Mac without graphify it is marked **Recommended**, with a **Don't recommend** button.
After that click the row reads "Not installed (your choice)", and **Recommend again** undoes it.

Nothing installs without your click. From the source, the same two choices are
`manualyst setup graphify dismiss` and `manualyst setup graphify recommend` in Terminal.

## A project explains its graph before it has one

Without graphify, a project's settings show a **Document graph** section. It says what a graph is: how the
project's documents connect, each part, step and fact with the page it was read on, built by Claude reading
each page once. It has one button, **Set up document graphs**.

In the app, that button opens the setup screen. In a browser it gives the command to run. On an Intel Mac,
where setup cannot install graphify, it shows the steps to install it with pipx.

The project menu's **Map of the documents** is now there before a graph exists, and says how to get one: switch
the graph on, then use **Build graph** in the settings or the Library. Building still asks first, with the
pages, the cost and the time. When you come back to the window, the page checks again, so graphify installed
while it was open shows Build graph without a reload.

## A graph build shows its progress, and its Stop ends only the graph

While a graph builds, the chat's top bar shows a progress bar with the pages read of the total, through three
phases: waiting, reading, and putting it together. It ends in **Graph ready** with a link to the map, "Graph
ready, 1 failed" when a document failed, or stopped or failed.

Click the bar for the details: pages read and left, the cost so far against the estimate (with Advanced on),
and **Stop the graph build**. Stop ends only the graph step; describing figures and translating go on. The
project settings' Build graph row shows the same progress.

On a phone, a running build shows just the icon and a short bar. A screen reader hears only the changes of
phase, never each page count. The page asks the server again every few seconds only while a build is running.

## The assistant says a graph is still being built

While a project's graph is waiting, building or behind its documents, your chats in that project tell the
assistant the pages read of the total. Asked about the graph, it can say the graph is still being built,
instead of saying it has no graph tools.

That is one short note on your message. The system prompt is unchanged, and every other chat is
exactly as before.

## Measured on the release build

The arm64 disk image was downloaded again from the draft release, and the app inside it was started from a
scratch folder with a scratch library and a scratch copy of the tools setup installs. It answered its health check 17 seconds after launch, with Claude Code 2.1.336.
A 17-second spoken clip became a searchable transcript in 19 seconds, 2.2 of them in Whisper.

No setup fix started on that launch, with Docling, graphify and the recording tools already in place.
Stopped with SIGTERM, the app had no process left 0.96 seconds
later, and the library passed an integrity check. Both disk images are signed and notarized, and Gatekeeper
accepts them.

## Fixed

The app's health check no longer holds every other request while it asks Claude Code for its version. The
version is asked in the background and kept for a minute, or until Claude Code changes, and the kept answer is
served meanwhile. With a stand-in Claude Code that takes 3 seconds to give its version, another request is now
answered while the first health answer waits; before, it waited the 3 seconds. Only the first answer after a
start waits.

These changes are checked by the test suite: the setup screen's buttons also by the desktop tests, and the
page's states in a headless browser on test data, at phone and desktop widths in light and dark. They have not
yet been tried by hand in the signed app.

## Updating

On 0.1.2 to 0.1.6, Manualyst offers 0.1.7 in the app: click **Download and Install**. On 0.1.1, download it
once from the [download page](/download/mac) and replace the app; from then on, updates install from the app.
[What's new](/whats-new) has every release in short.

## Known limits

- A citation to a chapter-page label such as "2-16" is read by Check sources as the pages 2 to 16, and its
  page button opens page 2. *Since then (December 12, 2026): fixed in 0.1.8 for Check sources and the page buttons under an answer, and in 0.1.9 for pages the assistant writes.*
- Transcribing a recording needs an Apple silicon Mac with macOS 14 or later. Speaker labels need a free
  Hugging Face account and one sign-in in Terminal.
- Document graphs and code graphs need graphify, which the setup screen offers on an Apple silicon Mac; on an
  Intel Mac it is installed by hand.
- Voice input does not work in the app, and Windows and Linux come later. *Since then (December 12, 2026): voice input came in 0.1.8.*

Not yet checked live in the app, as of December 3, 2026: the update from 0.1.6 in the app, **Set up document
graphs** opening the setup screen, the Recommended row and its buttons, the chat bar's progress and Stop
during a real Build graph, the still-building answer, the screen reader's phase changes, and the app's start
with the new health check.
