---
title: "0.1.18: answers from a model in LM Studio or Ollama"
description: "From the 0.1.18 release a model in LM Studio or Ollama can answer from your documents and cite the page. What it cannot do, what goes where, and six models measured."
pubDate: 2026-12-26
tags: ["Releases"]
draft: false
ogAlt: "0.1.18: answers from a model in LM Studio or Ollama"
---

From the 0.1.18 release you can choose who answers. Claude Code stays the first choice and the one whose citations we
measure on real documents. Beside it, a model you have in LM Studio or Ollama can now read your documents and answer
with the page cited.

In the app, choose **Check for Updates...**, then **Download and Install**. From 0.1.16 no account is needed; on
0.1.11 to 0.1.15, sign in to your Manualyst account first. Or download it from the
[download page](/download/mac). If you have 0.1.10 or earlier, the app cannot find this update, so download it
once and replace the app. Your library and chats are kept.

## A model in LM Studio or Ollama

Open the chip under the message box, press **Model**, and pick one under LM Studio or Ollama. It has to be made for tool use
and fit in your Mac's memory. A model that cannot read documents is listed apart, with the
reason.

The model gets read-only tools for the one project: it searches, reads pages and cites them.
[Check sources](/docs/check-sources) works under its answers as before.

**What it cannot do:** look things up on the web, make pages and charts, look at figures, read files attached to a message, or
use code and the document graph. After an import, the suggested questions, the profile, figure descriptions,
translations and speakers' names still come from Claude.

Manualyst loads the model into LM Studio when it is not loaded yet, and takes out only what it loaded: at once when you
quit, after 30 minutes without a question, or when you ask another model. A model in Ollama stays until 30 minutes have
passed without a question, also after you quit.

[How to set it up](/guides/lm-studio-ollama-rag) has the steps.

## Setup without Claude Code

One way to answer is enough: Claude Code, a running LM Studio or Ollama with a model made for tool use, or a service that
you have a key for. Setup says what is left out without Claude Code.

## A page that was not read says so

A model often names a page that it saw only in a search result. When one in LM Studio or Ollama does, Manualyst sends the
answer back once, to read that page or leave it out. What is still unread is marked, such as "[p. 251, not read]", and is
not a link.

"Read" means the page was in front of the model, not that the sentence is right. Open the page before you rely on it.

## Six models, measured

We asked five models the same 14 questions, once each, about two short made-up documents, on one Mac with an M3 Max and
128 GB, on 25 December 2026. After every answer was read, three had all 14 right, one had 12 and one had 10. A sixth, Muse
Glimmer 1.5, was asked three of them and failed at each. The documents were easy, and real ones are harder. [The table](/guides/lm-studio-ollama-rag#which-models-did-we-measure)
has each model with its size, its seconds and what went wrong.

That was a test program with Manualyst's own search and page tools. Through the app's own server, on the
finished code, we asked six of the questions, once each, three on Inkling 2 Mini and three on gpt-oss 20B: all six right,
with the right page.

In the signed app, as you download it, we asked about the same handbook again: three questions on Inkling 2 Mini
in LM Studio and five on gpt-oss 20B in Ollama. All eight answers were right. Two of gpt-oss's, in a chat that Claude had
begun, named the page in a form of its own, so it stayed plain text there and was no link.

## What goes where

With a model in LM Studio or Ollama, your question, the chat so far, the project's profile and instructions and the
pages it reads go to that program on your Mac, and not to Claude. The program can do more with them than we can see. If
you use LM Link, LM Studio may pass them to your linked computer. Ollama goes online by itself to look for its updates.
[What leaves my Mac](/guides/lm-studio-ollama-rag#what-leaves-my-mac) has the detail.

## Your own API key

New, not yet tried by us on a live account: you can save a key for Anthropic, for OpenAI, or for another service with an
OpenAI-compatible address, and one of its models answers without Claude Code. Your question, the chat so far and the
pages it reads go to that service, which bills you. The key is kept in your Mac's keychain.
[With your own key](/docs/claude-plan#with-your-own-key-without-claude-code) has the rest.

## Model names from Claude Code

The model list now asks the Claude Code on your Mac which models it has, so a new model shows up under its own name. Under
each answer stands the model that wrote it.

Where you have picked none, Manualyst starts on Opus 5.5 at high effort. You can pick Opus 5.6. Asked our twenty questions
once each on 0.1.18, Opus 5.6 cited every page we had noted as needed in 20 of 20 answers, but its answers held about a
third fewer values and quotes that can be checked than Opus 5.5's. So the start stays where it was.

In Terminal, `manualyst ask` with neither `--model` nor `--effort` now starts on the same model as the app, no longer on
the one in your Claude Code settings. [Command line](/docs/cli#what-an-ask-starts-on) says how to go back.

## Compared with 0.1.17

We ran both versions before release, with the tested Docling. The answers are Claude's: Claude Code 2.1.358 with Opus 5.5 at
high effort, without Manualyst's skills and without the web.

- **Page text:** the same on all 965 pages of seven test documents.
- **Twenty questions, asked once of each version:** 0.1.18 cited every page we had noted as needed in 19 of 20 answers,
  0.1.17 in all 20. Neither cited a page that does not exist. With one answer a question, so small a difference can be chance.
- **Our citation test, ten other questions asked twice of 0.1.18 alone:** 20 of 20 answers passed.

## Fixed

- When you opened another chat while an attachment was still uploading, the message was not sent, and its text appeared
  in the other chat. Now it goes to the chat you sent it from. If it cannot be sent, its text and files wait in that chat's message
  box.
- `manualyst chats check`, `chats search`, `chats artifacts`, `costs` and `service` could show part of a serial number that
  they should hide, where they shortened a text. It is now hidden first.

## Known limits

- We have not measured models in LM Studio or Ollama on real documents. Check their answers against the page.
- One model in LM Studio or Ollama answers at a time. A second question is refused until the first is answered.
- The first question to a model waits while it loads. In our measurement that took from 1 to 47 seconds.
- LM Studio's **Require Authentication** has to be off: Manualyst cannot send a token.
- A model whose prompt template LM Studio cannot use, such as our copy of Muse Glimmer 1.5, looks ready in the list and
  fails at every question.
- In a project with several documents, a page number beside a document's name can become a link to that document, also
  where the sentence sets it aside in unusual words.
- If you go back to 0.1.17, it opens these chats, but shows every answer as Claude's.
- Manualyst cannot tell which models in LM Studio belong to a computer linked with LM Link.

[What's new](/whats-new) has every release in short.
