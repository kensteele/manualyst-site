---
title: "0.1.15: chat with a code repository"
description: "The 0.1.15 release answers questions about a GitHub repository or a folder of code, imports whole folders, makes a link for your phone, and reads a website's lists and prices into its graph."
pubDate: 2026-12-15
updated: 2026-12-16
tags: ["Releases", "Citations", "Graphs"]
draft: false
ogAlt: "0.1.15: chat with a code repository"
---

The 0.1.15 release, out on December 15, 2026, lets a project hold code. Paste a public GitHub repository's
link and ask about it: an answer cites the file and its lines, as an answer about a manual cites the page.

It also imports a whole folder of documents at once, makes a link to Manualyst for your phone, and reads the
products, plans and prices of a crawled website into its document graph.

If you have 0.1.11 or later, the app offers this update itself once you are signed in to your
Manualyst account. If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.15
once from the [download page](/download/mac) and replace the app.

## A repository's link becomes code you can ask about

Paste a repository's address among the links of the New project dialog or the Library. An address of one
branch or folder works too, and then only that folder is fetched. For code that is already on your Mac, press
**Choose code folder**: the folder is copied into the app's own, without its `.git`, `node_modules`, key files
or anything its ignore rules leave out.

Reading code uses local tools, a set of read-only tools that are off until you allow them. Manualyst asks
before it turns them on. After that, tick **Local tools** for a message and the answer cites the file and the
lines it rests on.

With [graphify](/docs/document-graphs) installed, the app also builds a code graph, a map of what calls what,
with no model and no cost. Trying it on a small public repository, the clone and its graph took 9 seconds
for 13 files. Without graphify, answers still read the code.

A project that starts with code is a **Code repository** project. You can add documents to it, such as a
design paper beside the code that implements it.

Only public GitHub repositories and folders on your Mac work today. Private repositories and other hosts are
not supported.

## A folder is imported at once, after a list of what is in it

**Choose folder**, or drop a folder on the Library, and every document in it goes into one project, at any
depth. A zip of documents works the same way.

You see the list first: what will be imported, and what is skipped and why. Hidden files, code and data files,
links to other places and empty files are skipped. Over 500 files or 2 GB, it asks first.

## The app makes a link for your phone

The phone button in the top bar makes a link to Manualyst on your Mac, protected by a key. It is off until you
press it. The link closes after 12 hours, when you turn it off, or when you quit the app.

The link runs through Cloudflare: it needs Cloudflare's free program `cloudflared`, and what your phone and your
Mac send each other passes through Cloudflare. Whoever has the link can use Manualyst as you, so do not pass it on.
[Phone access](/docs/phone) has the details.

## A website's lists and prices reach its graph

[Chat with a website](/blog/release-0-1-14) came with 0.1.14. A site's catalog or price page is mostly tiles
and tables, and the document graph, made for papers and manuals, found little in them.

A website project now has a [graph made for sites](/docs/document-graphs#graphs-of-websites): products, plans,
prices, questions and notices. The app reads the tiles and price tables itself, at no cost, and the chat can
list them, sort them by a value and compare a few side by side.

Crawls read better too. Repeated pages are left out, collapsed answers such as a FAQ's are opened before the
page is read, and crawling a site again says what was added, removed or changed.

## Everything is one click from the top bar

What the project menu held (Settings, Library, New project, Artifacts, the Map and your account) is now a row
of buttons in the top bar.

The last one is **Send feedback**. It opens a filled-in form on GitHub, which you read and submit with your own
GitHub account. The app sends nothing.

## Known limits

- The graph of a website project made before 0.1.15 stays as it was until the project changes. Its lists are
  then read for free; having Claude read the pages again is a paid build.
- The phone link's page, key and timer have been tested on the Mac, but the link has not been opened on a real
  phone yet. Cloudflare limits how often a free link can be made: when it refuses, wait a few minutes.
  *Since then (December 16, 2026): the link has been opened on a real phone, and from 0.1.16 it is shown
  only once its address answers; 0.1.15 showed it at once.*
- The new website graph has been tested on invented pages and on a copy of one real site, not yet with a paid
  build of a real site.
- **Import Documents...** in the app's menu does not list zip files: drop the zip on the Library, or use its
  **Choose files**. *Since then (December 16, 2026): from 0.1.16 the menu lists zip files too.*
- Windows and Linux come later.

[What's new](/whats-new) has every release in short.
