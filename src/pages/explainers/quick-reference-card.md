---
layout: ../../layouts/Guide.astro
title: "Make a quick reference card or cheat sheet from any manual"
metaTitle: "Quick reference guide and cheat sheet maker"
description: "To make a quick reference guide from a manual, import its PDF into Manualyst on a Mac and press Create a Quick Card: one screen, each point with its page."
section: "Explainers"
published: "2026-12-14"
updated: "2026-12-26"
---

To make a quick reference guide from a manual, import the manual's PDF into Manualyst, a free Mac app,
and press **Create a Quick Card** in an empty chat. The assistant builds one screen with the five to
seven points that matter most, each opening to its detail and the page of the manual it came from.

## What is a quick reference card?

A quick reference card is one screen, or one sheet, that holds what you look up most in a long document.
People also call it a cheat sheet or a quick reference guide. The manual stays the authority; the card is
the short way back into it.

In Manualyst the card is an [interactive page](/docs/interactive-pages) the assistant writes from the
documents in a project. It has a headline, five to seven tiles that open to their detail and page, and
one diagram or chart of the core idea. Every value and quote carries its page reference.

## How do I make a quick reference card from a manual?

Import the manual, open an empty chat and press one button.

1. **Install Manualyst** (version %APP_VERSION%) on a Mac ([Installing Manualyst on a
   Mac](/docs/install-mac)). These cards are written through Claude Code with your own Claude plan or an Anthropic API key ([what each setup takes](/docs/claude-plan)); a model in LM Studio or Ollama cannot make them. Claude is needed for this extra only: such a model does answer questions about the manual.
2. **Make a project for the item.** Choose **New project** in the top bar and add the manual: a
   PDF, or a link to one. [Asking an owner's manual](/docs/manuals) covers the item kinds.
3. **Press Create a Quick Card** in an empty chat. It is sent at once, with no note first.
4. **Open the card.** It appears under the answer in a sandboxed viewer. Tap a tile for its detail, and
   a "Source: p. N" reference to open the manual at that page.
5. **Press Check sources** under the card to see whether each value and quote is on the page it cites.

Measured on 2 December 2026, a Quick Card took 5.4 to 8.9 minutes and $2.52 to $3.68 on three projects,
one of them a 616-page manual. The amounts are API-equivalent and one run each; on a Claude plan they are
usage, not a bill.

## What is the difference between the Quick Card and the Interactive Guide?

The Quick Card is one screen to take in at a glance; the Interactive Guide is a page to learn the whole
manual from, step by step. Both come from buttons in an empty chat, and both cite their pages.

| What you get | Quick Card | Interactive Guide |
| --- | --- | --- |
| Button | **Create a Quick Card** | **Create an Interactive Guide** |
| What you get | A headline and five to seven tiles that open to their detail and page, around one diagram or chart | A map of the parts and about six to ten sections, each built around a tappable diagram, step-through, table, calculator or chart |
| Extras | Stays one screen | A table of contents with progress, and a quick-reference card at the end |
| How it is sent | At once | After a note with the time and cost, when you press **Send anyway** |
| Measured | 5.4 to 8.9 minutes, $2.52 to $3.68 | 20.5 minutes, $9.65, for a 616-page project with 12 sections |

For a manual, the guide covers what the item is, how it works, how to use and look after it, and what to
do when something goes wrong.

## How do I write step-by-step instructions from a manual?

Ask for them in your own words, and let the manual supply the steps. Besides the buttons, you can type a
request such as "a checklist for winterizing" or "a calculator for this table", or press **Artifact**
under an answer for a page about that answer.

This is the reverse of the usual advice on how to write step by step instructions from a blank page: the
steps already exist in the manual, and each one on your page should lead back to where it is printed. In
an item project the assistant quotes messages, button names and menu paths as the manual prints them. It
does not invent repair steps, wiring, part numbers or specifications it has not read in the manual.

So as a step by step guide generator, Manualyst is tied to a source. It works from the documents you
import, and where they are silent the assistant says so.

## Can I use it as a cheat sheet maker or an SOP maker?

As a cheat sheet maker, yes, for any document you can import. As an SOP maker, only for a procedure that
is already written down. The three buttons work in every kind of project: a manual, research papers,
patents, recordings, legal papers, a crawled website or other documents.

Manualyst does not write a procedure your organization has not documented. It turns a document into a
card or a guide whose every value points at a page. If your standard operating procedure exists as a PDF
or a Word file, import it and the card is a short form of that file.

## What does the card cite, and how do I check it?

Every value and quote on the card has a page reference, and the reference is the page number printed in
the manual, so it matches the paper copy. A tap opens the page viewer at that page.

[Check sources](/docs/check-sources) then goes through the card value by value and quote by quote, and
reads its tables cell by cell. It says whether each one is on the cited page, in a figure's description
there, elsewhere in the project's documents, or not found. It is plain code: no model reads anything and
nothing is sent anywhere.

On three guides the assistant wrote, measured on 27 November 2026, 142 of 144, 103 of 117 and 116 of 122
values were found on their cited pages. "Not found on the cited page" is not "wrong": open the page and
look.

## How do I save, print or share the card?

The card is a file in your library on your Mac, and the viewer has a control for each way out.

- **Download** saves the file, and **Copy** copies it.
- **Print** prints a page made with the app's kit with every section open. A dark device prints it light.
- **Share link** shows the card to someone else through a private link, encrypted on your Mac, for 1 day,
  7 days (the default) or 30 days. You can revoke it. Whoever has the link opens the card in a browser,
  without installing anything.

Sharing needs a free Manualyst account that has been approved. A card that holds an identifier from the
project's profile, such as a serial number, is refused. [How Share link works](/docs/share-link) has the
rest, including the 3 MB limit for a page.

## Is there an example I can look at?

Yes, for a guide. The [showcase](/showcase) has a clip of an interactive guide the assistant wrote from a
laptop's manual, to check its Thunderbolt port: an evidence card, the rear and side ports, an animation of
plugging a device in, and a step ticked off. A second clip shows Check sources on a page the assistant
wrote. The showcase does not hold a Quick Card of a manual yet.

## Questions

### What is the difference between a quick reference guide and a cheat sheet?

In everyday use there is none: both mean a short page that holds what you look up most. In Manualyst the
one-screen version is the Quick Card, with five to seven tiles around one diagram or chart. The longer
version is the Interactive Guide, with about six to ten sections, a table of contents and a
quick-reference card at the end. Both cite the page of the document behind every value and quote.

### How long does a quick reference card take to make?

Minutes, not seconds. Measured on 2 December 2026 with the default model, a Quick Card took 5.4 to 8.9
minutes on a 31-page paper, a 3-document project of 547 pages and a 616-page manual, at $2.52 to $3.68.
Those amounts are API-equivalent, as Claude Code reports them, and one run each. On a Claude plan the
run counts as usage, not a bill.

### Can I print the card and keep it with the item?

Yes. **Print** in the viewer prints a page made with the app's kit with every section open, so the detail
behind each tile is on paper too. A dark device prints the page light. A page that was not made with the
kit opens in a tab, and you print it from there. **Download** saves the file if you would sooner keep a
copy.

### Can I trust a card without reading the manual?

No. A card is written by a model, so read the cited page before you rely on a value such as a torque or a
fluid capacity, and run Check sources. The card is built to make that quick: every value has its page,
and a tap opens it. If the manual says to have the item serviced, the assistant says so. It is not a
technician.
