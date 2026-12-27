---
layout: ../../layouts/Doc.astro
title: "Use in other apps"
description: "Let Claude Code, Claude Desktop or another MCP client on your Mac search and read one project's documents through Manualyst's own read-only MCP server: how to set it up, and what that app can see."
---

From 0.1.5, Claude Code, Claude Desktop or another MCP client on your Mac can search and read a
project's documents with the tools Manualyst's own chats use, served by Manualyst's read-only MCP server on your
Mac. Use it when you work in one of those apps and want it to
answer from your documents, with the page. MCP is the protocol such apps use to reach tools.

So it is a PDF MCP server with a library behind it. The PDFs are imported once, on your Mac, and the other app
searches them and reads the pages it needs, by the page number printed in the document. It reads the project's
Word files, web pages and transcripts in the same way.

Questions asked in Manualyst itself need no Claude, since a [model that supports tool use, in LM Studio or
Ollama](/guides/lm-studio-ollama-rag), is enough (from 0.1.18); this page is about using your library from other apps.

## What you need

- A project with its documents imported.
- **Show advanced options** turned on, in the project menu: the setup is an advanced option.
- An app that can start a local MCP server, on the same Mac.

## Setting it up

1. Choose **Settings for** the project in the top bar, and find **Use in other apps**.
2. Click **Show the setup**. Nothing is changed or started by this; it only shows text to copy.
3. Copy what your app needs:
   - **Claude Code, the quick way:** click **Copy the commands** and run the `claude mcp add-json` lines
     in Terminal, in the folder where you use Claude Code. The last line,
     `claude --plugin-dir`, is optional: it starts Claude Code with Manualyst's own skill, which
     says how to follow a graph and cite only pages it has read.
   - **Claude Code, with a file:** click **Copy the config**, save it to a file and start
     `claude --mcp-config <file>`.
   - **Claude Desktop:** copy the config, and put its `mcpServers` entries into Claude Desktop's settings
     file, `claude_desktop_config.json`.
   - **Another client:** use the config in the way that app takes one.

Keep the server names as they are. The tools name each other by them.

On the command line, `manualyst project mcp <project>` prints the same
([Command line](/docs/cli#a-project-in-other-apps)).

## What the other app gets

- Six tools, all read only: list the documents, show a document's sections, search, search by pattern,
  read pages, and look at a figure.
- The document graph's tools too, when the project has a
  [document graph](/docs/document-graphs), and the law-reading tools when a developer has set up
  [legal sources](/docs/legal#legal-sources-for-developers) and the project uses them.
- Not the project's profile and not its maintenance log. No tool offers them.

## What leaves your Mac

Manualyst sends nothing anywhere for this: the tools run on your Mac and read your library there. The
other app sends what it reads to the model it uses, under that app's own account and terms. With Claude
Code or Claude Desktop, that is Claude.

Leaving out the profile is a rule of these tools, not a wall. An app that can read files or run commands
on your Mac, as Claude Code can, could open Manualyst's data folder by itself, the profile included, as
any program of yours can. Use this with an app you would let read your files.

## What it costs

Manualyst starts no Claude run for it. The questions you ask in the other app use that app's plan.

## Limits

- **One project for each place.** The server names are fixed, so Claude Code refuses a second project's
  `manuals` in a folder that already has one. Remove every server the first setup added: `manuals`, and
  `docgraph` and `cafamcode` if they are there, each with `claude mcp remove <name>`. Or keep one config
  file for each project.
- The setup names folders on your Mac, the app's own among them. If you move the app, or build the
  project's first document graph, show the setup again and copy it once more.
- It works on the Mac that holds the library, not over the network.
- It was run for real with Claude Code, from the source. The setup the Mac app shows, and Claude
  Desktop, have not been tried by hand yet.

## Questions

### Can Claude Code search my PDF documents through a read-only MCP server?

Yes. Import the PDFs into a Manualyst project, then copy the setup from **Use in other apps** in the
project's settings. Claude Code then gets six read-only tools for that project: list the documents, show
their sections, search, search by pattern, read pages and look at a figure, with the printed page
numbers.

### What does a PDF MCP server from Manualyst do that Claude Code does not?

Claude Code's Read tool opens one PDF at a time: a short one whole, a longer one in ranges of up to 20 pages.
Through Manualyst it searches every document of a project at once, reads the pages that match, looks at a
figure, and gets each page with the number printed on it. Claude Code still does the answering, on your own plan or key.

### Can Claude Code change my documents or see my profile through it?

Not through these tools: all six only read, and none offers the project's profile or maintenance log.
Claude Code's own tools are another matter: it can read files on your Mac by itself, as any program of
yours can, so use this with an app you would let read your files.

### Does this cost anything in Manualyst?

No. Manualyst starts no Claude run for it. The questions you ask in Claude Code or Claude Desktop use
that app's plan.
