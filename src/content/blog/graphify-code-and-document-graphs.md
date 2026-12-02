---
title: "Code graphs with Graphify: 40 tool calls instead of 49, and the same citations"
description: "Manualyst can now build a code graph of each repository a project clones, with Graphify and no model, behind its own locked-down server. What it changed on five questions, and what comes next for documents."
pubDate: 2026-12-09
tags: ["Code graphs", "Claude Code", "Open source"]
draft: true
ogAlt: "Code graphs with Graphify: 40 tool calls instead of 49, and the same citations"
---

Manualyst can now build a code graph of every repository a project clones, so the assistant can ask "what
calls this" and "what does a change affect" instead of searching text. The graph comes from
[Graphify](https://github.com/Graphify-Labs/graphify), an open-source project under the Apache 2.0 license,
run with its local parser: no model, no API key. It shipped in the
[0.1.4 release](https://github.com/kensteele/manualyst-releases/releases/tag/v0.1.4) and is optional.

The numbers: flask's 102 code files became a graph of 2,327 nodes and 3,715 edges in 2.3 to 4.6 seconds;
django's 1,018 files, 17,470 nodes in 14.8 seconds. On five questions about flask, answers with the graph
took 40 tool calls against 49 without it, and 101 seconds against 127. Every citation matched its lines in
both.

The gain was real but modest, and most of it came from one question. This post says where it helped, where
the graph misses calls, and why Manualyst puts its own server between the model and Graphify.

## Graphs build locally, with nothing sent anywhere

Code graphs are for projects with local tools, which the Mac app keeps off until you choose **Manualyst >
Allow Local Tools...** and accept its warning. With Graphify installed (the setup screen's **Fix** for
graphify, on an Apple silicon Mac), each repository the assistant clones gets a graph, built with
Graphify's code-only extraction. The clone waits for its graph: seconds for flask, 15 seconds for django.

This step uses no model, and that was tested: it was run with the network denied by macOS's sandbox, a
`claude` program first on the path that fails if called, and junk API keys in the environment. No call was
made, no key was passed, and nothing was written into the clone or the home folder. Each graph lives beside
its clone, counts toward the workspace's disk cap (about 0.5 MB of graph per 1 MB of code), and is removed
with it. A build goes into a folder of its own and is swapped in only when complete, so a failed build never
damages the graph in place.

## The model gets seven read-only questions, and nothing else

Graphify ships its own MCP server, and the obvious design was to hand it to Claude Code. Checking it
showed why not. Every one of its tools takes a project path and loads a graph from anywhere on disk, and
Claude Code's tool permissions filter tool names, never arguments. A model told to read one repository's
graph could read any graph on the machine.

So Manualyst runs its own server in front of Graphify's:

- only seven read tools: what calls a function, what a change affects, how two parts connect, and four
  more like them, each answering with file and line;
- never Graphify's pull-request tools, which run GitHub's command line, or the tool that returns file text;
- only each tool's listed arguments, so a path from the model never reaches Graphify; the server picks the
  graph from the project's own clones;
- results with every local folder name taken out.

A project may hold up to 24 clones, so one server per run starts Graphify for a repository when it is
first asked, at most three at a time.

## Five questions, two ways

The test: five "what calls X" and "what is affected if Y changes" questions on flask, once with the graph
and once without, on the default model, one run each.

The graph cut tool calls from 49 to 40. Most of that is one tool: every run without the graph first listed
the repositories, and no run with it did. Leaving that call out, it was 40 against 44. The graph clearly
helped one impact question, 7 calls against 12, through its "affected" tool. It tied on three and was one
call worse on one. The runs with the graph took 101 seconds against 127, and Claude Code reported $0.52
against $0.66, API-equivalent.

Accuracy did not change. Every bracketed citation in both sets of answers was read back against the clone
and matched its lines, and both named every known call site.

## Where the graph misses

A graph built from code alone cannot see a call through an object whose type it does not know. For
`info.load_app()` it found 2 of 16 call sites, and for `current_app.ensure_sync` none. The answers said so
and searched the text for the rest, which is the behavior to want: the graph is a shortcut, not the only
source.

## Next: a graph of a project's documents, every edge citing its page

Code graphs are the first of three parts. The second is a knowledge graph of a project's documents, where
every fact points at the page it came from. It is not built yet. What is settled:

- Manualyst stays with Graphify. TrustGraph was evaluated and set aside: it calls the API with a key,
  outside Claude Code and your subscription, and it is a stack of services to run.
- Graphify's own Claude backend cannot run as it is on imported documents: it has no tool lockdown, loads
  your Claude Code settings, hooks and memory, and loses page ids, since it splits text by size, not by page.
- Each project kind gets a schema of the node types and relations it allows, and an edge that breaks it is
  rejected and counted. Each edge records its page, the model, the prompt's version and the document's
  version, so a rebuild shows which edges are stale.

The third part, a map of the graph, is still open as well.
