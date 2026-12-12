---
title: "0.1.13: Share link without Publish, comments in the graph"
description: "The 0.1.13 release lets Share link work with the project's Publish setting off, adds a YouTube video's comments to the document graph, and fills in speaker names more often."
pubDate: 2026-12-12
tags: ["Releases", "Sharing", "Graphs", "Recordings"]
draft: false
ogAlt: "0.1.13: Share link without Publish, comments in the graph"
---

The 0.1.13 release, out on December 12, 2026, is a small one with three fixes, all to parts that
0.1.11 added.

If you have 0.1.11 or 0.1.12, the app offers this update itself once you are signed in to your
Manualyst account. If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.13
once from the [download page](/download/mac) and replace the app.

## Share link works with Publish turned off

[Share link](/docs/share-link) makes a private link to a page the assistant made, viewed on
manualyst.com. It exists so that a page can be shared without claude.ai.

Until now it refused whenever the project's **Offer Publish to claude.ai** setting was off, and that
setting is off by default. So in most projects Share link said no, and the way out was to turn on a
setting for a different feature. Share link no longer looks at that setting.

Every other check stays. A page is shared only if it is HTML, holds none of the identifiers in your
project's profile, and cites no document you marked not for publishing. **Publish** itself still
follows its setting.

## A video's comments reach the document graph

From 0.1.11, a YouTube video's comments can be read into your library as a document of their own.
In a project with a [document graph](/docs/document-graphs), that document was searchable and
citable, but it was never added to the graph.

Now it is. When the comments are read, in the Library, at import or while creating a project, the
graph step runs for them alone:

- A short set of comments is read by itself, with your Claude subscription, as the graph step is
  for any small document.
- A long one is offered first, with its estimated cost, and waits for your go.
- Comments are never described, translated or labeled with speakers.

The command line does the same: `import --comments` and `manual comments` add the comments to the
graph, print the command for a long set, and skip it with `--no-graph`.

## Speaker names are filled in more often

When a recording's speakers are labeled, Manualyst can work out who "Speaker 1" and "Speaker 2"
are from what is said. Each name it proposes rests on quotes, and the app checks every quote
against the recording. A name is filled in by itself only when the recording says it plainly and
the quotes hold every word of it.

The quotes Claude picked often held only part of a name: a line with the first name, though the
recording said the whole name elsewhere. Such a name was not filled in. It waited as a suggestion
in **Name speakers**, and nothing pointed there. Naming now asks for a quote with the speaker's
whole name, so a name the recording says plainly is filled in. The rule itself is as strict as
before.

For the names that are still suggestions, the project's page now says how many there are, with a
button that opens **Name speakers** for that recording. The note goes once the names are used,
typed or dismissed, and a guest never sees it.

## Known limits

- These fixes were checked by the test suite, with stand-ins for Claude, graphify and YouTube. They
  have not been tried by hand on a real video or recording yet.
- Windows and Linux come later.

[What's new](/whats-new) has every release in short.
