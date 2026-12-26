---
title: "0.1.18: answers from a model in LM Studio or Ollama"
description: "From the 0.1.18 release a model in LM Studio or Ollama can answer from your documents and cite the page. What it cannot do, what goes where, and six models measured."
pubDate: 2026-12-26
tags: ["Releases"]
draft: true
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

Open the model list beside the message box and pick a model under LM Studio or Ollama. It has to be made for tool use
and fit in your Mac's memory. A model that cannot read documents is listed with the reason.

The model gets read-only tools for the one project: it searches, reads pages and cites them.
[Check sources](/docs/check-sources) works under its answers as before.

**What it cannot do:** look things up on the web, make pages and charts, look at figures, read files attached to a message, or
use code and the document graph. After an import, the suggested questions, the profile, figure descriptions,
translations and speakers' names still come from Claude.

[How to set it up](/guides/lm-studio-ollama-rag) has the steps.

## A page that was not read says so

A model often names a page that it saw only in a search result. When one in LM Studio or Ollama does, Manualyst sends the
answer back once, to read that page or leave it out. What is still unread is marked, such as "[p. 251, not read]", and is
not a link.

"Read" means the page was in front of the model, not that the sentence is right. Open the page before you rely on it.

## Six models, measured

We gave six models up to 14 questions about two short made-up documents, on one Mac with an M3 Max and 128 GB, on
25 December 2026. After every answer was read, three had 14 of 14 right, one had 12, one had 10, and one could not
start. The documents were easy, and real ones are harder. [The table](/guides/lm-studio-ollama-rag#which-models-did-we-measure)
has each model with its size, its seconds and what went wrong.

In the finished app: &lt;N4&gt;.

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
each answer stands the model that wrote it. Manualyst starts on &lt;N3&gt;.

## Compared with 0.1.17

Answers through Claude Code, before release: in our citation test &lt;N1&gt; answers passed, and of twenty questions asked
of both versions, &lt;N2&gt;.

## Fixed

- When you opened another chat while an attachment was still uploading, the message was not sent, and its text appeared
  in the other chat. Now it stays in the chat you sent it from.
- `manualyst chats check` could print the first part of a serial number that it should hide, where it shortened a long
  quote. The number is now hidden before the quote is shortened.

## Known limits

- One model in LM Studio or Ollama answers at a time. A second question is refused until the first is answered.
- The first question to a model waits while it loads. In our measurement that took from 1 to 47 seconds.
- LM Studio's **Require Authentication** has to be off: Manualyst cannot send a token yet.
- Manualyst cannot tell which models in LM Studio belong to a computer linked with LM Link.

[What's new](/whats-new) has every release in short.
