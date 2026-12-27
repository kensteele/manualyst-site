---
title: "Graphify in Manualyst: code graphs with no model, document graphs that cite each page"
metaTitle: "Graphify in Manualyst: code and document graphs"
description: "Manualyst runs Graphify two ways: a code graph of each cloned repository, built with no model, and from 0.1.5 a graph of a project's documents where every relation quotes its page. What each measured, and the limits."
pubDate: 2026-12-13
tags: ["Document graphs", "Code graphs", "Claude Code", "Open source"]
draft: false
ogAlt: "Graphify in Manualyst: code graphs with no model, document graphs that cite each page"
---

Manualyst uses [Graphify](https://github.com/Graphify-Labs/graphify), an open-source graph builder under the
Apache 2.0 license, in two ways. For code, each repository a project clones gets a graph from Graphify's
local parser, with no model and no API key; that shipped in the [0.1.4 release](/blog/release-0-1-4). For the
documents themselves, manuals, papers, patents and court papers, the [0.1.5 release](/blog/release-0-1-5) added
a [document graph](/docs/document-graphs): Claude reads each page once, and every relation in the graph keeps
the page it came from and a quote from that page.

The numbers. Flask's 102 code files became a graph of 2,327 nodes and 3,715 edges in 2.3 to 4.6 seconds, and
on five questions about flask the answers with the graph took 40 tool calls against 49 without it, with the
same citations. A document graph of 15 pages of a public research paper took one Claude run a page,
$0.889 in all ($0.059 a page, API-equivalent, as Claude Code reports it), and kept 76 of the 78 relations
Claude proposed; every one of the 76 quotes was found on its page.

Both graphs answer what text search answers badly: what calls this, how two things connect, what depends on
a part. Below: how each is built, the boundary between the model and Graphify, and the limits.

## Code graphs build on your Mac with no model

Code graphs are for projects with local tools, which the Mac app keeps off until you choose **Manualyst >
Allow Local Tools...** and accept its warning. With graphify installed (**Install graphify** in **Setup and
Checks...**, on an Apple silicon Mac with macOS 14 or later), each repository the assistant clones gets a
graph from Graphify's code-only extraction. The clone waits for its graph: seconds for flask, 15 seconds for
django's 1,018 files and 17,470 nodes.

This step uses no model, and that was tested: it was run with the network denied by macOS's sandbox, a
`claude` program first on the path that fails if called, and junk API keys in the environment. No call was
made, no key was passed, and nothing was written into the clone or the home folder. Each graph lives beside
its clone, counts toward the workspace's disk cap (about 0.5 MB of graph per 1 MB of code), and is removed
with it.

## The model gets seven read-only questions about code, and nothing else

Graphify ships its own MCP server, and the obvious design was to hand it to Claude Code. Checking it showed
why not. Every one of its tools takes a project path and loads a graph from anywhere on disk, and Claude
Code's tool permissions filter tool names, never arguments. A model told to read one repository's graph could
read any graph on the machine.

So Manualyst runs its own server in front of Graphify's:

- only seven read tools: what calls a function, what a change affects, how two parts connect, and four
  more like them, each answering with file and line;
- never Graphify's pull-request tools, which run GitHub's command line, or the tool that returns file text;
- only each tool's listed arguments, so a path from the model never reaches Graphify; the server picks the
  graph from the project's own clones;
- results with every local folder name taken out.

A project may hold up to 24 clones, so one server per run starts Graphify for a repository when it is first
asked, at most three at a time.

## On five code questions the graph saved calls and kept the citations

The test: five "what calls X" and "what is affected if Y changes" questions on flask, once with the graph and
once without, on the default model, one run each (2 December 2026).

The graph cut tool calls from 49 to 40. Most of that is one tool: every run without the graph first listed
the repositories, and no run with it did. Leaving that call out, it was 40 against 44. The graph clearly
helped one impact question, 7 calls against 12, through its "affected" tool. It tied on three and was one call
worse on one. The runs with the graph took 101 seconds against 127, and Claude Code reported $0.52 against
$0.66, API-equivalent. Every bracketed citation in both sets of answers was read back against the clone and
matched its lines, and both named every known call site.

A graph built from code alone cannot see a call through an object whose type it does not know. For
`info.load_app()` it found 2 of 16 call sites, and for `current_app.ensure_sync` none. The answers said so and
searched the text for the rest, which is the behavior to want: the graph is a shortcut, not the only source.

## A document graph keeps a relation only when its quote is on the page

A document graph has no parser to lean on: a model has to read the pages. Claude reads each page of a
project's documents once, in a run of its own, and names the things on it (a component, a procedure, a
claim, a deadline) and the relations the page states between them. Each kind of project has its own schema
of node kinds and allowed relations: an owner's manual has components, procedures, faults and warnings, and a
fault can be resolved by a procedure. A relation outside the schema is rejected and counted.

Every relation must quote its page word for word and name at least one of its two ends in that quote, or it
is dropped. In the measured run, the two relations dropped of 78 quoted text that named neither end. Each page's
answer is kept by the page's text, the schema, the prompt's version and the model, so a page already read is
not paid for again: when a document is added, removed or rebuilt, the graph is put together again from what was
already read, at no cost, and only new or changed pages wait for **Build graph**.

The 15 pages were read on 2 December 2026, the day before 0.1.5, on the default model (Opus 5.5 at medium
effort), two at a time: 15 calls, no refusals and no failures, about 6.6 seconds a page. Before your own
builds give it an average, the app estimates about $0.058 a page on Opus 5.5 and $0.037 on Sonnet 5.5, and it
asks before a build with the pages, both estimates and about how long. A small document imported into a
project whose graph switch is on (at most 40 pages and 120,000 characters) is built without asking, if you use Claude Code.

## Graphify runs the build, and Manualyst runs every Claude call

Graphify's own Claude backend could not be used as it was. It has no tool lockdown, it loads your Claude Code
settings, hooks and memory, and it splits text by size rather than by page, which loses the page a fact came
from. TrustGraph was evaluated and set aside: it calls the API with a key, outside Claude Code and your plan,
and it is a stack of services to run.

So Graphify still does the page loop, the build and the grouping, but the `claude` it calls is a two-line shim
that never runs Claude. It hands each call to a relay in Manualyst, which checks it (the build's own key,
Graphify's exact command line, one source block that this build wrote) and only then runs Claude Code itself,
with the translator's locked flags: one page, nothing to call, no profile. Graphify's environment is built
from nothing, with no key and no token in it.

In your own chats the assistant gets four read-only graph tools: find things by name, explain one thing's
relations with their quotes, find how two things connect in up to six steps, and list what depends on a thing
up to three steps back. Every answer comes from Manualyst's own reading of the graph files, with each page in
the citation form the chat already uses, and begins by saying the graph is a map to pages, not a source. A
guest link's runs never get the tools. The **Map of the documents** in the project menu draws the same graph,
with search, filters, each thing's pages and quotes, and a path between two things.

## What the graphs do not do yet

A relation whose quote is on its page can still be wrong: the check proves the quote, not the relation, so
open the page before you rely on it. The contents, the index, pages under 15 words and pages over 19,000
characters are not read. Setup installs graphify only on an Apple silicon Mac with macOS 14 or later; an
Intel Mac needs it installed by hand, and Windows builds no document graphs. The map has not been tried on an
iPhone or iPad, and it does not show code graphs. The code graph still misses calls through objects of
unknown type, as above.
