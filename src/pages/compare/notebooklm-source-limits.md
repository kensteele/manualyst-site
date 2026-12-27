---
layout: ../../layouts/Guide.astro
title: "NotebookLM source limits: how many sources and files you can add"
metaTitle: "NotebookLM source limits per notebook"
description: "Gemini Notebook, formerly NotebookLM, takes 50 sources per notebook free and up to 600 on Google AI Ultra, each up to 500,000 words or 200MB. Every limit, sourced."
section: "Compare"
published: "2026-12-14"
updated: "2026-12-26"
checked: "14 December 2026"
---

Gemini Notebook, called NotebookLM until July 2026, takes up to 50 sources per notebook on the free plan, 100 on
Google AI Plus, 300 on Google AI Pro and 500 or 600 on Google AI Ultra. Each source can hold up to 500,000 words or
200MB for an uploaded file, and a notebook only answers from its own sources.

The numbers below are from Google's own pages, read on 14 December 2026: the
[plans and limits page](https://support.google.com/gemininotebook/answer/16213268), the
[sources page](https://support.google.com/gemininotebook/answer/16215270) and the
[usage limits page](https://support.google.com/gemininotebook/answer/17670842). Google heads its limits table
"Usage Limits (Subject to Change)", so check it before you plan around a number.

## How many sources can you add to a notebook?

The number of sources depends on your plan. "All sources except notes" count toward it, and notes have their own,
higher cap:

| Plan | Sources per notebook | Notes per notebook | Notebooks per user |
| --- | --- | --- | --- |
| No plan (free) | 50 | 500 | 100 |
| Google AI Plus | 100 | 500 | 200 |
| Google AI Pro | 300 | 500 | 500 |
| Google AI Ultra (20 TB plan) | 500 | 600 | 500 |
| Google AI Ultra (30 TB plan) | 600 | 600 | 500 |

Google's marketing [plans page](https://notebook.google/plans) rounds Ultra to "Up to 600 per notebook" without
splitting the two Ultra plans; the help table above gives 500 for the 20 TB plan. Sharing a notebook does not raise
the limit: "Sharing a notebook does not change the source limit for any collaborator."

## How big can one source be?

"Each source can contain up to 500,000 words or up to 200MB for uploaded files", says the sources page. Google's
pages read for this article do not say that this rises on a paid plan. Some types have their own caps:

- **Google Slides:** "up to 100 slides".
- **Google Sheets:** "files are limited to 100k tokens".
- **YouTube:** "Only public YouTube videos with captions" are supported, and only the transcript is imported. "There is
  no limit for the length of the video unless the caption file contains over 500,000 words."
- **Websites:** "Only the text content of the given HTML webpage is scraped"; images, embedded videos and pages linked
  from it are not imported, and paywalled pages are not supported.
- **Audio files:** transcribed at import; files with no speech are not supported. No length limit is stated beyond
  the 200MB and 500,000 words per source.

The mobile app takes fewer types. On 25 December 2026 Google's page said: "Only PDF, Website, YouTube, Audio, Copied
Text, and odt, rtf, hwp, and hwpx files are supported as source types."

## Does NotebookLM have a limit on chats and overviews?

Yes, but for personal accounts Google gives no fixed number. Usage is "compute-based", depends on the prompt, the
models, the length of the chat and the features used, and "the quota refreshes every 5 hours until you reach your
weekly limit". Google AI Plus gives two times the standard limits, Pro four times, and Ultra 5 or 20 times Pro.

Daily numbers apply to work and school accounts, by access level, in Google's
[table for Workspace and Education](https://support.google.com/gemininotebook/answer/16337734): from 50 chats and
3 Audio Overviews a day at the lowest level to 5,000 chats and 200 Audio Overviews a day at the highest. Those
numbers are not the free personal plan's.

## Can NotebookLM read across notebooks?

No. "Each notebook is independent. Gemini Notebook can't access information across multiple notebooks at the same
time." Put the sources you want to ask about together into one notebook, within its source limit.

## What do you do when a project outgrows a notebook?

There are three honest options. Upgrade to a Google AI plan with a higher source limit. Split the material into
notebooks by topic, accepting that each answers only from its own sources. Or use a tool built around a library
instead of a notebook.

[Manualyst](/compare/notebooklm) is a Mac app that keeps your documents in a library folder on your Mac, grouped
into projects: a manual set, papers, patents, recordings or legal papers. Manualyst's documentation does not give a
number of documents per project. It does give these limits, from its [FAQ](/#faq-h) and
[Recordings](/docs/recordings):

| Limit | Manualyst |
| --- | --- |
| Documents | PDFs, Word, HTML, Markdown, text, photos and screenshots, recordings, YouTube links, and from 0.1.14 a website crawled into one document |
| A recording | Up to 9 hours 45 minutes each; a YouTube video up to 4 hours |
| An answer | Reads the pages of one project, and cites each page by the number printed in the document; with several documents, the reference names the document too |
| A collection | A project of more than 12 documents is shown by theme in its interactive pages, never document by document |

Claude is not required, and which usage limits apply depends on who answers. A [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag), from 0.1.18, has no plan's limits. Claude answers through Claude Code with your own Claude Pro, Max or Ultra plan or an Anthropic API key, within your Claude plan's limits. [What each setup takes](/docs/claude-plan).

## Questions

### What is the maximum number of sources in NotebookLM?

600 sources per notebook, on Google AI Ultra's 30 TB plan. The free plan allows 50, Google AI Plus 100, Google AI
Pro 300 and Ultra's 20 TB plan 500, according to Google's plans and limits page, read on 14 December 2026. Notes
have their own cap of 500 or 600 per notebook.

### How many files can I upload to NotebookLM?

As many as your plan's sources per notebook: 50 on the free plan, up to 600 on Google AI Ultra. Each uploaded file
can be up to 200MB or 500,000 words. Across notebooks, the free plan allows 100 notebooks per user and the paid
plans 200 or 500.

### Does NotebookLM have a word limit per source?

Yes: up to 500,000 words per source, or up to 200MB for an uploaded file. A YouTube video has no length limit unless
its captions pass 500,000 words, Google Slides take up to 100 slides and Google Sheets up to 100k tokens.

### Do the limits rise if I share a notebook?

No. Google's plans page says sharing a notebook does not change the source limit for any collaborator. Each
collaborator works within the notebook's own limit, set by the plan of the account that owns it as far as Google's
pages say.

### Is there a NotebookLM alternative without a source limit per notebook?

Manualyst groups documents into projects on your Mac, and its documentation gives no number of documents per
project. Its limits are the ones listed above, such as 9 hours 45 minutes per recording, and, when Claude
answers and not a model in LM Studio or Ollama, the usage limits of your Claude plan. It is a different kind of tool: answers cite the
printed page, and Check sources looks the values up on it.
