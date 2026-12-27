---
layout: ../../layouts/Doc.astro
title: "Quick Card, Interactive Guide and Animated Explainer"
description: "The three buttons of an empty chat turn a manual, a paper, a patent or a whole project into an interactive page: what each makes, how long it takes and what it costs, measured, and how the page is sandboxed, checked, shared and printed."
---

An empty chat in Manualyst has three buttons. **Create a Quick Card** makes a one-screen quick reference
card, **Create an Interactive Guide** a step-by-step guide built from the manual (or the papers, patents or
other documents of the project), and **Create an Animated Explainer** a story in scenes. Each asks the
assistant for an interactive page of the whole project, built from its documents with their own figures,
every value and quote with its page reference.
The page opens under the answer in a sandboxed viewer. These pages are an extra that Claude makes, through Claude Code; with a model in LM
Studio or Ollama you ask questions and get answers, without them. They came in 0.1.3, and work in every kind of
project, worded for its kind: a manual, research papers, patents, recordings, legal papers, a crawled
website (from 0.1.14) or other documents.

## What each makes

| Button | What you get | How it is sent |
| --- | --- | --- |
| **Create a Quick Card** | A quick reference card: one screen to take in at a glance, a headline, the five to seven points that matter most as tiles that open to their detail and page, around one diagram or chart of the core idea | At once |
| **Create an Interactive Guide** | A page to learn the whole from by exploring: a map of the parts, about six to ten sections each built around a tappable diagram, step-through, table, calculator or chart, a table of contents with progress and a quick-reference card at the end | After a note with the time and cost |
| **Create an Animated Explainer** | A story in scenes: a title scene, about six to eight scenes in which the mechanism moves on screen with captions that cite their pages, any part tappable for its detail, and a recap | After a note with the time and cost |

What the guide and the explainer cover depends on the kind: for a paper, the question, the method, each
key result with its evidence and the limits; for a patent, the problem, how the invention works with its
drawings and numbered parts, what the independent claims cover and the key dates; for a manual, what it
is, how it works, how to use and look after it, and what to do when something goes wrong. A project of
more than 12 documents is shown as a collection, by theme, never document by document.

You can also ask in your own words ("a checklist for winterizing", "a calculator for this table"), or
press **Artifact** under an answer for a page about that answer.

## The look, from 0.1.14

From 0.1.14 the pages have a new default look, taken
from the [Purcell swimmer explainer](/showcase/purcell-swimmer) on the showcase: warm paper on a faint
grid, serif headings, a sans body, mono labels and page references, sections divided by rules rather than
boxes, pill buttons, and a dark theme of its own. The project's color stays the accent, held light or dark
enough that links and page references keep a 4.5:1 contrast in both themes where the browser supports the
color function it uses. A dark device prints the page light. The buttons were reworded with it: one
visual idea with a look of its own rather than a generic data dashboard; for the guide and the explainer,
a centerpiece the reader drives (a simulation, a step-through or an explorer) and motion where it explains
something, with a pause control; the explainer's scenes can be replayed and stepped through; and the Quick
Card stays one screen around one diagram. A page made before keeps its look. This look has been checked in
headless Chrome, not yet in the app.

## How long it takes, and what it costs

Measured runs, API-equivalent amounts as Claude Code reports them (on a Claude plan this is usage, not a
bill):

| Page, on what | Model | Time and cost |
| --- | --- | --- |
| Quick Card: a 31-page paper; a 3-document, 547-page project; a 616-page manual (2 December 2026) | The default model, Opus 5.5 | 5.4 to 8.9 min, $2.52 to $3.68 |
| Quick Card: a 59-page published patent application | Fable 5.2, high effort | 8.6 min, $5.19 |
| Interactive Guide: the 616-page project, 12 sections (2 December 2026) | The default model, Opus 5.5 | 20.5 min, $9.65 |
| Animated Explainer: a 15-page paper (Purcell's swimmer), 12 December 2026 | Opus 5.5, high effort | 997 s, $5.61 |
| Animated Explainer: a granted patent (US 9,256,420), 12 December 2026 | Opus 5.5, high effort | 1,000 s, $6.33 |
| Animated Explainer: the showcase's four arXiv papers | Opus 5.5, high effort | 29 to 38 min, $7.45 to $12.62 |
| Animated Explainer: the showcase's two granted patents | Fable 5.2, high effort | 39 and 40 min, $14.70 and $17.74 |

The showcase rows are the build alone; each [showcase page](/showcase) lists every run behind it, fix
turns included. Before it sends a guide or an explainer, the app says what such runs have taken (10 to 41
minutes, $2.20 to $17.74) and waits for **Send anyway**. A run that is building a page may take up to 45
minutes. See [Your Claude plan, an API key or a local model](/docs/claude-plan) for what runs on what.

## Safe to open

- **In a sandbox.** The page runs in a frame with an origin of its own: its scripts cannot read the app,
  your cookies, your other documents or the page around it. **Open in a tab** keeps the same sandbox.
- **Checked in a browser.** Before it finishes, the assistant opens its page in headless Chrome at phone
  width, with the network held to the page's own folder and a few public script and font hosts, and fixes
  the script errors, failed loads, sideways scrolling and
  dead controls the check reports, with exact edits that never rewrite the page. The check also warns
  about labels cut off and text too small to read.
- **The run is locked down.** It has no shell and no file access of its own; it writes only into the
  chat's own folder. See [What a run may do](/docs/claude-plan#what-a-run-may-do).

## Check sources, Share link and Print

- **Check sources** under the page, and in the viewer, lists each value with a unit and each quotation
  next to a page reference, and whether it is on that page, elsewhere or not found.
  [How it reads them](/docs/check-sources).
- **Share link** shows the page to someone else through a private link, encrypted on your Mac, for 1, 7
  or 30 days, revocable. It needs an approved Manualyst account, and refuses a page that holds a serial
  number or similar from your profile. [How Share link works](/docs/share-link).
- **Print** prints a page made with the app's kit with every section open; any other page opens in a tab
  to print from there. **Download** saves the file, and **Copy** copies it.

In a page, a "Source: p. N" reference opens the page viewer at that page, and "Ask about this" puts a
question in the box without sending it.

## Limits

- A page is written by a model: read the cited page before you rely on a value, and run Check sources.
- The guide and the explainer are long, paid runs; the numbers above are one run each, not a promise.
- A page is a file in your library on your Mac. It leaves your Mac only when you share or publish it.

## Questions

### How do I make a quick reference card from a manual?

Import the manual into a project, then press **Create a Quick Card** in an empty chat: the assistant makes
one screen with a headline and the five to seven points that matter most, each opening to its detail and
page, around one diagram or chart. It is sent at once, with no note first. Measured on
2 December 2026, a Quick Card took 5.4 to 8.9 minutes and $2.52 to $3.68 (API-equivalent).

### Can it turn a manual or a paper into an interactive step-by-step guide?

Yes. **Create an Interactive Guide** makes a page of about six to ten sections, each built around a
tappable diagram, step-through, table, calculator or chart, with a table of contents and a
quick-reference card at the end. Before it sends, the app says what such runs have taken and waits for
**Send anyway**.

### Can it make an animated explainer of a research paper or a patent?

Yes. **Create an Animated Explainer** makes a story in scenes in which the mechanism moves on screen,
with captions that cite their pages. The six on the [showcase](/showcase), four papers and two patents,
were each made in one chat, with their time, cost and Check sources report.
