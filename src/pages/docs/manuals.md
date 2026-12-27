---
layout: ../../layouts/Doc.astro
title: "Ask your owner's manual a question and get the page"
description: "How to ask questions about an owner's manual and get the page number printed in it: the item kinds (vehicle, appliance, electronics, tool), your model's profile, recalls, drawings and manuals in other languages."
---

To ask about an owner's manual and get the page, import the manual's PDF into a Manualyst project for
that one item (a vehicle, an appliance, electronics or a tool) and ask in plain words. Every answer cites
the page number printed in the manual, such as "p. 251", so it matches the paper copy, and a tap opens
that page. Where the manual says nothing, the assistant says so instead of filling the gap.

## How do I ask about my manual and get the page?

1. **Install Manualyst** on a Mac ([Install on a Mac](/docs/install-mac)). Claude is not required: from 0.1.18 its answers run through a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag), or through Claude Code with your own Claude plan or an API key ([what each takes](/docs/claude-plan)).
2. **Make a project for the item.** Choose **New project** in the top bar and add the manual: a
   PDF, or a link to one. Add the quick start guide, the warranty or a spec sheet too if you have them.
3. **Pick the kind** under "One item and its manuals": **Vehicle**, **Appliance**, **Electronics**,
   **Tool** or **Something else**. If you leave the kind to the app, Claude chooses one from the documents; without Claude Code, pick it yourself.
4. **Name your model and trim.** The project's profile says which variant you own (below).
5. **Ask.** An empty chat suggests questions for the kind, such as "What does this error code mean?"
   for an appliance or "How do I reset the tire pressure warning?" for a vehicle. Tap a page reference
   in the answer to read the page yourself.

## Which page does "p. 31" mean?

The page printed in the manual, not the 31st sheet of the PDF. Manualyst reads the PDF's own page
labels when it has them, else the numbers printed on the pages, so roman numerals such as "p. iv" work
too. A page with no printed number is cited as "pdf-N", its place in the file. With several documents in
a project, the reference names the document, such as "[Warranty p. 12]".

## What the item kinds change

The kind adds rules for that sort of item to every answer. In each, the assistant puts the checks you
can do yourself before the ones that need a technician, quotes messages, button names and menu paths
as the manual prints them, and does not invent repair steps, wiring, part numbers or specifications it
has not read in the manual.

| Kind | What it puts first | Where web lookup looks, when you tick it |
| --- | --- | --- |
| Vehicle | Whether the manual says to keep driving, for brakes, steering, airbags, tires, fuel, overheating or a red warning lamp; then the driveway checks: sensors, fuses, settings, trailers | NHTSA recalls and complaints, the maker's owner and service pages |
| Appliance | The manual's warnings about gas, shock, leaks or fire; then power, water, filters, seals, child lock; error codes from the manual's table | The CPSC's recalls, the maker's support pages |
| Electronics | Power and cables, inputs, a restart, settings; a factory reset only last, saying what it erases | The maker's support pages and firmware notes, the CPSC for safety recalls |
| Tool | The manual's safety warnings before any adjustment; specifications such as torque and speeds quoted exactly | The CPSC's recalls, the maker's support and parts pages |

You can attach a photo to a question, such as a warning light or an appliance's display. The assistant
describes what it sees as its own observation, matches it to the manual, and says when the photo is too
unclear to be sure.

## Your exact model: the profile

A manual covers every variant, and your profile says which one you have. After you add the manual,
Claude drafts the profile from your documents, or, with web lookup on, from the maker's own spec sheet
or brochure for that year and trim, and names the source on each line it fills. Without Claude Code you write it yourself, and a local model reads it too. What no source states
stays "unknown", and nothing is filled in from memory. Edit it any time; every answer takes it into
account and says when the manual's "if equipped" passages could go either way.

## Recalls and the maintenance log

An item project's menu has **Maintenance and recalls**. A recall lookup asks a public list by the
project's kind: NHTSA by make, model and year for a vehicle, and the CPSC by the maker for the other
kinds. It sends at most the maker, model and year, never a VIN or serial number. Whether a vehicle
recall applies to your own vehicle still depends on its vehicle identification number. The maintenance log (a preview) keeps the
date, a reading such as miles or hours, what was done and its cost, and the assistant can read both
when a problem may relate to past work or a recall.

## Drawings, tables and other languages

With [Docling](/docs/docling), installed by default on an Apple silicon Mac, each figure in a PDF is cut out and kept with its page,
and tables come out as rows. If you use Claude Code, Claude describes every figure of a manual with fewer than 20, and in a larger
one the figures on pages with little text, such as a page that is only a fuse box map, so a search finds a
part that is labelled only in a drawing. For a manual of more than 40 pages or 120,000 characters of text,
or with more than 40 figures to describe, such as a car's manual, that waits for your go: the app shows
an estimate first. A smaller manual's figures are described by themselves after the import. The
assistant can also look at any figure while it answers.

If you use Claude Code, a manual that is not in English has its pages translated into English, so an English question finds the
page; quotes stay in the original language, with the translation marked as a machine translation. A
large manual's translation waits for your go in the same way.

Ask for a quick reference card, a step-by-step guide or an explainer of a system and the assistant
writes an [interactive page](/docs/interactive-pages) from the manual, with its drawings and a page
reference on every value. [Check sources](/docs/check-sources) then looks up each value on the page it
cites.

## What leaves your Mac

The manual, its pages and your profile are kept in your library on your Mac. With every question, the
question, your profile and the pages the assistant reads go to Claude under your own plan or key, so a serial number or vehicle identification number you type into the profile goes too. With a model in LM Studio or Ollama, all of this goes to that program instead. After an import, if you use Claude Code (it is set up, and not set to **Never use it** in Settings), Claude reads parts of the manual to draft the questions and the profile, and describing figures or translating pages sends those figures and pages. [Your Claude plan, an API key or a local model](/docs/claude-plan) has the whole list.

## Limits

- The kinds are instructions to a model, not a guarantee: an answer can still miss a page or misread a
  table. Read the cited page before you act on a number, a torque or a fluid capacity.
- The assistant knows only the documents in the project. Without web lookup it cannot know about a
  recall or a service bulletin; with it, it says which statements came from the web.
- If the manual says to have the item serviced, the assistant says so. It is not a technician.

## Questions

### Does it work with a scanned manual?

Yes, with Docling, which setup installs by default on an Apple silicon Mac. When most pages of a PDF have no text of their own,
Docling reads them with OCR on your Mac, so search and answers work on a scanned manual too. OCR can slip
on small print, so read the cited page before you act on a number. On macOS 13 a scanned PDF can fail to import
([Scanned pages](/docs/docling#scanned-pages)).

### Can it find a part that only appears in a drawing?

Often. Search reads the descriptions Claude writes of a manual's drawings, so a question about a fuse or a
port can find the page whose drawing shows it. In a long manual those descriptions are written only after
you start them, so until then a part named only in a drawing may not be found.

### Does it check my car or appliance for recalls?

It can look them up: NHTSA by make, model and year for a vehicle, and the CPSC by the maker for an
appliance, electronics or a tool, from the project's Maintenance and recalls. It never sends a VIN or a
serial number, so check a vehicle recall against your vehicle identification number with the maker or
NHTSA.

### Can I ask about a manual that is not in English?

Yes. After import its pages are translated into English, so an English question finds the right page.
Quotes stay in the manual's own language, with the translation marked as a machine translation.
The translation is an extra that Claude does: without Claude Code the pages stay in their own language, and search finds them by their own words.
