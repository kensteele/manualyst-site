---
layout: ../../layouts/Doc.astro
title: "Your Claude plan, an API key or a local model"
description: "Manualyst is free, and Claude is not required: a model in LM Studio or Ollama can answer. What it takes, which Claude plans work, how an Anthropic API key reaches a run, what a question or an explainer costs, what leaves your Mac, and what a run may do."
---

Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.

So this page is about a choice, and one of these is enough:

- **A model in LM Studio or Ollama.** No plan and no key. It has to support tool use and fit in your Mac's memory, and we measured such models on
  fewer and easier questions than Claude: [With a local model](#with-a-local-model).
- **Claude Code**, signed in with a [Claude plan](#which-claude-plans-work) or set up with an
  [Anthropic API key](#with-an-anthropic-api-key). It is the way we measure Manualyst's citations on real documents.
- **A key of your own, without Claude Code.** New, and not yet tried by us on a live account:
  [With your own key](#with-your-own-key-without-claude-code).

Manualyst has no plan or subscription of its own and no account with any model provider. If you choose Claude, it starts Claude
Code (`claude -p`) for every answer, so whatever Claude Code is signed in with pays for it; a model in LM Studio or Ollama
bills nobody. The app's setup screen looks for all of these and shows what it found. Any one of them is enough.

## Who answers by default

From 0.1.19 Setup asks **Who answers** and shows four ways: a model in LM Studio or Ollama, the key in your environment, a key
you type, and your Claude subscription. It picks none for you. Choose one and press **Use this as my default**, or press **Later**:
importing and searching need no model. After an update Manualyst opens as before, and the question is in **Setup and Checks**.

- **Your default** answers in every project that did not choose for itself. A project's own choice always wins.
- **To change it,** open **Answering and defaults** in Settings, at the Mac. It also holds the effort, an advisor, and
  whether new projects offer web lookup.
- **If your default cannot answer,** Manualyst says so and asks nobody else.
- **A model you pick for a project at the Mac** counts on your phone and for `manualyst ask` too. A pick on the phone counts
  on that phone only.

### How do I keep Claude Code out?

In Settings, under **Answering and defaults**, choose **Never use it** for Claude Code. Manualyst then does not start it for
anything, in any project, until you turn it on. What only Claude Code does is left out, and a project that is set to it asks you to pick
another model.

**Claude Code is off and you did not turn it off?** It is off after the update to 0.1.19 if you finished Setup in 0.1.18 with a
local model and without a signed-in Claude Code. It also goes off when you finish Setup with another way to answer and Claude Code is not installed or is signed out. The app says so.
Settings turns it on, and so does choosing Claude Code in Setup or signing in there.

## Which Claude plans work

Claude's pricing page lists Claude Code in the **Pro**, **Max** and **Ultra** plans, and in Team and
Enterprise seats. It lists no Claude Code in the **free** plan, so a free Claude account cannot run
Manualyst's answers through Claude. A [model in LM Studio or Ollama](#with-a-local-model) needs no Claude account at all. (Read on [claude.com/pricing](https://claude.com/pricing) on 12 December 2026; plans change,
so check there.)

On a plan, an answer counts against that plan's usage limits; nothing is billed per answer. Manualyst's
own measurements were made on a Claude subscription. Team and Enterprise seats sign in to Claude Code
the same way, but the app was not measured on one.

To sign in: install Claude Code, then run `claude auth login` in Terminal, or use **Sign in to Claude**
on the app's setup screen, which opens your browser.

## With an Anthropic API key

Claude Code can also run on an API key, billed by the Anthropic API at its per-token rates instead of a
plan. From 0.1.19 the key reaches it in one way only, however you start Manualyst: through Claude Code's own settings or
sign-in. That is an `ANTHROPIC_API_KEY` in the `env` block of `~/.claude/settings.json`, an `apiKeyHelper` there, or a
Claude Console sign-in from `claude auth login`.

- **A key you export in your shell** is no longer passed on to Claude Code. If Claude Code ran on that key and is signed out
  now, sign in, or let the key answer [without Claude Code](#with-your-own-key-without-claude-code).
- **Up to 0.1.18,** Manualyst passed it on when you started it from Terminal. Claude Code's documentation says that in this
  mode (`-p`) the key is always used when it is present, even when you are signed in to a plan.
- **What changes in the app:** with a key in Claude Code's settings, a helper or any other `env` entry in Claude Code's settings,
  your own chats run without Manualyst's own skill (the guide it reads before walking a document graph),
  because the stricter command line that loads the skill does not load those settings. The row
  "The app's skills" in **Setup and Checks** says when this is the case. Everything else works as on a
  plan.

An API key with Manualyst has not been run live: the app's tests use made-up keys, and we have not tried a
paid answer on a real one. The costs below are what the API would charge.

## With your own key, without Claude Code

**New in 0.1.18, not yet tried by us on a live account.** You can save an API key for Anthropic, for OpenAI, or for
another service with an OpenAI-compatible address. One of its models then answers without Claude Code. The key is kept in
your Mac's keychain. Your question, the chat so far, the project's name and instructions, its documents' titles and the pages the
model reads go to that service, which bills you. The profile and the maintenance log go along to Anthropic, and to any
other service only when you switch that on. Web lookup, and pages and charts, stay with Claude Code.

**From 0.1.19 the key can come from your environment.** If `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` is set, Setup and Settings
say so and offer to use it. Manualyst keeps only the variable's name. It sends the key only to the service's own address,
api.anthropic.com or api.openai.com, and never gives it to Claude Code. If the variable is gone later, Manualyst says so and
uses nothing else in its place. An app opened from the Finder does not get a variable that only your shell sets.
So Setup in the Mac app can ask your login shell whether a key is set, which can take 5 seconds. If you choose that key, Manualyst
starts its own background part through that shell from then on, which reads the shell's startup files at each start. If you choose it
while Manualyst is open, the app says: "Quit Manualyst and open it again to use this key." This works with zsh and bash; with
another shell, type the key instead. We tried it with zsh and a made-up key, so no
question has gone to a service with it yet.

Such a service is separate from Claude Code: it is asked only where you chose it, also with **Never use it**.

We have no measurement of how well such a model answers or cites.

## With a local model

From 0.1.18 you can pick a model in LM Studio or Ollama in the model list, beside Claude Code's models. It searches your
documents with read-only tools, reads pages and cites them, and a page it cites but did not read is marked "not read".
It has no web lookup, makes no pages or charts, and does not look at figures. What runs after an import, such as the suggested questions and the figure descriptions, stays with Claude Code. For that it reads your documents also when a local model answers. If Claude Code is on your Mac and you do not want it used, choose **Never use it** in Settings; Manualyst then does not start it for anything.

[Ask your documents with a model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) has what the model needs, the steps, and six models
measured, failures included. In Terminal it is `manualyst ask --provider lmstudio` or `--provider ollama`, with
`--model`; `manualyst provider list` shows the models.

There is an older way, through Claude Code itself. Claude Code can send its requests to another
server that speaks the Anthropic API, set with `ANTHROPIC_BASE_URL` (and usually `ANTHROPIC_AUTH_TOKEN`). That setting
reaches Claude Code in two ways: exported in the shell that starts the command line,
or in the `env` block of Claude Code's settings for the Mac app. To name the model, set
`MANUALYST_MODELS` (the models a message may pick, any name) and pick it. We have not tried a model this way.

A run with **web lookup** cannot reach such a server on your Mac or your network: it goes through
the web guard, which refuses those addresses.

Two other parts of Manualyst run on local models by design: transcription of recordings and dictation, with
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
large document wait for your go too, with an estimate; if you use Claude Code, a small document's run by themselves after the import, and two switches in a project's settings turn that off. More on each:
[Interactive pages](/docs/interactive-pages), [Document graphs](/docs/document-graphs).

## What leaves your Mac

- With Claude Code, and not a model in LM Studio or Ollama: your question, the project's profile (a set of documents calls it the
  context) and the pages the assistant reads go to the model Claude Code is set up with: Claude, under your own plan or key, or the
  server `ANTHROPIC_BASE_URL` names. The profile goes with every question. The text is sent as it is in
  the document.
- When you pick a model in LM Studio or Ollama, the same things and the chat so far go to that program, at your Mac's own
  address (127.0.0.1), and not to Claude. LM Studio can pass them to a computer you linked with LM Link, and Ollama goes
  online by itself for its updates. [What leaves my Mac](/guides/lm-studio-ollama-rag#what-leaves-my-mac) has the detail.
- After an import, also when another model answers your questions, Claude reads parts of the documents to draft the project's
  questions and profile; for a small document it also describes figures, translates pages that are not in English, names a
  recording's speakers and reads pages for a document graph, if you use those. When a website you crawl has more pages than
  your limit, Claude gets their addresses and titles and picks among them. Without Claude Code on your Mac, or with **Never use it** chosen for it in Settings, none of this runs.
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

A model in LM Studio or Ollama gets the read-only document tools alone. A run with Claude starts Claude Code locked down,
whatever it is signed in with:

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
runs on an Anthropic API key, billed per token. Manualyst itself is free and does not require Claude Code: it needs one of
those only for answers from Claude, and a model in LM Studio or Ollama can answer without.

### Can I use Claude Code with a Pro subscription instead of an API key?

Yes. If you choose Claude over a model in LM Studio or Ollama, Manualyst runs its answers about your PDFs through Claude Code on
your Mac, so a Claude Pro, Max or Ultra plan that Claude Code is signed in with pays for it, and no API key is needed. An answer counts
against the plan's usage limits; nothing is billed per answer. Sign in with `claude auth login`, or with
**Sign in to Claude** on the app's setup screen.

### Can Claude Code read PDFs?

In Manualyst it reads them through the app's own read-only tools, for the one project the question is in:
search the imported documents, read a page by the number printed on it, such as "p. 251", and look at a
figure. A run has no built-in tools, so it never opens or edits a file on your Mac itself, and its
answers cite the pages it read.

### Can the Mac app use an Anthropic API key?

Yes, in two ways, and a paid answer on a key has not been run live in either.

- **Without Claude Code:** save the key in Manualyst or, from 0.1.19, let it use the `ANTHROPIC_API_KEY` of your
  environment. See [With your own key](#with-your-own-key-without-claude-code).
- **Through Claude Code's own settings:** an `ANTHROPIC_API_KEY` in the `env` block of `~/.claude/settings.json`, an
  `apiKeyHelper`, or a Claude Console sign-in. Your chats then run without the app's own skill.

From 0.1.19 Manualyst does not pass a key that your shell exports on to Claude Code.

### How much of my plan does one question use?

Measured on a Claude subscription, API-equivalent: two questions about a research paper came to $0.19 and
$0.20, and the first question about a 31-page paper, which read many pages, $1.21 in 119 seconds. On a plan
these count against its usage limits; with an API key they are what the API bills.

