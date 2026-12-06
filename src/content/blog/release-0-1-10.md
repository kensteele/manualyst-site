---
title: "0.1.10: a Legal kind for court papers and contracts, and a chat that holds its place"
description: "The 0.1.10 release adds a Legal kind that keeps what a paper alleges apart from what a court ordered, a chat that stays put while a reply streams, and a fix that keeps the app's skills on beside Claude Code's plugins."
pubDate: 2026-12-06
tags: ["Releases", "Citations", "Claude Code"]
draft: false
ogAlt: "0.1.10: a Legal kind for court papers and contracts, and a chat that holds its place"
---

A project in Manualyst can now be of the kind **Legal**, for court papers, orders, contracts, statutes,
court rules, forms and opinions. It keeps what a paper alleges apart from what a court ordered, and cites
the page and then the document's own locator. The 0.1.10 release also makes the chat hold its place while a
reply streams, and keeps the app's skills on when Claude Code turns on a plugin of its own.

The numbers that matter: in headless Chrome, a reader's place moved 0 pixels when a reply ended. In a live
run from the source, a question about a document alone made no legal call in 4 turns, where the first
run drew ten in 14. The signed Apple silicon app answered its health check 18.1 seconds
after launch, with the app's skills on.

The release is out on December 6, 2026. On 0.1.2 to 0.1.9, the app offers it itself: click **Download and
Install**.

## A Legal project never presents an allegation as a fact

Choose **Legal** when you create a project, or in a project's settings. The kind needs nothing else
installed.

A declaration states one side's claims, and an order states what a court decided. In a Legal project the
assistant attributes each statement to its document ("the declaration states", "the order requires"), and
says which date is which: signed, filed, served, a hearing or a deadline.

A citation is the page, as in every project, and then the document's own locator where it has one: the page
and lines of pleading paper, such as "(3:12-14)", a paragraph, a section, a rule or the item of a form. The
assistant says what the documents state. It does not predict a ruling or tell you what to file.

## For developers, the law is quoted from a server on your own computer

This part is off by default and needs something Manualyst does not ship: a legal-sources MCP server that
runs on your own computer, with its legal texts.

With one set up, a project's settings show **Use legal sources**, on by default for a Legal project and off
for every other. In your own chats there, a rule of law is quoted only from what the server returned, never
from memory. It carries the date of the copy it was read from and is never called "current law".

A chat never talks to the server directly. It talks to the app's own relay, which offers a fixed list of the
server's reading and searching tools and none that use the network, write files or run SQL. Every argument
is checked, and local folder names are taken out of results. In a live run from the source, against a local
server of California law, a call to a tool the relay leaves out and a call with a refused argument were both
refused.

In the first live run, a question about one document alone drew ten legal calls in 14 turns. The rules the
model reads now say to call legal tools only for a question about the law itself. In the second run, the
same question made none in 4 turns. Without the setting, or with the switch off, every command the app runs and
every prompt is byte for byte what it was, which tests pin.

## The chat stays at its bottom until you scroll up

The [0.1.8 release](/blog/release-0-1-8) drew a reply in place as it was written. Now the chat also stays at
its bottom whatever a streaming reply adds. Scroll up, by any amount, and it leaves you there; scroll back
down and it follows again. **Jump to latest** shows only while you are away from the bottom.

When a reply ends, a reader who scrolled up keeps their place by the block at the top of the view. Measured
in headless Chrome 150 on test data, that block moved 0 pixels, with two tables above it that gained their
Copy bars.

Each tool row has a state badge: **Writing input**, **Running**, **Done** or **Error**, and **No result**
for a saved row whose reply was stopped in the middle of it. A running row's label shimmers, and is plain
text with **Reduce motion** on or with forced colors.

## Measured on the release build

The signed build took 6 minutes 46 seconds, and Apple accepted all 4 notarization submissions.

The Apple silicon app ran from its disk image, driven by script, and answered its health check 18.1 seconds
after launch, with Claude Code 2.1.337 and the app's skills on. The Intel build, under Rosetta on the same
Mac, answered after 54.6 seconds.

Three generated pictures then went through the import route. A PNG, the
first import after launch, took 48.0 seconds, 46.7 of them in Docling. A HEIC and a JPEG stored on its side
took 7.3 and 7.2 seconds. No chat ran in the signed app, so the Legal kind, the streaming chat and the
skills fix were not exercised there.

## Fixed

- Your own chats keep the app's skills when Claude Code turns on a plugin of its own. Claude Code 2.1.337
  carries about twenty built-in plugins and can switch some on by itself, without an update. In
  [0.1.9](/blog/release-0-1-9) a chat could be stopped before its answer began when one appeared, and the
  app's skills then stayed off. Your chats now switch off every plugin built into Claude Code 2.1.337, and
  skills switched off for one of those come back by themselves after the first answer.
- In a page the assistant writes (an artifact), a range written short after "pp." with spaces at its dash,
  such as "pp. 2-16 - 18", is one button again and opens the range's first page in the one document that has
  both pages. In 0.1.9 the button was cut to "pp. 2-16".
- A short range no document holds now opens the label that was written, 2-16, where 0.1.9 opened page 2.

## Updating

On 0.1.1, download 0.1.10 once from the [download page](/download/mac) and replace the app. The
[release on GitHub](https://github.com/kensteele/manualyst-releases/releases/tag/v0.1.10) has both Mac
builds and their checksums, and [What's new](/whats-new) lists every change.

## Known limits

- The Legal kind and legal sources report what documents and the law state. They are not legal advice, and
  anything to be filed should be checked against the official sources first.
- Legal texts are local copies with a date, not the law as of today. A few very long lists from a
  legal-sources server can be read only in parts.
- Two of Claude Code's built-in plugins are switched on only by an organization's policy and ignore the
  app's settings. If one loads, the chat is stopped as before and the app's skills stay off until Claude
  Code updates.
- A chat still loads whole, with no paging of earlier history.
- Windows and Linux come later.

None of this has been tried by hand in the signed app yet. Legal sources were run from the source, against a
local server of California law, and the streaming chat in headless Chrome on test data. The fixes for
artifact page buttons and for skills are checked by tests.
