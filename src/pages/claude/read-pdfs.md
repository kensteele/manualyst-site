---
layout: ../../layouts/Guide.astro
title: "Can Claude read PDFs? The Claude PDF skill, Claude Code, and a Mac app that does it for you"
metaTitle: "Can Claude read PDFs? Limits and the PDF skill"
description: "Yes, Claude reads PDFs: text and visuals up to 100 pages in claude.ai, text only up to 1,000. What the Claude PDF skill and Claude Code add, with sources."
section: "Claude"
published: "2026-12-14"
updated: "2026-12-26"
checked: "14 December 2026"
---

Yes, Claude can read PDFs. In claude.ai it reads the text and the visual elements of a PDF of 100 pages or
fewer, and the text only from 101 to 1,000 pages. The Claude PDF skill works on PDF files with code, though
Anthropic's pages describe its scope differently, and Claude Code reads PDF files on your own disk.

Everything about Claude below is from Anthropic's own pages, read on 14 December 2026 and linked where each
fact is used. Limits change, so check the linked page before you plan around a number.

| Where | How Claude reads a PDF | Limits Anthropic states |
| --- | --- | --- |
| claude.ai and the apps | Text and visual elements up to 100 pages; text only from 101 to 1,000 | 1,000 pages a PDF |
| The Claude API | Each page as an image, with the page's extracted text | 600 pages a request (100 when the context window is under 1M tokens); 128 MB a request |
| Claude Code | Its Read tool: a short PDF whole, a longer one in page ranges | Ranges of up to 20 pages at a time |
| Manualyst | Imports the PDF on your Mac; Claude Code, or a model in LM Studio or Ollama, reads its pages through read-only tools | With Claude, your Claude plan's usage limits |

## Can Claude read PDFs in claude.ai?

Yes. PDF is the first document type in Anthropic's
[upload article](https://support.claude.com/en/articles/8241126-upload-files-to-claude), and how much Claude
sees depends on the length: "Claude analyzes both text and visual elements (like images, charts, and graphics)
in PDFs of 100 pages or fewer." Then: "For PDFs from 101 to 1000 pages, Claude processes text only and doesn't
analyze visual elements."

Past 1,000 pages the upload is refused: "You can't upload PDFs over 1000 pages. If you try, you'll see an
"Uploaded file is too large" error." For large documents the same article suggests "dividing them into
smaller sections to stay within limits."

One detail matters when you ask about a page. The article says: "When referring to specific pages, use the PDF
page numbers as shown in your PDF viewer, not the page numbers printed on the document itself." In a manual
with a roman-numbered front section, those two numbers differ.

## How does the Claude API read a PDF?

Page by page, as a picture and as text. Anthropic's
[PDF support page](https://platform.claude.com/docs/en/build-with-claude/pdf-support) says "The system converts
each page of the document into an image" and "extracts the text from each page and provides it alongside that
page's image." That is why "You can ask Claude about any text, pictures, charts, and tables in PDFs you
provide."

The page gives the limits as a table: at most 600 pages a request, or 100 when the request's context window is
under 1M tokens, and a request of at most 128 MB on Anthropic's own API. The PDF must be a standard one, with
no password or encryption. Text typically costs 1,500 to 3,000 tokens a page, and "Dense PDFs (many small-font
pages, complex tables, or heavy graphics) can fill the context window before reaching the page limit."

## What is the Claude PDF skill?

It is Anthropic's packaged set of instructions and scripts for working on PDF files with code. Anthropic
[defines skills](https://support.claude.com/en/articles/12512176-what-are-skills) as "folders of instructions,
scripts, and resources that Claude loads dynamically to improve performance on specialized tasks." The pdf
skill is open source, and
[its own file](https://github.com/anthropics/skills/blob/main/skills/pdf/SKILL.md) says to use it for "reading
or extracting text/tables from PDFs, combining or merging multiple PDFs into one, splitting PDFs apart,
rotating pages, adding watermarks, creating new PDFs, filling PDF forms, encrypting/decrypting PDFs, extracting
images, and OCR on scanned PDFs to make them searchable."

Anthropic's pages describe it differently in three places, and this article does not pick one:

- **What it covers.** The skill file lists reading, merging, forms and OCR. The
  [platform docs](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) describe the
  pre-built skill as "PDF (pdf): Generate formatted PDF documents and reports".
- **Which plans have it.** The same Help Center article says "Skills are available for users on Free, Pro, Max, Ultra,
  Team, and Enterprise plans" and that this "requires code execution to be enabled." The
  [skills repository](https://github.com/anthropics/skills) says "These example skills are all already
  available to paid plans in Claude.ai."
- **How close the published file is to the product.** The repository warns that "the implementations and
  behaviors you receive from Claude may differ from what is shown in these skills."

You do not have to call the skill by name. The Help Center says: "Anthropic skills are available to all users and Claude
invokes them automatically when relevant."

## Can Claude Code read PDFs?

Yes, with its built-in Read tool. Anthropic's
[tools reference](https://code.claude.com/docs/en/tools-reference) says: "Claude reads short .pdf files whole.
For PDFs longer than 10 pages, it reads in ranges with a pages parameter, such as "1-5", up to 20 pages at a
time." Page ranges need poppler: "Page-range reads render pages with pdftoppm from poppler-utils", and without
it "a page-range read fails". On a Mac, Anthropic gives this command:

```bash
brew install poppler
```

Whether the pdf skill works in Claude Code is the second place Anthropic's pages differ. The platform docs say
"The pre-built document Skills (PowerPoint, Excel, Word, PDF) are not available in Claude Code". The skills
repository gives two commands, typed inside Claude Code, that install the document skills as a plugin:

```
/plugin marketplace add anthropics/skills
/plugin install document-skills@anthropic-agent-skills
```

Both can be true, not built in but installable. No Anthropic page read for this article says so in one place.

## How does Manualyst read PDFs with Claude?

Manualyst is a free Mac app that does the reading set-up for you. You import PDFs into a library on your Mac,
and you choose who reads them: Claude, or a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag). With Claude, each
question starts Claude Code with its built-in tools off. Claude Code gets
[read-only tools](/how-it-works) instead: search the project's documents, read a page, look at a figure. It
reads the pages before it answers and cites them.

Three things differ from handing a PDF to a chat:

1. **The printed page is the page.** A reference such as "p. 251" or "p. iv" means the label printed in the
   document, not the sheet's place in the file. A tap opens that page.
   [Which page a reference means](/docs/manuals).
2. **The PDF is imported once.** With [Docling](/docs/docling), on an Apple silicon Mac, tables come out as rows
   and figures are cut out. Scanned pages are read with OCR on Apple silicon with macOS 14 or later; on macOS 13
   or an Intel Mac [a scanned PDF can fail to import](/docs/docling#scanned-pages). If you use Claude Code, Claude then describes the figures, so search finds them; those figures go to Claude for that, whichever model answers.
3. **The answer can be checked.** When you press [Check sources](/docs/check-sources), it looks up the answer's
   quotes, and its values with a unit, on the pages they cite, and lists what it did not find there.

The question, the project's profile and the pages the assistant reads go to Claude under your own account. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac) they go to that program instead.
Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.
[Installing Claude Code on a Mac](/claude/install-claude-code-mac) covers the part for Claude, and Manualyst
%APP_VERSION% is on [the download page](/download/mac).

## Questions

### Is there a Mac app that uses Claude Code to answer questions from my documents?

Manualyst is one. It is a free Mac app: you import PDFs, Word files, web pages or recordings into a project, and
each question starts Claude Code, which searches that project through read-only tools and answers with the printed
page cited. For that, Claude Code has to be installed and signed in on the same Mac, and Manualyst's setup screen
checks both. Manualyst does not require it: from 0.1.18 a model in LM Studio or Ollama can answer without Claude Code.

### Can I chat with PDFs on my Claude subscription, without an API key?

Yes, in two ways. Claude's own apps read a PDF you upload to a chat. In Manualyst, if you choose Claude, the answers run through
Claude Code signed in with a Claude Pro, Max or Ultra plan, so no API key is needed, and each answer counts toward that
plan's usage limits. Claude's free plan does not include Claude Code; a model in LM Studio or Ollama answers with no plan at all.

### Can Claude read images and charts in a PDF?

Yes, in a PDF of 100 pages or fewer. Anthropic's upload article says Claude analyzes "both text and visual
elements (like images, charts, and graphics)" at that length, and processes text only from 101 to 1,000 pages.
On the API, every page is sent as an image together with its extracted text, so charts and diagrams can be
asked about there too, within the request's page limit.

### Is the Claude PDF skill free?

Anthropic's pages differ. Its Help Center says skills are available on the Free plan as well as the paid ones,
with code execution turned on. Its skills repository says the example skills are available to paid plans in
claude.ai. The skill's files themselves are open source under the Apache 2.0 licence, in Anthropic's skills
repository on GitHub, so you can read what the skill does before you rely on it.

### Does Claude cite the page number printed in my PDF?

In claude.ai, Anthropic says to refer to pages by the numbers your PDF viewer shows, not the numbers printed on
the document. Manualyst works the other way round: it keeps the page labels printed in the PDF at import, so
an answer's "p. 251" is the page printed 251, and a page with no printed number is cited by its place in the
file.
