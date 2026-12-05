---
title: "0.1.8: dictate your question, replies drawn in place, web pages without their menus"
description: "The 0.1.8 release adds voice input through the Whisper on your Mac, draws a reply in place as it is written, reads a web page without its site's navigation, and turns Claude Code's telemetry off in the app's runs."
pubDate: 2026-12-04
tags: ["Releases", "Apple silicon", "Claude Code"]
draft: true
ogAlt: "0.1.8: dictate your question, replies drawn in place, web pages without their menus"
---

You can now speak a question into Manualyst, and the Whisper it already uses for recordings turns it into text
on your Mac, without the sound leaving the computer. The 0.1.8 release also draws a reply in place while it is
written, gives code blocks a head with Copy and Download, reads an imported web page without the site around
it, and turns Claude Code's telemetry off in the runs the app starts.

The numbers that matter: on an Apple silicon Mac, a 5-second clip became text 2.5 seconds after the stop, and
a 30-second clip after 2.8 seconds. In headless Chrome on test data, drawing an 8,379-character reply cost a
median 0.1 milliseconds a frame, against 1.4 before. On eight saved public pages, the share of words from
outside the page's own content fell from as much as 62.4% to under 3% on seven of them.

On 0.1.2 to 0.1.7, the app offers this release itself. Nothing below has been tried by hand in the signed
app, so each section says how it was checked.

## Your voice becomes text on your Mac, and nothing is sent until you send it

The microphone button in the question box records what you say. The Whisper that
[recordings](/docs/recordings) use turns the clip into text, which goes into the box where the cursor is.
Press the button again to stop; it stops by itself at 5 minutes. No browser speech service is involved.

macOS asks once for the microphone. The app allows it to its own page only, and for sound alone. Without
Whisper, the button says what is missing and offers **Setup and Checks**.

The times above come from the real route with spoken clips; the first clip on a freshly copied Whisper took
25 seconds. The button is checked by tests with a stand-in microphone.

## A reply is drawn in place, and a frame's cost no longer grows with its length

Before, a frame's cost grew with the reply, to 2.5 milliseconds by the end of an 8,379-character one. Now
finished blocks keep their place and only the tail is drawn: the same reply's 599 frames took 58
milliseconds in all, against 871. Text you selected in an earlier paragraph stays selected, and a tool call
shows what it is looking for while that is still being written.

A code block now has its language, **Download** and **Copy** in its head, and line numbers that are never
copied. Ten languages are colored by the open-source Shiki tokenizer, from files that ship in the app.
Coloring runs in a worker with a deadline, because one regex call can hold a page: a CSS line of 56
characters took about 7 seconds. Past the deadline, the block stays plain. Both changes were run in headless
Chrome 150 on test data; how they look in the app is a check still to do.

## An imported web page is the page, not the site around it

Web pages are read with Docling, the open-source document converter that began at IBM Research. As measured
with Docling 2.151.1, its HTML reader drops only what comes before the first heading. The navigation,
sidebars, related links and footers after it were read as pages of the document.

Imports now hand Docling the page's main content. On eight saved public pages, words from outside the
page's own content were 1.4% to 62.4% of the text. Now they are under 3% on seven pages and 20.8% on a news
article, where what is left is the byline and image captions.

The rules are conservative: tables, code, callouts and text that opens with a safety word such as "warning"
are never cut, and the page as fetched is kept ([Docling's setup](/docs/docling)).

## The app's runs stop sending Claude Code's telemetry, with one exception

Manualyst answers by running Claude Code. Measured on Claude Code 2.1.336, the start of a run alone sent a
request to a telemetry host. Every run the app starts now sets Claude Code's switches for no telemetry and no
error reports, and the same measurement then shows no such request.

The exception is my decision: your own chat with an advisor keeps telemetry on. By Claude Code's
documentation, a run with telemetry off fetches no feature flags, and the advisor needs one. Error reports
stay off there too.

Claude Code 2.1.335 and later lets an organization turn off MCP servers that run on your computer, which is
how the assistant reads your documents. A chat on such an account used to answer anyway, without the
documents and without saying so. Now it stops before the answer begins and says why. No real account of that
kind has been tried.

## The manualyst command installs from the app, on your click

The [0.1.7](/blog/release-0-1-7) notes named commands to run in Terminal, and an install of the app alone had
no `manualyst` command to run them with. **Setup and Checks** now has an optional row, "The manualyst command
in Terminal", with **Install the manualyst command**. One click links the app's own copy from `~/.local/bin`.
A `manualyst` there that is not Manualyst's is never replaced.

The [0.1.6 post](/blog/release-0-1-6) reported that a key typed for another app could start an install as
the setup window came forward. That window no longer takes the focus at launch, and a key starts a fix only
when the focus reached the button at least 3 seconds after the window came forward and after the last typed
key.

## Fixed

- A page whose own label has a dash, such as "2-16", is one page wherever a citation is checked or opened:
  [Check sources](/docs/check-sources) and the page buttons under an answer. Before, `[p. 2-16]` was read as
  the pages 2 to 16.
- A reply with an image or link written inside another one's text or address is drawn as text. Before, such
  text could end an attribute early and add an event handler to the image.
- A heading line that starts with spaces is drawn as a heading. Before, it froze the page.

## Updating

On 0.1.2 to 0.1.7, Manualyst offers 0.1.8 in the app: click **Download and Install**. On 0.1.1, download it
once from the [download page](/download/mac) and replace the app; from then on, updates install from the app.
The [release on GitHub](https://github.com/kensteele/manualyst-releases/releases/tag/v0.1.8) has both Mac
builds and their checksums, and [What's new](/whats-new) lists every change.

## Known limits

- Voice input and transcribing a recording need an Apple silicon Mac with macOS 14 or later.
- A page the assistant writes still opens page 2 for "p. 2-16", and its code is not colored. A code block
  with a line of 300 characters or more stays plain.
- Document graphs and code graphs need graphify, which the setup screen offers on an Apple silicon Mac.
- An `env` block in your own Claude Code settings outranks the app's telemetry switches.
- Windows and Linux come later.

Not yet checked live in the app, as of December 4, 2026: dictation with macOS's microphone prompt, the live
reply and code blocks on a real reply, a web page imported from the import dialog, the command's install, the
setup window at launch, and a chat with an advisor.
