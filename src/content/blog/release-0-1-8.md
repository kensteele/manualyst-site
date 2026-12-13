---
title: "0.1.8: dictate your question, replies drawn in place, web pages without their menus"
metaTitle: "0.1.8: dictate your question, replies in place"
description: "The 0.1.8 release adds voice input through the Whisper on your Mac, draws a reply in place as it is written, reads a web page without its site's navigation, and turns Claude Code's telemetry off in the app's runs."
pubDate: 2026-12-04
updated: 2026-12-12
tags: ["Releases", "Apple silicon", "Claude Code"]
draft: false
ogAlt: "0.1.8: dictate your question, replies drawn in place, web pages without their menus"
---

You can now speak a question into Manualyst, and the Whisper it already uses for recordings turns it into text
on your Mac, without the sound leaving the computer. The 0.1.8 release, out on December 4, 2026, also draws a
reply in place as it is written, gives code blocks a head with Copy and Download, reads an imported web page
without the site around it, and turns Claude Code's telemetry off in the runs the app starts.

The numbers that matter: on an Apple silicon Mac, a 5-second clip became text 2.5 seconds after the stop, and
a 30-second clip after 2.8 seconds. In headless Chrome on test data, drawing an 8,379-character reply cost a
median 0.1 milliseconds a frame, against 1.4 before.

On 0.1.2 to 0.1.7, the app offers this release itself: click **Download and Install**. A script checked much
of it in the signed app; what still needs hands is listed at the end.

## Your voice becomes text on your Mac, and nothing is sent until you send it

The microphone button in the question box records what you say. The Whisper that
[recordings](/docs/recordings) use turns the clip into text, which goes into the box where the cursor is.
Press the button again to stop; it stops by itself at 5 minutes.

macOS asks once for the microphone, which the app allows to its own page only, for sound alone. The times
above come from the real route with spoken clips; the first clip on a freshly copied Whisper took 25 seconds.
The button is checked by tests with a stand-in microphone.

## A reply is drawn in place, and a frame's cost stays flat

Before, a frame's cost grew with the reply, to 2.5 milliseconds by the end of that 8,379-character one. Now
finished blocks keep their place and only the tail is drawn.

A code block now has its language, **Download** and **Copy** in its head, and line numbers that are never
copied. Ten languages are colored by the open-source Shiki tokenizer, from files that ship in the app.
Coloring runs in a worker with a deadline, past which the block stays plain, because one regex call can hold
a page: a CSS line of 56 characters took about 7 seconds. Both changes were measured in headless Chrome 150
on test data.

## An imported web page is the page, not the site around it

[Web pages](/docs/docling) are read with Docling. As measured with Docling 2.151.1, its HTML reader drops
only what comes before the first heading, so navigation, sidebars and footers after it were read as pages.

Imports now hand Docling the page's main content. On eight saved public pages, words from outside the
page's own content were 1.4% to 62.4% of the text; now they are under 3% on seven and 20.8% on a news
article, where what is left is the byline and image captions. Tables, code, callouts and text that opens
with a safety word such as "warning" are never cut, and the page as fetched is kept.

## The app's runs stop sending Claude Code's telemetry, with one exception

Measured on Claude Code 2.1.336, the start of a run alone sent a request to a telemetry host. Every run the
app starts now sets Claude Code's switches for no telemetry and no error reports, and the same measurement
then shows no such request.

The exception is my decision: your own chat with an advisor keeps telemetry on. By Claude Code's
documentation, a run with telemetry off fetches no feature flags, and the advisor needs one. Error reports
stay off there too.

Claude Code 2.1.335 and later lets an organization turn off MCP servers that run on your computer, which is
how the assistant reads your documents. A chat on such an account used to answer anyway, without the
documents and without saying so; now it stops before the answer begins and says why. No such account has
been tried.

## The manualyst command installs from the app, on your click

The [0.1.7](/blog/release-0-1-7) notes named commands to run in Terminal, and an install of the app alone had
no `manualyst` command to run them with. **Setup and Checks** now has an optional row, "The manualyst command
in Terminal", with **Install the manualyst command**. One click links the app's own copy from `~/.local/bin`.
A `manualyst` there that is not Manualyst's is never replaced.

The [0.1.6 post](/blog/release-0-1-6) reported that a key typed for another app could start an install. The
setup window no longer takes the focus at launch, and a key starts a fix only when the focus reached the
button at least 3 seconds after the window came forward and after the last typed key.

## Measured on the release build

The app from the re-downloaded arm64 disk image ran from a scratch folder, driven by script, with no key or
mouse input. The setup window did not take the front for the 14 seconds watched, and no fix started; a 0.1.7
copy took the front after 2.5 seconds.

The dictation route, not the microphone button, turned 16.7 seconds of speech into text in 2.4 to 2.6
seconds. A web page imported by link kept 1,658 of its 1,847 words. A real chat was not stopped at its start:
its reply grew in place in 49 steps over 2.4 seconds, and its code block had its head, Download, Copy, line
numbers and coloring. A "p. 2-16" button opened page 2-16.

## Fixed

- A page whose own label has a dash, such as "2-16", is one page for [Check sources](/docs/check-sources)
  and the page buttons under an answer. Before, `[p. 2-16]` was read as the pages 2 to 16.
- A reply with an image or link written inside another one's text or address is drawn as text. Before, such
  text could end an attribute early and add an event handler to the image.
- A heading line that starts with spaces is drawn as a heading. Before, it froze the page.

## Updating

On 0.1.1, download 0.1.8 once from the [download page](/download/mac) and replace the app.
[What's new](/whats-new) has every release in short.

## Known limits

- Voice input and transcribing a recording need an Apple silicon Mac with macOS 14 or later.
- A page the assistant writes still opens page 2 for "p. 2-16", and its code is not colored. A code block
  with a line of 300 characters or more stays plain. *Since then (December 12, 2026): the page fix came in
  0.1.9.*
- Document graphs and code graphs need graphify, which the setup screen offers on an Apple silicon Mac.
- An `env` block in your own Claude Code settings outranks the app's telemetry switches.
- Windows and Linux come later.

Still to check by hand, as of December 4, 2026: the update from the Applications folder, the microphone
prompt and a dictated sentence, **Install the manualyst command**, a chat with an advisor, a network capture
during an answer, a launch from Finder or the Dock, the 3-second rule with a real key, Check sources and read
aloud on a chapter-page label, code coloring in Safari, and the stop where an organization blocks local MCP
servers.
