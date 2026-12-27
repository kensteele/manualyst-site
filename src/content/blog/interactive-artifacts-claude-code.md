---
title: "Interactive artifacts with Claude Code: what we learned"
description: "Manualyst has a locked-down headless Claude Code run write interactive pages from your documents, check them in a fenced browser and patch them. Eight lessons, with the measurements behind them."
pubDate: 2026-11-30
tags: ["Claude Code", "Artifacts"]
updated: 2026-12-26
draft: false
ogAlt: "Interactive artifacts with Claude Code: what we learned"
---

*Since this post (December 26, 2026): from 0.1.18 on a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) can answer
questions too, so Claude is not required for a chat. The interactive pages of this post are still written through Claude Code.*

Ask Manualyst for "an interactive guide" and the assistant writes one: tabs, step-throughs, calculators, a
drawing you can tap, every value with its page reference. The page opens under the answer in a sandboxed viewer.
Behind it is a headless `claude -p` run with almost every power taken away. These are the lessons from making
that work, each with what we measured. (An empty chat also has three buttons that ask for such a page of a
whole project, Quick Card, Interactive Guide and Animated Explainer; [Interactive pages](/docs/interactive-pages)
has what each takes, measured.)

A note on words: in Manualyst an artifact is a local HTML file in your library, shown in its own viewer. It is
not a claude.ai artifact, although it can be published to claude.ai as one (lesson 8).

## 1. A run with no built-in tools can still build things

Every Manualyst chat run starts Claude Code with its built-in tools off (`--tools ""`): no shell, no file edits.
Only when you tick web lookup does the run get two built-in tools back, `WebSearch` and `WebFetch`. (Since
0.1.5 your own chats also get the `Skill` tool, for the skills that ship in the app and none of yours,
unless Claude Code's settings hold an API key, a key helper or another `env` entry, or `MANUALYST_SKILLS=off`
is set; a guest's run never does.) What it gets are a few tools over the Model Context Protocol: read-only tools for the
project's documents, and for artifacts four more: read the artifact guide, write a file, patch a file, and
check a page. Writes land only in the chat's own folder.

That was enough for real work. A page about Article I of the US Constitution came out in 9 sections, 54 KB
written in 4 parts, in 224 seconds. An "animated explainer" of a 31-page research paper took 443 seconds and
17 turns, and produced a 379 KB page with the paper's own Figure 1 inlined.

## 2. Never let the model start over

A model that "fixed" a 97 KB page by writing it again from scratch doubled its run, to 17 minutes. Two rules came out of it:

- A long page is written **in parts** (`append`), and an existing file is rewritten only with an explicit
  `replace: true`.
- Fixes go through **`patch_output`**, an exact find and replace that must match once (or say how many times and
  where). It replaces with split and join, never `String.replace`, whose `$&` and `$1` would quietly rewrite a
  page's own script.

On the explainer above, the model ran its page check twice and fixed what it found with 6 patches, with no
rewrite.

## 3. Let the model look at its own page

`check_output` opens the page the way the viewer does: headless Chrome, 360 px wide, the viewer's sandbox, no
storage. It returns script errors with their lines, failed loads, sideways scrolling and controls that changed
nothing when clicked. Each check took 5 to 17 seconds.

A passing check is not a readable page, though. Pages passed and still had labels running out of their boxes on
a phone. So the check gained readability measures: labels cut off, chart marks outside their axes, text under
10 px as drawn. These are warnings, never failures, and the check asks the model to fix them only where a phone
would really show them badly. Over 22 existing pages, it found 2 pages with cut-off labels (all 3 real in a
screenshot) and 12 with text under 10 px.

## 4. Fence the check browser in the browser itself

The page check runs model-written code in a real browser on your Mac, next to the app's own server. We first
held its network with the DevTools protocol, intercepting requests. Then a test showed `WebSocketStream`, a
`<link rel="preconnect">`, frames and workers reaching a port on 127.0.0.1 anyway. A blocked-URL list
(`Network.setBlockedURLs`) does not hold WebSockets at all.

The fix moved the fence into Chrome's own settings: the check server is the browser's proxy, every other
destination is refused, `<-loopback>` keeps loopback addresses from bypassing the proxy, and WebRTC may not use
UDP. Only the page's own files and https to a short list of public CDNs get through. Three tests run real Chrome,
two of them counting raw connections on loopback listeners, and one has no in-page protection at all, so it fails
if a flag ever regresses.

## 5. Sandbox the viewer twice, and never with allow-same-origin

The viewer's frame is sandboxed to scripts, forms, dialogs, popups and downloads (`sandbox="allow-scripts
allow-forms allow-modals allow-popups allow-downloads"`), and the server sends the same sandbox in the page's
Content Security Policy. Never `allow-same-origin`: that would give a model-written page the app's origin and the owner's
session. Checked in Chrome: the framed page's origin is `null`, reading its cookie or `localStorage` throws, and
its requests to the app's API fail.

## 6. Make the page whole when it is written

Artifacts can use a small shared kit (tabs, accordions, step-throughs, a print layout; under 18 KB) and the
documents' own figures. Both are put into the file when it is written, not when it is served: the kit inline
between two comments, figures as data URIs. So every way of opening, copying, downloading or printing the page
shows the same thing, offline too. Patches see the page as the model wrote it, so a find never has to match
base64 or kit code. (The kit is a preview: tested, and checked in a browser.)

## 7. Headless Claude Code has surprises

A few things we only learned by measuring, now handled in Manualyst:

- **The system prompt is recorded once per conversation.** A resumed chat keeps its first one, so anything a
  later turn must know (that the web is on now, or artifacts) goes into the message itself.
- **An MCP server named `workspace` is dropped without an error.** It is simply missing from the session. Ours
  is called `repos`.
- **`total_cost_usd` is the session's running total**, and a forked session starts from the source's total.
  Manualyst works out each reply's own cost from the saved totals; over four live replies, the costs it showed
  added up to exactly what was spent.
- **A settings `env` block overrides the proxy in the process environment**, so the web guard's proxy goes into
  the run's own settings too.
- **Your auto-memory and hooks ride along.** A run loaded the developer's Claude Code memory, and listed it when
  asked. Every Manualyst run now turns auto-memory off and disables hooks.

## 8. Publishing to claude.ai does not need the model to read the page

Manualyst can publish an artifact to claude.ai as a private artifact, through Claude Code's Artifact tool in a
locked run: the Artifact tool and a read of that one file, no write, and an audit of every tool call. It refuses a
page that holds an identifier from your profile (a serial number, say) or cites a document you marked "not
for publishing". Our own field guide to Claude Code artifacts (November 2026) listed two things as unverified: the switch that
enables the Artifact tool in a headless run, and whether publishing puts the file's contents into the model's
context.

Measured from the command line: when the model read the page first, the cost grew with the page. Asked not to read
it, pages of 200 KB and 391 KB published with zero reads, at the same small cost each, and the 391 KB page landed
byte for byte. The Artifact tool reads the file itself. (Publishing is off by default and per project; the button in
the app was so far only checked with a stand-in for Claude.) Since 0.1.11 a page can also be passed on without
claude.ai: [Share link](/docs/share-link) makes a private link to it, encrypted on your Mac before it is
uploaded, that expires after 1, 7 or 30 days.

## What we would tell anyone building on `claude -p`

Take the tools away first and add back only what the job needs, each with its own limits. Measure everything you
assume, and keep the measurement as a test. And let the model check its own work with real tools, but word what
the tools report as carefully as the answer itself: our page check warns, and [Check sources](/blog/check-sources)
says "not found on the cited page", never "wrong".
