---
layout: ../../layouts/Doc.astro
title: "Legal document review with page citations"
description: "Legal document review on your Mac with the Legal kind: court papers, contracts and law, answers that cite the page and line, what leaves your Mac, and no legal advice."
---

For legal document review on your Mac, from 0.1.10 a project can be of the kind **Legal**: for court
papers, orders, contracts, statutes, court rules, forms and opinions. It changes how the assistant reads and words things. It does not make it a
lawyer, and **it gives no legal advice**.

## What it changes

The assistant is told to:

- say what kind of paper each document is, and who filed, signed or issued it;
- keep what a paper alleges or asks for apart from what a court ordered or the parties agreed: "the
  declaration states", "the order requires";
- give each date as the document prints it, and say which date it is: signed, filed, served, a
  hearing or a deadline;
- cite the page, as in every project, and then the document's own locator where it has one: the page
  and lines of pleading paper, such as "(3:12-14)", a paragraph, a section, a rule or the item of a
  form. Lawyers call a citation that exact a pinpoint citation;
- say so when the documents do not hold the law you ask about, and not recite it from memory.

The suggested questions and the three buttons of an empty chat are worded for legal papers too. The
guide, for example, is asked to cover who the parties are, what each document asks for, alleges or
orders, and the key dates.

## Choosing it

You need nothing beyond what any project needs. Scanned papers need [Docling](/docs/docling), which
reads the text in the scan.

- **A new project:** choose **New project** in the top bar, add the documents, and set **Kind** to
  **Legal: court papers, contracts, law**, under "A set of documents". If you leave the kind to the
  app, Claude chooses one from the documents, and Legal is one it can choose; without Claude Code, choose it yourself.
- **A project you have:** choose **Settings for** the project in the top bar and change **Kind**
  there. When the documents look like legal papers, the settings offer **Use Legal**.

The change applies to new chats; questions already drafted stay as they are. You can change the kind
back at any time. It needs no **Show advanced options**.

## Checking an answer

Every reference opens its page, so read the page before you rely on a date or a quotation.
[Check sources](/docs/check-sources) under an answer looks up each quoted passage, word for word, on the
page it cites. It does not check whether a statement is right in law.

A [document graph](/docs/document-graphs) of a Legal project maps the parties, terms, obligations,
conditions, amounts and deadlines, each with its page.

## What leaves your Mac

The same as in any project, and court papers often hold names, addresses and other private facts, so it
is worth saying plainly:

- Your question, the project's context and the pages the assistant reads go to Claude with every question, under your own account. The text is sent as it is in the document: names and numbers in it are not masked. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac) they go to that program instead.
- After an import, whichever model answers your questions, Claude reads parts of the documents to draft the project's questions and profile. Without Claude Code on your Mac, or with **Never use it** chosen for it in Settings, this and the next point do not run.
- For a small document Claude also describes figures, translates pages that are not in English, names a
  recording's speakers and, with graphify installed, reads each page for the
  [document graph](/docs/document-graphs), without asking. Two switches in the project's settings turn
  this off: **Describe, translate and name speakers** and **Build a document graph of new documents**.
- The documents themselves stay in your library on your Mac.

If web lookup is offered in the project's settings and you tick it for a message, the assistant is told
to prefer the legislature's and the courts' own sites, and to give the date of what it found.

## What it costs

The kind adds no Claude run of its own. As in any project, if you use Claude Code, the questions Claude answers, the drafts after an import, and
the figure descriptions, translations, speaker names and document graph of a small document use your Claude plan or API key. A large document waits for your go. Claude is not required for questions: a model in LM Studio or Ollama answers them at no charge.

## Limits

- It is not legal advice. The assistant is told not to predict a ruling, say whether a claim will
  succeed, or tell you what to file, sign or argue. Those are for a lawyer.
- These are instructions to a model, not a guarantee. An answer can still miss a paper or misread a
  date.
- When a deadline depends on a date the documents do not give, the assistant is told to say what is
  missing, not to guess. Do not take a deadline from it: check it against the court's papers and the
  official rules.
- Check anything you file against the official sources first.

## Questions

### Does Manualyst give legal advice?

No. The Legal kind changes how the assistant reads and words court papers, contracts and law: it keeps
what a paper alleges apart from what a court ordered, gives each date and cites the page and the
document's own locator. It does not say what the law requires of you.

### Can I use AI to review court documents privately on a Mac?

Partly, and it is worth knowing which part. The documents, their search index and your chats stay in your
library on your Mac, and the Legal kind keeps what a paper alleges apart from what a court ordered. But a model writes the answers, and you choose which. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), a question and its pages go to that program and not to Claude. That program can pass them on: LM Studio to a computer you linked with LM Link. With Claude, more leaves your Mac. With every question, the question, the project's context and the pages the
assistant reads go to Claude under your own plan or key, as they are, and names and numbers in them are not masked. Describing figures or translating pages sends those figures and pages too. After an import, if you use Claude Code (it is set up, and not set to **Never use it** in Settings), Claude also reads parts of the documents, whichever model answers your questions.

### Will Manualyst review a contract for me?

It can help you read one. Put the contract in a Legal project and ask what it says about a term, a date or a
party's obligation: the answer quotes the clause, gives the date as the contract prints it and cites the page
and the section. It does not tell you whether a term is fair or enforceable, or what to sign: that is legal
advice, which it does not give.

### Which AI is best for litigation?

No tool has been shown to be best, and Manualyst has not been measured against legal AI products. What it gives a
person reading their own case papers is an answer they can check: what each paper alleges kept apart from what a
court ordered, each date as printed and which date it is, and the page and lines cited, with Check sources looking
the values and quotes up on those pages.

### Can it cite the page and line of pleading paper?

Yes. It cites the page, as in every project, and then the document's own locator where it has one: the
page and lines of pleading paper, such as "(3:12-14)", a paragraph, a section, a rule or the item of a
form.

## Legal sources, for developers

The app can also read the law itself beside your documents, but only from a legal-sources MCP server
that runs on your own computer. **Manualyst ships no such server and no legal texts**, and nothing in
the app sets one up. The app reads only a server entry named `cafamcode`, with a fixed list of tools,
and what it tells the assistant about them describes California law. Without one there is nothing to
turn on, and you will not see the switch.

With one configured, a project's settings show **Use legal sources**, on by default for a Legal project
and off for every other. In your own chats there:

- the assistant is told to quote a rule of law only from what the server returned, with the date of the
  copy it came from, and never to call it "current law";
- it is told to use the server only for a question about the law itself, and to take a deadline from the
  server's own computation, with its steps, never from a count of its own;
- the chat reaches the server through the app's own relay, which offers a fixed list of reading and
  searching tools;
- when the server cannot start, the answer says that legal sources are unavailable;
- what the server returns goes to Claude like a page the assistant reads.

It was run against one local server of California law, from the source, and not in the signed app. A
local copy is the law as of its date, not as of today.
