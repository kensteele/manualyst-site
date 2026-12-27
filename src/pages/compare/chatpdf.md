---
layout: ../../layouts/Guide.astro
title: "A ChatPDF alternative that cites the printed page: Manualyst and ChatPDF compared"
metaTitle: "ChatPDF alternative that cites the printed page"
description: "A ChatPDF alternative, compared fairly: ChatPDF is free in a browser; Manualyst is a Mac app that cites the printed page and answers through a model in LM Studio or Ollama or your own Claude plan."
section: "Compare"
published: "2026-12-14"
updated: "2026-12-26"
checked: "14 December 2026"
---

Pick ChatPDF if you want to ask a PDF a question in a browser right now, free and without an account. Pick
Manualyst, a ChatPDF alternative that runs on your Mac, if you want answers that cite the
page number printed in your document, a check of their numbers and quotes against that page, and your library kept on
your own computer. A model in LM Studio or Ollama can write its answers, or Claude if you pay for it.

Both work on a Mac. ChatPDF runs in any web browser, and its [PDF AI page](https://www.chatpdf.com/pdf-ai) points
to a free desktop app; its download link answered a Mac browser with a file named "ChatPDF Mac Installer.zip",
which was not installed for this page. Every ChatPDF fact below is from the pages of its maker,
[ChatPDF GmbH](https://chat-pdf.notion.site/ChatPDF-Terms-of-Service-6a422751d9b74ad8893dea50fd970270), read on
14 December 2026 and linked where it is used. This page is not affiliated with ChatPDF.

## How do Manualyst and ChatPDF compare side by side?

The table shows ChatPDF as its pages read on 14 December 2026, and Manualyst as of version %APP_VERSION%.

| Criterion | Manualyst | ChatPDF |
| --- | --- | --- |
| Where it runs | A Mac app (macOS 13 or later, Apple silicon and Intel). Docling, which reads tables, figures and scans, needs Apple silicon. No phone app. | Any web browser, on a desktop, tablet or phone. Its [home page](https://www.chatpdf.com/) also links a desktop app and a mobile app. |
| Where documents are kept | In a library folder on your Mac. Your question, the project's profile and the pages the assistant reads go to the model you choose: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude under your account. | Uploaded to ChatPDF: its [home page](https://www.chatpdf.com/) says "encrypted while stored", with a "SOC2 Type II certified storage provider" it does not name. Its [terms](https://chat-pdf.notion.site/ChatPDF-Terms-of-Service-6a422751d9b74ad8893dea50fd970270) say the services "are hosted in the United States". |
| What a citation names | The page number printed in the document (p. 251, p. iv, p. e878); a tap opens that page. | A [page reference](https://www.chatpdf.com/pdf-summary) you can click to go to that part of the PDF. Its pages do not say whether the number is the printed label or the page's position in the file. |
| File types | PDF, Word, HTML, Markdown and text, photos and screenshots, audio and video files, YouTube links, and a website crawled into one document. Word and HTML need Docling; a crawl needs agent-browser, which Setup and Checks offers. | PDF ([scanned ones](https://www.chatpdf.com/pdf-summary) too), Word, PowerPoint, Markdown and text files, and [YouTube links](https://www.chatpdf.com/youtube). Its [home page](https://www.chatpdf.com/) says "Chat with any file, video or website". |
| Free plan | The app is free, and from 0.1.18 a model you have in LM Studio or Ollama answers at no charge. Answers from Claude are a choice and are not free: they need a paid Claude plan or an API key. | 2 documents a day, with no account, says its [home page](https://www.chatpdf.com/). |
| Paid price | No subscription of its own. Answers run on a model in LM Studio or Ollama, or your own Claude Pro, Max or Ultra plan or an Anthropic API key. | ChatPDF Plus: $13.99 a month, or $8.25 a month on the yearly plan, as shown to a US visitor on 14 December 2026 in the Plus dialog of its [home page](https://www.chatpdf.com/). |
| What checks the answer | Check sources looks up each quote, and each value with a unit, on the page it cites, with plain code and no model. From 0.1.17 a quote it found in an answer is marked on its page when you tap the citation, where its place is sure. | Clickable citations and a side-by-side view, on its [home page](https://www.chatpdf.com/), so you check the page yourself. |
| Model | Your choice: a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) (from 0.1.18), or Claude, through Claude Code on your Mac, which has more functions. | Its [home page](https://www.chatpdf.com/) names "smart dynamic routing for queries between GPT-4o and GPT-4o-mini models". |

## Where is ChatPDF better?

ChatPDF is the better pick when you want an answer in the next minute and pay nothing.

- **Free, without an account.** [ChatPDF's home page](https://www.chatpdf.com/) says its free plan "lets you
  analyze 2 documents every day", and that it "requires no account to get started". Manualyst's answers need a Mac with the memory for a model in LM Studio or Ollama, or a paid Claude plan or an API key.
- **The web and phones.** ChatPDF says "all you need is a web browser", and offers a mobile app to "chat with your
  documents and study flashcards from your phone". Manualyst has no phone app.
- **Folders.** With a free account you "create a folder, add your files", and one chat can compare them. ChatPDF
  Plus lists "50 PDFs/folder".
- **YouTube from a pasted link.** [ChatPDF's YouTube page](https://www.chatpdf.com/youtube) says to "paste a
  YouTube URL", for videos "in any language that has available transcripts or captions", and that answers
  "include clickable timestamps". In Manualyst, transcribing a recording needs the recording tools, installed
  once from the app's Setup and Checks.
- **One clear price.** ChatPDF shows one paid plan, ChatPDF Plus, at the prices in the table.

ChatPDF also makes [flashcards](https://www.chatpdf.com/ai-flashcards) and
[slides](https://www.chatpdf.com/ai-slides) from a PDF.

## Where is Manualyst better?

Manualyst is the better pick when you will act on the answer and want to see the page first: what a paper
found, what a claim covers, which torque.

- **Printed page numbers.** Every answer cites the page number printed in the document, so "p. 251" matches the
  paper copy, and a tap opens that page. ChatPDF's [summary page](https://www.chatpdf.com/pdf-summary) says "page
  numbers are included for easy reference", and its pages do not say which numbering that is.
- **Check sources.** [Check sources](/docs/check-sources) looks up each value and each quoted passage of an answer
  on the page it cites, with plain code and no model. It is a heuristic: a value it cannot place is "not found on
  the cited page", never "wrong".
- **A library on your Mac.** Documents, search index and chats stay in one folder on your Mac; your question,
  the project's profile and the pages the assistant reads [go to Claude](/docs/claude-plan), under your account, or to LM Studio or Ollama if you picked a model there.
- **Recordings.** [Audio and video files](/docs/recordings), not only YouTube links, are transcribed on your Mac
  (Apple silicon, macOS 14 or later), so a video needs no captions. ChatPDF's list of file types names no audio
  or video files.
- **No subscription of its own.** A model in LM Studio or Ollama answers with no plan at all, and a Claude Pro, Max or
  Ultra plan you already have covers its answers too, within that plan's usage limits.

The other side of that: Manualyst needs a Mac, and enough memory for a model in LM Studio or Ollama, or a paid Claude
plan or an API key. Nothing answers until you have set one of them up.
[How Manualyst works](/how-it-works) has the detail.

## What does each one say about your documents?

With either one, text from your documents leaves your computer. ChatPDF stores what you upload: its home page says
documents "remain encrypted while stored" and that you can "delete your documents at any time", and its
[terms](https://chat-pdf.notion.site/ChatPDF-Terms-of-Service-6a422751d9b74ad8893dea50fd970270) say the services
are hosted in the United States. Its
[privacy policy](https://chat-pdf.notion.site/ChatPDF-Privacy-Policy-45fa3cf8bac8483896eb09b108f0c0f2), last
updated January 05, 2023, lists names, billing addresses and email addresses among what it collects and does not
mention uploaded documents. So the pages read here give no period for how long a document is kept, and no
statement on model training.

Manualyst keeps the library on your Mac and sends the pages the assistant reads to Claude, or to LM Studio or Ollama if you picked a model there, to write each answer.

## Questions

### Is there a ChatPDF alternative for Mac?

Yes, if what you want is the page behind the answer. Manualyst is a Mac app (macOS 13 or later, Apple silicon and
Intel) that answers questions about the documents you import and cites the page number printed in them, through a model in LM Studio or Ollama or your own Claude plan. ChatPDF itself also works on a Mac, in a browser, so the choice is between a free web
service and an app that keeps your library on your Mac.

### Is ChatPDF free?

Yes, within limits. ChatPDF's home page says its free plan "lets you analyze 2 documents every day" and that it
"requires no account to get started"; a free account adds saved history and chats across several documents. Its
pages give no number for the free plan's other daily limits. ChatPDF Plus, the paid plan, lists unlimited PDFs and
questions.

### How much does ChatPDF Plus cost?

ChatPDF Plus was $13.99 a month billed monthly, or $8.25 a month on the yearly plan, as shown to a US visitor on
14 December 2026 in the Plus dialog of ChatPDF's home page. Another country, a sign-up or a discount code may show
a different price, so check there. The dialog lists "Unlimited PDFs", "Unlimited questions", "2,000 pages/PDF",
"50 PDFs/folder" and a "High quality model".

### Does ChatPDF cite page numbers?

Yes. ChatPDF's summary page says "page numbers are included for easy reference" and that a click on a reference
goes to that part of the PDF. Its pages do not say whether the number is the label printed on the page, such as
"iv" or "251", or the page's position in the file. Manualyst cites the printed label, so a reference matches the
paper copy.

### Is Manualyst free?

Yes, and so are its answers with a model in LM Studio or Ollama; answers from Claude are not. Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code. The
app is a free download, with no account. Manualyst has no subscription of its own.
[What each setup takes](/docs/claude-plan).
