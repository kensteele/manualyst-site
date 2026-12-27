---
layout: ../../layouts/Guide.astro
title: "Claude file upload limits, and reading a whole library past them"
metaTitle: "Claude upload limits: files, PDFs, projects"
description: "Claude's file upload limits: 20 files per chat, 1,000 pages per PDF, 500MB or 30MB per file, 2,000 files per classic project. Each from Anthropic's own pages."
section: "Claude"
published: "2026-12-14"
updated: "2026-12-26"
checked: "25 December 2026"
---

Yes, Claude has upload limits. Anthropic's upload article allows up to 20 files per chat, PDFs of up to 1,000
pages and images of up to 8000x8000 pixels. For file size, two Anthropic pages differ: one says 500MB per
file, the other 30MB. A file in a project's knowledge can be 30MB.

The numbers are from Anthropic's own pages, read on 25 December 2026: mainly its
[upload article](https://support.claude.com/en/articles/8241126-upload-files-to-claude) and its
[file creation article](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude).
Anthropic can change them, so check the linked page before you rely on one.

## Does Claude have an upload limit?

Yes, several. This is each limit as Anthropic states it for claude.ai and its apps:

| Limit | What Anthropic states | Where |
| --- | --- | --- |
| Files in one chat | Up to 20 | Upload article |
| Size of one file in a chat | 500MB, or 30MB | Upload article; file creation article (see below) |
| Pages in a PDF | 1,000; visual elements read up to 100 pages | Upload article |
| Image dimensions | Up to 8000x8000 pixels | Upload article |
| Size of one file in a classic project | 30MB | Upload article |
| Files in a classic project | Up to 2,000 stored files and 10GB, within a content limit | Upload article |

## What is the Claude file upload limit in megabytes?

Anthropic's pages give two numbers. The upload article says: "File size: 500MB per file. If your Enterprise
organization checks file uploads, your limit may be 30MB or lower." The file creation article says: "The
maximum file size is 30MB per file for both uploads and downloads."

The pages do not say how the two fit together, so this article gives both and picks neither. For files you
attach to send to a connected app,
[a third page](https://support.claude.com/en/articles/18534325-send-files-to-connected-apps-and-save-files-from-them)
gives 400MB each, and 30MB on the Free plan. If a file between
30MB and 500MB matters to you, try it before you plan around it.

The second article adds one case for big PDFs when code execution and file creation are on: "For PDFs larger
than 30MB, Claude can process them through its computing environment without loading them into the context
window."

## How many files can I upload to Claude?

Up to 20 files per chat, according to the upload article: "Number of files: Up to 20 files per chat". Images
have a per-turn number of their own: Anthropic's
[vision page](https://platform.claude.com/docs/en/build-with-claude/vision) gives "20 for each turn on
claude.ai."

Size counts toward your plan's usage as well as toward the upload limit. Anthropic's
[pricing page](https://claude.com/pricing) says: "How fast you reach a limit depends on the model you use, how
long your chats are, and how large your files are." Its
[usage article](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work) gives
paid plans two limits: a session limit that resets every five hours, and a weekly one.

## What is the Claude PDF limit?

1,000 pages a PDF in claude.ai: "Number of pages: PDFs are limited to 1000 pages". Up to 100 pages, Claude
reads the text and the visual elements such as charts; from 101 to 1,000 pages it "processes text only and
doesn't analyze visual elements." A longer PDF is refused with an "Uploaded file is too large" error.

The API has its own limits, on Anthropic's
[PDF support page](https://platform.claude.com/docs/en/build-with-claude/pdf-support): at most 600 pages a
request, or 100 when the request's context window is under 1M tokens, and 128 MB a request on Anthropic's own
API. [Can Claude read PDFs?](/claude/read-pdfs) has the detail.

## How many files can Claude take in a project?

Up to 2,000 in a classic project. The upload article now says: "Number of files: Up to 2000 files stored in their
original format, such as PDFs and images." Pasted text and files converted to text don't count. Each file can be
30MB, all of them together 10GB, and "Each project also has a content limit, shown in its capacity bar, which you
may reach first." In mid-December the same article still gave no number of files.

These are the limits of classic projects. A new version of projects is in beta, and the article says it "has
different limits" without listing them.

On paid plans a classic project can hold more than the context window. Anthropic's
[projects article](https://support.claude.com/en/articles/9517075-what-are-projects) says: "When your project
knowledge approaches context limits, Claude seamlessly enables RAG mode to expand capacity by up to 10x while
maintaining response quality." Its
[article on RAG for projects](https://support.claude.com/en/articles/11473015-retrieval-augmented-generation-rag-for-projects)
names the plans: "RAG for projects is available on paid plans (Pro, Max, Ultra, Team, and Enterprise)." The same article says free accounts have projects too: "Free users can create a
maximum of five projects."

## Which file types can I upload to Claude?

Documents and images. This is what the upload article lists, and what it leaves out:

| File | Can Claude read it in a chat? |
| --- | --- |
| Excel (XLSX) | Yes, with code execution and file creation turned on in your account |
| CSV, TXT, HTML, JSON | Yes |
| Word (DOCX), ODT, RTF | Yes, the text only |
| EPUB | Yes, the text only |
| PDF | Yes; charts and pictures too, up to 100 pages |
| JPEG, PNG, GIF, WebP | Yes, as images |
| ZIP | Not in the article's list; unpack it and upload the files |
| Audio and video | Not in the article's list; give Claude a transcript |

For documents other than PDFs, only the text is read: "Claude extracts text only from these files. If they
contain embedded images, Claude won't be able to read or interpret them."

Claude Code is different: its
[tools reference](https://code.claude.com/docs/en/tools-reference) says that its Read tool refuses a file it
treats as binary, "such as .xlsx, .parquet, .heic, or .zip", and that Claude may then use a skill, a shell command
or a script to read it.

Manualyst takes a shorter list: PDF, Word (.docx), HTML, Markdown and text files, images, recordings and caption
files, and a zip or folder of documents. It does not import Excel or EPUB files.

## How does Manualyst read a whole library past those limits?

It does not upload the library to a chat. [Manualyst](/docs/limits) is a free Mac app that imports your
documents into a library folder on your Mac and builds a search index there. For each question, the model you choose,
Claude or one in LM Studio or Ollama, searches the project and reads the pages it needs through [read-only tools](/how-it-works), then cites them by the page number printed in the document. A project can
hold one manual or hundreds of documents, ranked together.

Manualyst's documentation gives no number of documents per project. The limits it does give:

| Limit | Manualyst |
| --- | --- |
| A recording | Up to 9 hours 45 minutes, in a file of up to 2,048 MB; a YouTube video up to 4 hours |
| A web page imported from a link | Up to 25 MB |
| A crawled website | 25 pages unless you choose more |
| A photo or screenshot | A file over 40 MB or 100 megapixels is refused |
| Documents per project | The documentation gives no number |

If Claude answers, your Claude plan's limits still apply; Claude is not required. With Claude, the question, the project's profile and the pages the
assistant reads go to Claude under your own account, and on a plan each answer counts against its usage limits. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac) they go to that program instead.
Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.
[Is Claude Code free?](/claude/plan-and-limits) has the plans and prices, and Manualyst %APP_VERSION% is on
[the download page](/download/mac).

## Questions

### How many PDFs can I upload to Claude at once?

Up to 20 files per chat, PDFs included, according to Anthropic's upload article. Each PDF can have up to 1,000
pages, and Claude reads visual elements such as charts only in PDFs of 100 pages or fewer. A classic project
takes up to 2,000 stored files and 10GB, and its content limit may be reached first.

### Can Claude read Excel files?

Yes. Anthropic's upload article lists XLSX among the document types, and adds that you must enable code execution
and file creation in your account to upload one. CSV needs no such setting. Its file creation article gives 30MB as
the largest file. Manualyst does not import spreadsheets: for a workbook, use Claude itself.

### Do large files use up my Claude usage faster?

Yes. Anthropic's pricing page says how fast you reach a limit depends on the model you use, how long your chats
are, and how large your files are. Paid plans have a session limit that resets every five hours and a weekly
limit, and the page gives no fixed message count for any of them. When you reach a limit, it says, you can
wait for it to reset or move to a higher plan.

### Why does Claude say my uploaded file is too large?

For a PDF, the cause Anthropic's upload article names is more than 1,000 pages. It says you can't upload PDFs over
1,000 pages, and that trying shows an "Uploaded file is too large" error. The article's advice for large
documents is to divide them into smaller sections to stay within the limits.

### Does Manualyst have a limit on documents?

Its documentation gives no number of documents per project or per library. The limits it states are per
source, such as 9 hours 45 minutes per recording and 25 pages per website crawl unless you choose more. Answers from Claude run on your own plan or API key, so that plan's usage limits apply to them; a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) has no plan.
