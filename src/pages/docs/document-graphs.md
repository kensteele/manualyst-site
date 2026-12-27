---
layout: ../../layouts/Doc.astro
title: "Document graphs and the Map of the documents"
description: "A map of how a project's documents connect: parts, steps and facts, each with the page it was read on. What it needs, how to build one, what it costs and what it leaves out."
---

From 0.1.5 a project can have a document graph: a map of how its documents connect. Claude reads each
page once and notes the things the page names (a part, a step, a term, a deadline) and how they relate. Every relation
keeps its page and a quote from that page.

It is for questions that search alone answers badly, because the answer is spread over many pages: how
two things connect, what depends on a part, what a document says about one thing in all its places. In
your own chats the assistant can search the graph and follow its relations, and you can look at it
yourself in the **Map of the documents**. A project works without one.

## What you need

- **graphify**, a free tool that puts the graph together on your Mac. It is optional, and nothing
  installs it without your click. On an Apple silicon Mac with macOS 14 or later, open **Setup and
  Checks...**, find **Document and code graphs (optional)** and click its **Install graphify** button:
  about 27 MB to download.
- **On an Intel Mac** setup cannot install graphify. A project's settings have a **Document graph**
  section there with one button, **Set up document graphs**, which shows the steps to install it
  yourself.
- **Your Claude plan or API key** ([Your Claude plan, an API key or a local model](/docs/claude-plan)), since Claude reads the pages. This is for the graph alone: questions and answers do not require Claude, but a model in LM Studio or Ollama cannot build a graph.

None of this needs **Show advanced options**.

## Building a graph

A graph belongs to one project. There are two places to start:

- **For every document of a project:** **Settings for** the project in the top bar, then
  **Build graph**.
- **For one document:** the **Build graph** button on its row in the **Library**, when the document is
  in the project you have open.

Either way you are asked once before anything runs. The question says how many pages Claude will read,
about what that costs on your default model and on Sonnet, about how long it takes, and how many
pages are left out. Pages read before are kept and not read again. If a document turns out to need
more pages than the question said, it is not read and you are asked again.

While it builds, the top bar of the chat shows the pages read of the total. Click it for the details
and for **Stop the graph build**, which stops only the graph: describing figures and translating go
on. When the bar says **Graph ready**, it links to the map.

### Builds that start by themselves

The switch **Build a document graph of new documents** is in the project's settings. It is on for a new
project and off for one made before document graphs existed. With it on, graphify installed and Claude Code in use, importing a small document builds its graph **without asking first**. Small means at most 40 pages and
120,000 characters of text. A larger document is offered with its cost and waits for your go.

These builds run only if you use Claude Code (it is set up, and not set to **Never use it** in Settings). With **Never use it**, **Build graph** builds nothing either. To stop only the builds that start by themselves, turn that switch off; **Build graph** still works when you press it. Turning off **Describe, translate and name speakers** stops
them too.

## The Map of the documents

**Map of the documents** is a button in the top bar (in the project menu before 0.1.15). Before there is a graph, it says how to get one.

- **Find a part, step or term** by name in the search box, or use **Filters** to narrow the map
  by document, kind, relation and group.
- **Click a thing** to see every page it was read on and each of its relations, with the quote. A page
  button opens that page.
- **What depends on it** lists what a part or a step affects, up to three steps away.
- **Path from here** shows how two things connect, up to six steps apart.
- **Ask about this** puts a question in the box. It does not send it.
- **List** shows the same things as rows. It also opens in place of the map when the map cannot be
  drawn.

## Graphs of websites

From 0.1.15 a project of crawled sites has a graph made for sites: products, collections, plans, prices,
benefits, questions and notices, instead of the parts and clauses of a paper document. The tiles, catalog
entries and price tables of a page are read by the app itself, with no Claude run and at no cost, each
product with the numbers printed beside it. In your own chats the assistant can list the things of a kind,
sort and filter them by a value, and set a few side by side.

A website project's graph made before 0.1.15 stays as it was until the project changes, for example when
you crawl the site again. The lists are then read for free; having Claude read the pages again is a paid
build, and **Build graph** asks first.

## What leaves your Mac

The text of each page a build reads goes to Claude, under your own account, each page in a run of its own. The
project's profile is not sent with it. The graph is put together and kept on your Mac, and the map is
drawn there: opening it, searching it and following a path send nothing and cost nothing.

When the assistant uses the graph to answer, what it finds there goes to Claude with your question, as the pages it reads do. A model in LM Studio or Ollama does not get the graph.

## What it costs

A build is one Claude run for each page. On a subscription it uses your plan. Before your own builds
give the app an average, it counts with rates we measured: about $0.058 a page at API prices on Opus
5.5 and about $0.037 on Sonnet 5.5, at about 7 seconds a page. So 100 pages is about $5.80 and 13
minutes on Opus. The build uses the default model of your Claude Code, not the default you chose in Manualyst. The Mac app has no switch to pick Sonnet for it; from the
command line, `manualyst manual graph` takes `--model`.

With **Show advanced options** on, the details of a running build also show the cost so far.

## Limits

- A model reads the pages, so a graph can miss something or tie two things together wrongly. Each quote
  is checked to be on its page, and a relation whose quote is not there is dropped, but that does not
  prove the relation. Open the page before you rely on it.
- The contents, the index, pages with almost no text (under 15 words) and pages over 19,000 characters
  are not read.
- When a document is rebuilt, added or removed, the graph is put together again from the pages already
  read, at no cost. Pages that are new to it wait for **Build graph**, and the settings say how many.
- In 0.1.11 and earlier, the map and the assistant cannot read the graph of a project that has a
  recording with speaker labels. 0.1.12 reads it, with no new build.
- In 0.1.12 and earlier, a YouTube video's comments are never added to the graph. From 0.1.13 they
  are, after they are read: a short set by itself, a long one offered first with its estimate.
- The map has not been tried on an iPhone or iPad yet.
- The map does not show code graphs, the separate graphs of code repositories a project with local
  tools can have.

On the command line, `manualyst manual graph` does the same: see
[Command line](/docs/cli#document-graphs).

How Manualyst builds document graphs and code graphs with graphify, the checks around every Claude call, and
what a build measured are in the post
[Graphify in Manualyst: code graphs with no model, document graphs that cite each page](/blog/graphify-code-and-document-graphs).
