---
layout: ../../layouts/Guide.astro
title: "Ask your documents with a model in LM Studio or Ollama"
metaTitle: "LM Studio and Ollama RAG with page citations"
description: "Question your own PDFs with a model in LM Studio or Ollama: what the model needs, the steps, what is missing, and six models measured, failures included."
section: "Guides"
published: "2026-12-26"
updated: "2026-12-26"
---

To question your own documents with a model in LM Studio or Ollama, you need three things: a model that can use tools,
enough memory for it, and a program that searches the documents and hands the model their pages. From 0.1.18 Manualyst
can be that program. The model reads the pages, the answer cites the page number printed on them, and a page it cites
but did not read is marked "not read". You need no Claude plan and no API key for that.

## What is RAG with LM Studio or Ollama?

RAG is short for retrieval-augmented generation: look up first, then write. A language model does not know your
documents, and a long document does not fit in its working memory. So a program finds the parts that matter and puts
them in front of the model, which writes the answer from them.

LM Studio and Ollama run the model. The looking up is a separate job, and there are two common ways to do it:

- **The program picks the parts.** It cuts the documents into pieces, finds those nearest to your question and sends
  them along. LM Studio's own [chat with documents](https://lmstudio.ai/docs/app/basics/rag) takes .docx, .pdf and .txt
  files; a short one goes to the model whole.
- **The model looks things up itself.** It gets tools, such as "search" and "read page", and calls them until it has
  what it needs. This is how Manualyst works. It asks more of the model, and it leaves a record of the pages the model
  opened.

## What does the model need?

**It must be made for tool use.** Without that it cannot look anything up. LM Studio marks such models with a
[hammer badge](https://lmstudio.ai/docs/developer/openai-compat/tools), and Ollama's library has a
[list of models with tools](https://ollama.com/search?c=tools). Manualyst reads what the two programs say about each
model: one without tool use is listed apart, with the reason, and cannot be picked.

**It must fit in memory.** A model takes about the size of its file, and more while it works. Manualyst does not offer
a model larger than three quarters of the Mac's memory. On a Mac with 16 GB that is about 13 GB, and every model in the
table below is larger.

**It needs room for the pages.** That room is called the context, counted in tokens. Ollama's
[default is 4,096 tokens](https://docs.ollama.com/faq), too little for the instructions and a few pages. Manualyst asks
for about 32,768 when it loads a model, and refuses one that is loaded with less than 16,384. In a long chat the oldest
messages are left out, and the answer says so.

**The Mac must run the program.** LM Studio needs [Apple silicon and macOS 14 or later](https://lmstudio.ai/docs/app/system-requirements).
Ollama needs [macOS 14 or later](https://docs.ollama.com/macos), and on an Intel Mac it works without the graphics chip.

## How do I set it up?

1. **Install [LM Studio](https://lmstudio.ai/download) or [Ollama](https://ollama.com/download/mac).** One is enough.
2. **Download a model that can use tools.** In LM Studio, use its **Discover** tab. For Ollama, type
   `ollama pull gpt-oss:20b` in Terminal, for example. The models measured below are files of 14 to 32 GB.
3. **In LM Studio, start its server:** the **Developer** tab, then **Start server**, or `lms server start` in Terminal. Leave
   **Require Authentication** off in its server settings: Manualyst cannot send a token. Ollama answers as soon as it runs.
4. **[Install Manualyst](/docs/install-mac)** and open it. From 0.1.19 Setup asks **Who answers**: choose the box for LM Studio
   or Ollama and a model, and press **Use this as my default**. If Claude Code is signed in on this Mac, a tick keeps it for
   what only it does, such as figure descriptions; take the tick away if you do not want that. If Claude Code is not installed or not
   signed in, Manualyst does not start it. You can change all of this in Settings.
5. **Pick the model** in a project, if you want another one there. Open the chip under the message box, press **Model**, and choose
   one under LM Studio or Ollama. The project keeps the choice. A line under the box says who answers and where the question goes.
6. **Import your documents, and ask.** The first question waits while the model loads into memory; in our measurement that took from 1 to 47
   seconds. Manualyst shows the seconds meanwhile.

From Terminal, `manualyst provider list` shows which models can answer and which cannot, with the reason. Then:

```
manualyst ask --provider ollama --model gpt-oss:20b "What did the 2024 survey find?"
```

### When is the memory free again?

- **LM Studio:** at once when you quit Manualyst, after 30 minutes without a question, or when you ask another model.
- **Ollama:** after 30 minutes without a question, also when you have quit Manualyst.
- **A model you loaded yourself** is used as it is. Manualyst does not unload it.

## What does Manualyst do with the answer?

It gives the model read-only tools for one project: list the documents, show a document's sections, search, find exact
words, read pages, and read the project's profile and maintenance log. Then it holds the answer to what was read:

- **A citation of a page the model read is a link.** It uses the page number printed in the document, and a tap opens
  the page.
- **A citation of a page it did not read is not.** Four of the six models we measured did this at times: they cited a
  page they had seen only as a search result.
  Manualyst sends such an answer back once, with the names of those pages. What is still unread after that is marked,
  such as "[p. 251, not read]".
- **[Check sources](/docs/check-sources)** works under these answers too. It looks up quotes, and values with a unit, on
  the pages they cite, with plain code and no model. It runs when you press it. A page that is marked "not read" is named there and not checked.

"Read" means that the page was in front of the model. It does not mean that the sentence is right. In our measurement
a model added a sentence that its page does not hold to an otherwise right answer. Open the page before you rely on it.

## What is not available with these models?

| Part of Manualyst | With a model in LM Studio or Ollama |
| --- | --- |
| Questions and answers with page citations, Check sources | Yes |
| Web lookup | Only with Claude Code |
| Quick Cards, guides, explainers and charts | Only with Claude Code |
| Looking at a figure, or showing one in an answer | Only with Claude Code; search still finds the description Claude wrote of it |
| Files attached to a message, code, the document graph | Only with Claude Code |
| After an import: suggested questions, the profile, figure descriptions, translation, speakers' names | Only with Claude Code |
| Two of these answers at the same time | No, one at a time |

Import itself, page search and transcription are ordinary programs on your Mac and need no Claude.

## Which models did we measure?

We gave six models the same questions, one try each, on 25 December 2026: 14 to five of them, and three to one that
failed at once. All ran on one Mac: a MacBook Pro with an
M3 Max and 128 GB of memory, macOS 26, with LM Studio 0.4.31 and Ollama 0.40.24. The order is by program and name. It is
not a ranking.

| Model | Right, after reading | Right, strict count | Seconds: median (range) | File size | Program and format |
| --- | --- | --- | --- | --- | --- |
| Inkling 2 Mini 26.4B | 14 of 14 | 13 of 14 | 13 (6 to 60) | 18.1 GB | LM Studio, MLX NVFP4 |
| Muse Glimmer 1.5 30B | 0 of 3 | 0 of 3 | failed at once | 17.4 GB | LM Studio, MLX 4 bit |
| Qwen3.8 27B | 14 of 14 | 14 of 14 | 101 (37 to 437) | 29.5 GB | LM Studio, MLX 8 bit |
| Qwen4 35B A3B | 12 of 14 | 12 of 14 | 11 (4 to 27) | 32.1 GB | LM Studio, MLX 4 bit |
| gpt-oss 20B | 14 of 14 | 13 of 14 | 9 (4 to 25) | 13.8 GB | Ollama, MXFP4 |
| qwen3:30b-a3b | 10 of 14 | 9 of 14 | 30 (18 to 52) | 18.6 GB | Ollama, Q4_K_M |

"Right" means that the needed page was read and cited and the value was right, or that the model said the documents do
not hold the answer. A script counted first, by strict rules; then every answer was read. One slow answer of Qwen4's is not in its seconds,
because two runs overlapped.

**What went wrong:**

- **Muse Glimmer 1.5** answered nothing. LM Studio could not use the prompt template that came with that copy. In
  Manualyst's list such a model still looks ready, and every question to it fails.
- **qwen3:30b-a3b** cited pages it had not read in 13 of its 14 first drafts. Twice it said that the documents do not
  give a value that they do give, and it took one wrong value from a page it had not read.
- **Qwen4 35B A3B** gave two right values with no usable page. In one of the two, every page it asked for failed to open,
  because it left out which document it meant. In one more pass our test program filled that in, as the app now does, and
  it had 14 of 14.
  Five of the questions were asked three times in all, without that help: 12 of 15 were right.
- **gpt-oss 20B** put an invented sentence into two of its 14 answers.
- **Inkling 2 Mini** lost one answer to the strict count, over a page label that Manualyst's own reader misread. Of the
  same five questions, asked three times in all, 15 of 15 were right.

**Through the app's own server,** on the finished code, we asked six of these questions on 26 December 2026, once each: three
on Inkling 2 Mini and three on gpt-oss 20B. All six answers were right, with the right page cited, in 6 to 15 seconds.

**How far this goes.** The documents were two short made-up PDFs, 92 pages in all, with about 1,200 characters a page
and clean text. Real papers and scans are harder, and we have not measured these models on them. The questions went
through a test program that used Manualyst's own search and page tools, not the app itself. Other
work ran on the same Mac, so the seconds are rough. This shows which models failed an easy test, not how good the others
are on your documents. Claude Code is still the way that Manualyst's citations are measured on real documents before a
release.

## What leaves my Mac?

Your question, the chat so far, the project's profile and instructions, and the pages the model reads go to LM Studio or
Ollama at 127.0.0.1, which is your Mac's own address. They do not go to Claude or to us. What the program does next is
up to that program:

- **LM Studio can pass a question to another computer.** With [LM Link](https://lmstudio.ai/docs/lmlink) it uses models on
  other devices of yours "as if they were local", over an encrypted connection. Its list does not tell Manualyst which
  models are linked. If you want answers from this Mac alone, do not use LM Link.
- **Ollama goes online by itself.** It [downloads its own updates](https://docs.ollama.com/faq), and on our Mac it looked
  for one every hour. It can also run some models on its own servers; Manualyst does not offer those.
- **LM Studio looks for updates too,** when you open it.

Drafts, figure descriptions, translations and document graphs are made by Claude Code alone, whoever answers your
questions; without Claude Code, or with **Never use it** chosen for it in Settings, they are left out. If you use it, parts of your documents go to Claude for them after an import. [Your Claude plan, an API key or a local model](/docs/claude-plan#what-leaves-your-mac) has that list.

## Questions

### Do I still need Claude Code?

No. Claude is not required to finish Setup, or to ask questions with a model in LM Studio or Ollama. You need it only for the rows marked "Only with Claude Code" above,
and it is the way we measure Manualyst's citations on real documents. It takes a paid Claude plan or an Anthropic API
key ([what each setup takes](/docs/claude-plan)).

### Is this a local version of NotebookLM?

In part. Your library is a folder on your Mac, and a model in LM Studio or Ollama can answer from it with the page cited.
There are no audio or video overviews. For tools built around such models from the start, see
[Gemini Notebook and NotebookLM alternatives](/blog/notebooklm-alternatives-mac).

### Which model should I use?

One that is made for tool use and fits in your Mac's memory. The table shows what we measured, on easy documents. Ask it
three questions whose answers you know, open the cited pages, and judge for yourself.

### Can I use it without an internet connection?

We do not promise that. We have not tested an import, a question and a check with the network switched off, and both
programs contact the internet for their own updates.

### Why does an answer say "not read"?

The model named a page that it never opened, often one it saw in the search results. The page may still be the right one.
Open it, or ask again and tell the model to read that page.
