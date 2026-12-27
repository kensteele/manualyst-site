---
layout: ../../layouts/Guide.astro
title: "Find your owner's manual online, then ask it questions"
metaTitle: "Owner's manual: find it online, then ask it"
description: "To find an owner's manual online, look up the model number and get the PDF from the maker's own support site. Then import it into Manualyst and ask questions."
section: "Guides"
published: "2026-12-14"
updated: "2026-12-26"
---

To find your owner's manual online, read the model number off the product's label or its settings
screen, then look for that model on the maker's own support site, where a manual is usually offered as a
PDF. Import that PDF into Manualyst, a free Mac app, and you can ask it questions and get the printed page.

## How do I find my owner's manual online?

Start from the exact model, not the product's name. These steps are general advice; makers differ, and
not every maker publishes every manual.

1. **Find the model number.** Look on the product's label or rating plate: often on the back, the
   underside, or inside a door. On a laptop or anything else with a screen, check its settings too.
2. **Go to the maker's own support site.** Search there for the model number. If the maker publishes the
   manual, it's usually listed with the model's downloads or documents.
3. **Download the PDF.** Check that its cover or first pages name your model. One user manual PDF often
   covers several variants.
4. **Keep the other documents too.** A quick start guide, the warranty or a spec sheet answer questions
   the main manual leaves out.

Prefer the maker's own copy. A copy from somewhere else may be for another model year or region.

## How do I find my car manual online?

For a car, look in two places. The glovebox usually holds the printed copy, and a maker's owner site, if
it offers manuals, lists them by model and year. Pick the manual for your own model year, since a car's
manual changes from year to year.

A car's manual is long and covers every trim. That's why Manualyst keeps a short profile of your own car
beside it, so an answer can say which "if equipped" passage applies to you
([Ask your owner's manual a question](/docs/manuals)).

## What if the manual isn't a PDF?

Manualyst imports more than PDFs, so you can work with what you have.

- **A link to a PDF.** Paste the link in place of a file. It's fetched over https.
- **A scanned PDF.** With [Docling](/docs/docling), which setup installs by default on an Apple silicon Mac, a PDF most of whose pages
  have no text of their own is read with OCR on your Mac. This has been checked on two scanned patents,
  not yet on a scanned owner's manual. On macOS 13 a scanned PDF can fail to import
  ([Scanned pages](/docs/docling#scanned-pages)).
- **A photo or screenshot.** A PNG, JPEG, WebP or HEIC file becomes a document of one page, and its text
  is read with OCR, so the few words of a rating plate can be searched.
- **A manual published as web pages.** A software user manual is often a website, not a file. From 0.1.14,
  paste the site's address and Manualyst crawls it into one document, 25 pages unless you choose more.
  An address with a path imports that one page.

## How do I ask my manual a question?

Import the manual into a project for that one item, then ask in plain words.

1. **Install Manualyst** on a Mac with macOS 13 or later, Apple silicon or Intel
   ([Installing Manualyst on a Mac](/docs/install-mac)). The current version is %APP_VERSION%.
   A manual's tables and drawings, and a scanned manual, need [Docling](/docs/docling), which runs on Apple
   silicon only.
2. **Make a project for the item.** Choose **New project** and add the manual: the PDF, or a link to it.
3. **Pick the kind:** Vehicle, Appliance, Electronics, Tool or Something else. If you leave it to the
   app, Claude chooses one from the documents; without Claude Code, pick it yourself.
4. **Name your model and trim** in the project's profile. Claude drafts it from your documents, and what
   no source states stays "unknown". Without Claude Code you write it yourself.
5. **Ask.** An empty chat suggests questions for the kind, such as "What does this error code mean?" for
   an appliance.

[How Manualyst works](/how-it-works) follows a PDF from import to a checked answer. To run it from the
source instead of the app, see the [quick start from the terminal](/docs/quick-start).

## What does an answer look like?

Every answer cites the page number printed in the manual, such as "p. 251", and a tap opens that page.
"p. 31" means the page printed 31, not the 31st sheet of the PDF, so it matches the paper copy. A page
with no printed number is cited by its place in the file, as "pdf-N".

Where the manual says nothing, the assistant says so instead of filling the gap. One of the site's own
examples is a 12-page laptop manual printed in Ukrainian: an English question finds its page, and the
quote stays in Ukrainian with a machine translation beside it.

An answer can still miss a page or misread a table. Read the cited page before you act on a number, a
torque or a fluid capacity.

## Which kinds of manual does it work with?

Any manual you can import. The kind you pick adds rules for that sort of item to every answer.

| Your item | Kind to pick | What the assistant puts first |
| --- | --- | --- |
| The car | Vehicle | Whether the manual says to keep driving, then the checks you can do in the driveway |
| A dishwasher or another kitchen appliance | Appliance | The manual's warnings about gas, shock, leaks or fire, then power, water, filters and seals |
| A laptop | Electronics | Power and cables, inputs, a restart and settings; a factory reset only last |
| A drill | Tool | The manual's safety warnings before any adjustment, with torque and speeds quoted exactly |

In each kind the assistant puts the checks you can do yourself before the ones that need a technician,
and it does not invent repair steps, wiring, part numbers or specifications it has not read in the manual.

## What does it cost, and what leaves my Mac?

Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.
The app is a free download, with no account.

The manual, its pages, the search index and your chats are kept in one folder on your Mac. With every
question, the question, your profile and the pages the assistant reads go to the model you choose: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude under your own plan or key. [Your Claude plan, an API key or a local model](/docs/claude-plan) has the whole list.

## Questions

### Where can I find the owner's manual for my product?

Start with the maker's own support site and your model number, which is on the product's label or in its
settings. If the maker publishes the manual, it's usually a PDF among that model's downloads. For a car,
check the glovebox for the printed copy and the maker's owner site for your model year. This is general
advice, since makers differ. Once you have the PDF, Manualyst can answer questions from it with the page
number.

### Is there a manual AI that answers from my own manual?

Yes, that is what Manualyst does. You import the manual's PDF into a project, ask in plain words, and
every answer cites the page number printed in the manual, one tap from the page itself. Answers come from a model in LM Studio or Ollama, or from Claude, through Claude Code with your own Claude plan or an API key. The assistant is told to read the pages before it answers. Where the manual is silent, it says so. It runs on a Mac with macOS 13 or later.

### Can I ask questions about a user manual PDF for free?

Yes, with a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag): from 0.1.18 it answers with no plan and no key, if your Mac has the memory for it. The app is a free download, with no account. Manualyst has no subscription of its own. Answers from Claude are a choice and need Claude Code with your own Claude Pro, Max or Ultra plan or an Anthropic API key, and Claude's free plan does not include Claude Code. On a plan, answers count against your plan's usage limits; with an API key they're billed at the
API's rates.

### Does it work with a car manual?

Yes. Pick the Vehicle kind and the assistant first says whether the manual tells you to keep driving, for
brakes, steering, airbags, tires, fuel, overheating or a red warning lamp, then lists the driveway
checks. A car's manual is large, so describing its drawings waits for your go, with an estimate first.
The project can also look up recalls at NHTSA by make, model and year. If the manual says to have the car
serviced, the assistant says so. It is not a technician.

### Can it read a software user manual that is a website?

Yes, from 0.1.14. Paste the site's address in the Library or the New project dialog and Manualyst crawls
it into one document: 25 pages unless you choose more, or one page for an address with a path. Each page
is cited with its address, and **Crawl again** brings the site up to date. The crawler, agent-browser, is
offered in **Setup and Checks** and is about 9 MB. A saved Word, HTML, Markdown or text manual imports
too, split into sections at its headings.
