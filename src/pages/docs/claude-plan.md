---
layout: ../../layouts/Doc.astro
title: "Your Claude plan, an API key or a local model"
description: "Manualyst is free; its answers run through Claude Code on your Mac. Which Claude plans work, how an Anthropic API key and a local model reach a run, what a question or an explainer costs, what leaves your Mac, and what a run may do."
---

Manualyst is free, and its answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.

Manualyst has no plan or subscription of its own and no account with any model provider. It starts
Claude Code (`claude -p`) for every answer, so whatever Claude Code is signed in with pays for it. The
app's setup screen checks that Claude Code is installed and signed in, and names the kind of sign-in
it found.

## Which Claude plans work

Claude's pricing page lists Claude Code in the **Pro**, **Max** and **Ultra** plans, and in Team and
Enterprise seats. It lists no Claude Code in the **free** plan, so a free Claude account cannot run
Manualyst. (Read on [claude.com/pricing](https://claude.com/pricing) on 12 December 2026; plans change,
so check there.)

On a plan, an answer counts against that plan's usage limits; nothing is billed per answer. Manualyst's
own measurements were made on a Claude subscription. Team and Enterprise seats sign in to Claude Code
the same way, but the app was not measured on one.

To sign in: install Claude Code, then run `claude auth login` in Terminal, or use **Sign in to Claude**
on the app's setup screen, which opens your browser.

## With an Anthropic API key

Claude Code can also run on an API key, billed by the Anthropic API at its per-token rates instead of a
plan. Manualyst does not remove a key from a run's environment, and it never passes one on a command
line. How the key reaches a run depends on how you start Manualyst:

- **From the command line** (`manualyst ask`, or the web UI from the source): a shell with
  `ANTHROPIC_API_KEY` exported passes it to every run. Claude Code's documentation says that in this
  mode (`-p`) the key is always used when it is present, even when you are signed in to a plan.
- **The Mac app** does not read your shell, so an exported key does not reach it. It reaches the app's
  runs only through Claude Code's own settings or sign-in: an `ANTHROPIC_API_KEY` in the `env` block of
  `~/.claude/settings.json`, an `apiKeyHelper` there, or a Claude Console sign-in from
  `claude auth login`.
- **What changes in the app:** with a key, a helper or any other `env` entry in Claude Code's settings,
  your own chats run without Manualyst's own skill (the guide it reads before walking a document graph),
  because the stricter command line that loads the skill does not load those settings. The row
  "The app's skills" in **Setup and Checks** says when this is the case. Everything else works as on a
  plan.

An API key with Manualyst has not been run live: the app's tests check that the key is passed through,
not a paid answer on one. The costs below are what the API would charge.

## With a local model

Manualyst has no local-model setting for its answers. Claude Code can send its requests to another
server that speaks the Anthropic API, set with `ANTHROPIC_BASE_URL` (and usually `ANTHROPIC_AUTH_TOKEN`).
Ollama, vLLM and gateways such as LiteLLM offer such a server for local models. That setting
reaches Manualyst's runs the same two ways as a key: exported in the shell that starts the command line,
or in the `env` block of Claude Code's settings for the Mac app. To name the model, set
`MANUALYST_MODELS` (the models a message may pick, any name) or `MANUALYST_MODEL`; the Mac app starts its
composer on Opus 5.5, a name a local server may not answer to.

What is known about it, from the app's code:

- A run with **web lookup** cannot reach a model on your Mac or your network: such a run goes through
  the web guard, which refuses those addresses. Send local-model messages without web lookup.
- A local model has to call tools well for an answer to read pages and cite them. Every measurement on
  this site was made on Anthropic's models; no local model has been tried with Manualyst.

Two parts of Manualyst do run on local models by design: transcription of recordings and dictation, with
Whisper on your Mac, and the optional hybrid search, with an embedding model in Ollama or LM Studio. Neither
writes answers.

## What it uses: measured runs

Amounts are Claude Code's own estimate, API-equivalent: on a plan they are usage, not a bill. One run each,
on the app's own projects, so take them as sizes, not prices.

| What | Time | API-equivalent cost |
| --- | --- | --- |
| A question about a research paper (two questions, 2 December 2026) | not recorded | $0.19 and $0.20 |
| The first question of a 31-page paper, 12 turns | 119 s | $1.21 |
| Drafting a new project's questions and profile after an import | 9 to 15 s | $0.07 to $0.21 |
| Describing a paper's figures (7 to 21) | 19 to 53 s | $0.16 to $0.45 |
| Describing a patent's 55 drawings | 122 s | $1.26 |
| A 12-page manual: 3 figures described, 12 pages translated | 37 s | $0.47 |
| A document graph, per page | about 7 s | about $0.058 (Opus 5.5), $0.037 (Sonnet 5.5) |
| A Quick Card (three projects) | 5.4 to 8.9 min | $2.52 to $3.68 |
| An Interactive Guide of a 616-page project | 20.5 min | $9.65 |
| An Animated Explainer of a paper and of a patent, Opus 5.5 at high effort (12 December 2026) | 997 s and 1,000 s | $5.61 and $6.33 |
| The six [showcase explainers](/showcase), the build alone | 29 to 40 min | $7.45 to $17.74 |

A message that asks for a page of a whole project says first what such runs have taken (10 to 41 minutes,
$2.20 to $17.74), and waits for **Send anyway**. Figure descriptions, translations and the graph of a
large document wait for your go too, with an estimate; a small document's run by themselves after the
import, and two switches in a project's settings turn that off. More on each:
[Interactive pages](/docs/interactive-pages), [Document graphs](/docs/document-graphs).

## What leaves your Mac

- Your question, the project's profile (a set of documents calls it the context) and the pages the
  assistant reads go to the model Claude Code is set up with: Claude, under your own plan or key, or the
  server `ANTHROPIC_BASE_URL` names. The profile goes with every question. The text is sent as it is in
  the document.
- After an import, Claude reads parts of the documents to draft the project's questions and profile; for
  a small document it also describes figures, translates pages that are not in English, names a
  recording's speakers and reads pages for a document graph, if you use those.
- With web lookup ticked for a message, the assistant can search and fetch public pages, through a guard
  on your Mac that refuses addresses on your own network. A recall lookup sends at most the maker, model
  and year, never a serial number or VIN.
- The documents, the search index, your chats and profiles stay in one folder on your Mac. Manualyst's
  own service sees downloads and update checks. A download from this website goes with no account, and from
  0.1.16 so does an update; a copy at 0.1.11 to 0.1.15 asks for its updates as your Manualyst account. When
  you use Share link, the service also sees your account and the pages you share (encrypted on your Mac, so
  it cannot read them). It never sees a question.
- Claude Code's telemetry and error reports are switched off in every run the app starts, except your own
  chat with an advisor, which keeps telemetry on (the advisor needs it) and error reports off.

## What a run may do

Every run starts Claude Code locked down, whatever it is signed in with:

- **No built-in tools:** no shell, no commands, no file edits, no file reads outside the tools below.
  Web search and fetch come back only for a message with web lookup ticked.
- **Read-only document tools** for the one project the question is in: search, read a page, look at a
  figure. They cannot see another project.
- **Writes only where you asked:** an interactive page goes into the chat's own folder, through tools that
  write, patch and check that file and nothing else.
- **No prompts to approve anything:** a tool the run was not given is refused, not asked about.
- **None of your Claude Code extras:** no memory, no hooks, and of skills only the app's own, in your own
  chats.

[How it works](/how-it-works) has the rest, and [Privacy](/privacy) what the website keeps.

## Questions

### Is Claude Code free?

Not on Claude's free plan. Claude's pricing page lists Claude Code in the Pro, Max and Ultra plans and in
Team and Enterprise seats, and lists none in the free plan (read on 12 December 2026). Claude Code also
runs on an Anthropic API key, billed per token. Manualyst itself is free, and needs one of those for its
answers.

### Can I use Claude Code with a Pro subscription instead of an API key?

Yes. Manualyst runs every answer about your PDFs through Claude Code on your Mac, so a Claude Pro, Max or
Ultra plan that Claude Code is signed in with pays for it, and no API key is needed. An answer counts
against the plan's usage limits; nothing is billed per answer. Sign in with `claude auth login`, or with
**Sign in to Claude** on the app's setup screen.

### Can Claude Code read PDFs?

In Manualyst it reads them through the app's own read-only tools, for the one project the question is in:
search the imported documents, read a page by the number printed on it, such as "p. 251", and look at a
figure. A run has no built-in tools, so it never opens or edits a file on your Mac itself, and its
answers cite the pages it read.

### Can the Mac app use an Anthropic API key?

Yes, through Claude Code's own settings: an `ANTHROPIC_API_KEY` in the `env` block of
`~/.claude/settings.json`, an `apiKeyHelper`, or a Claude Console sign-in. A key exported in your shell
does not reach the app. With a key, your chats run without the app's own skill. A paid answer on a key
has not been run live.

### How much of my plan does one question use?

Measured on a Claude subscription, API-equivalent: two questions about a research paper came to $0.19 and
$0.20, and the first question about a 31-page paper, which read many pages, $1.21 in 119 seconds. On a plan
these count against its usage limits; with an API key they are what the API bills.

