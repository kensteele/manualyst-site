---
title: "0.1.12: the Map opens again for labeled recordings"
description: "The 0.1.12 release reads the document graph of a project that has a recording with speaker labels, says that the app needs macOS 13, and is ready for Claude Code 2.1.346."
pubDate: 2026-12-12
updated: 2026-12-26
tags: ["Releases", "Graphs", "Claude Code"]
draft: false
ogAlt: "0.1.12: the Map opens again for labeled recordings"
---

*Since this post (December 26, 2026): Claude is not required any more. From 0.1.18 on a
[model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) can answer too.*

The 0.1.12 release, out on December 12, 2026, is a small one with three fixes. The first is the reason it came
a day after 0.1.11: in a project with a labeled recording, the Map of the documents did not open.

If you have 0.1.11, the app offers this update itself once you are signed in to your Manualyst account. If you
have 0.1.10 or earlier, the app cannot find this update: download 0.1.12 once from the
[download page](/download/mac) and replace the app.

## One recording with speaker labels made the whole graph unreadable

A document graph ties together the things your documents name, each with its page and a quote. For a recording
with speaker labels it also holds who talks about what: "Speaker 1 discusses the oil filter".

The app wrote those relations correctly. The part that reads the graph did not expect them in a project's
graph, and it refuses a whole file when one thing in it is not as expected. So **Map of the documents** said
"This project's document graph could not be read: assemble it again". Building the graph again did not help,
because it wrote the same file.

The assistant was told the same thing. It could not use that project's graph and searched the pages instead,
so its answers still came with their pages.

Both read the graph now. Nothing was lost: a graph you already have opens as it is, with no rebuild and no use
of your Claude subscription.

Our tests had missed it because the recording in them was written by hand, in a form the app never writes. They
now build the graph the way the app does, for five kinds of project, and open the map on the result. A graph
built while graphify, the tool behind it, did not answer a version check was refused in the same way, and is
read now too.
[Document graphs](/docs/document-graphs) explains the map.

## The app needs macOS 13, and now says so

Earlier versions named an older macOS as their minimum. The parts they are built on need macOS 13, so the app now names
macOS 13 as its minimum, and an older macOS should refuse it instead of starting something that cannot run.
It has not been tried on a Mac that old.

## Ready for Claude Code 2.1.346

Your chats run through Claude Code with only Manualyst's own skill. Recent versions of Claude Code
added two built-in plugins that the app did not know. Neither loads in the app's runs today, but Claude Code can turn one on by
itself, and the app stops a run that loads something it does not know. Both are now turned off in the app's
runs. The free check we run against each new Claude Code passes 13 of 13 on this version.

## Known limits

- The fix was checked on graphs built in tests. It has not been tried by hand on a real recording yet.
- Windows and Linux come later.

These changes are checked by the test suite. [What's new](/whats-new) has every release in short.
