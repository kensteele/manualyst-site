---
layout: ../../layouts/Guide.astro
title: "Can Claude transcribe audio or watch videos?"
metaTitle: "Can Claude transcribe audio or watch videos?"
description: "Can Claude transcribe audio or watch YouTube videos? Not in a chat: its models take in text and images. Three ways to give Claude a transcript, one with times."
section: "Claude"
published: "2026-12-25"
updated: "2026-12-26"
checked: "25 December 2026"
---

Not in a chat. Anthropic says its current models take in text and images, and its list of files you can upload
to a chat has no audio or video format. Claude can work with what was said, though, once it has a transcript:
one you paste, one a connected tool makes, or one an app makes on your computer.

What this page says about Claude is from Anthropic's own pages, read on 25 December 2026. Anthropic adds features
often, so check the linked page before you plan around one.

| You have | Can Claude take it as it is? | What works |
| --- | --- | --- |
| An MP3, M4A or WAV file | Not in the upload list | Transcribe it first |
| A YouTube link | Anthropic's upload list names no video | Give Claude the video's transcript |
| An MP4 or MOV file | Not in the upload list | Transcribe its sound; add stills as images if the picture matters |
| A caption file or a transcript | Yes, as text | Paste it, or upload it as TXT |
| A Google Meet call | On some plans, live | Claude Meetings, in beta on Team and Enterprise |

## Can Claude transcribe audio?

Not from an upload in a chat. Anthropic's
[upload article](https://support.claude.com/en/articles/8241126-upload-files-to-claude) lists PDF, DOCX, CSV,
TXT, HTML, ODT, RTF, EPUB, JSON and XLSX as documents, and JPEG, PNG, GIF and WebP as images. No audio format is
on it.

Four features come close, and none is a way to ask questions about a long recording you already have:

- **Voice mode** is for talking to Claude. Its
  [help page](https://support.claude.com/en/articles/11101966-use-voice-mode) says that by default Anthropic does
  not keep the audio: "Your speech is converted to
  text, the recording is deleted, and the transcript is saved in your chat history."
- **Claude Meetings** joins a video call, on Google Meet for now. [Anthropic's announcement](https://claude.com/resources/articles/claude-meetings)
  says it "saves a transcript, summary, and screen descriptions, not audio", and that it is rolling out in beta on
  Team and Enterprise plans.
- **Claude Motion** makes animations, on Team and Enterprise plans. Its
  [help page](https://support.claude.com/en/articles/17454997-get-started-with-claude-motion) says you can add
  MP4, MOV and WebM files, "up to 60 seconds from each video", and that for their captions "Claude transcribes
  what's said, so check the words." It also says "you can't upload audio files".
- **Record a skill**, in Claude Cowork on a Mac, takes a recording of your screen and voice, about 10 minutes at
  most, on Pro, Max, Ultra and Team plans. Its
  [help page](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) says: "You send Claude a
  video of your screen, clicks, typing, and voice, and Claude proposes a skill for you to review before you save
  it." It makes a skill from what you show it, and "isn't available in chat".

## Can Claude watch YouTube videos?

No Anthropic page read for this article says it can, and
[Anthropic's changelog](https://claude.com/changelog) from July to December 2026 announces no such thing for a chat. The [models overview](https://platform.claude.com/docs/en/models/overview)
says: "All current models support text and image input, text output, multilingual capabilities, and tool use."
Video and sound are not in that sentence.

A summary Claude writes from a link alone can rest on the page around the video, such as its title and
description, and not on what was said. Ask it which words of the transcript it used. If it has none, give it one.

## How do I give Claude a YouTube video?

As text. There are three ways, from the quickest to the one that keeps the timestamps checkable:

1. **Paste the transcript.** Where YouTube shows a transcript for the video, copy it into the chat and ask.
   A long video makes a long message, which counts toward your plan's usage.
2. **Connect a tool.** Anthropic's directory has connectors and plugins from other companies that work with
   video or transcripts. Each has its own terms, price and view of your files, so read its page first.
3. **Transcribe it on your Mac.** [Manualyst](/docs/recordings) takes a YouTube link or an audio or video file,
   makes the transcript on your Mac with Whisper, and has Claude, or a model in LM Studio or Ollama, answer from it with the moment cited.

If you use no Claude plan, Google's Gemini Notebook reads YouTube too. Its
[source page](https://support.google.com/gemininotebook/answer/16215270) says that "Only the text transcript of
the video is imported as a source", from public videos with captions.
[NotebookLM alternative for Mac](/compare/notebooklm) sets the two side by side.

## Can Claude Code read audio or video files?

Not with its built-in Read tool, as Anthropic describes it. The
[tools reference](https://code.claude.com/docs/en/tools-reference) names the types it handles beyond plain text:
images, PDFs and Jupyter notebooks. For a file type it treats as binary, it refuses, and Claude may then
suggest a shell command or a script. So Claude Code can run a transcriber you have installed, such as Whisper,
and read the text file it writes. That is a job you set up, not a feature of Claude.

## How does Manualyst answer from a video or a recording?

It turns the sound into a document first. Manualyst is a free Mac app: add a recording or a YouTube link to a
project, and Whisper transcribes it on your Mac, with no Claude run spent on that step.

- **The answer cites the moment.** A reference such as "Workshop talk 12:47" opens the transcript there, with a
  player that starts at that moment. For a YouTube video there is also a link to the video at that time.
- **The answer can be checked.** [Check sources](/docs/check-sources) looks up the numbers and quotes of an answer
  at the moment it cites.
- **It hears, and does not watch.** Only the sound is read. What is shown and never said is not in the
  transcript.
- **What leaves your Mac:** the recording is never uploaded; text from its transcript is sent to the model you choose. After an import, if you use Claude Code, Claude reads parts of it to draft the project's questions and profile, and it can also translate it or work out the speakers' names; without Claude Code, or with **Never use it** chosen in Settings, these steps are left out. When you ask, your question, the project's context and the parts of the transcript
  the assistant reads go to Claude, under your own plan or key. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac) they go to that program instead. [Your Claude plan, an API key or a local model](/docs/claude-plan) has the whole
  list.

Transcribing needs a Mac with Apple silicon and macOS 14 or later. On an Intel Mac or on macOS 13 you can still
import a caption file, or a YouTube video's own captions. A file can run up to 9 hours 45 minutes and a YouTube
video up to 4 hours; playlists and live streams are refused.
[Transcribe recordings on a Mac](/guides/transcribe-recordings-mac) has the steps, and
[What Manualyst does, and its limits](/docs/limits) the rest.

Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.
Manualyst %APP_VERSION% is on [the download page](/download/mac).

## Questions

### Can Claude summarize YouTube videos?

Yes, from its transcript. Paste the transcript into a chat and ask for a summary, or import the video's link into
a tool that makes one. Anthropic's pages list text and images as what Claude's models take in, so a summary made
from the link alone may rest on the title and description. Ask for the time of each point if the transcript
has times.

### Can Claude listen to an audio file?

Not in a chat: Anthropic's upload article lists no audio format, and its models overview names text and image input. Voice mode
turns your own speech into text while you talk, and is not a way to hand over a recording. To ask Claude about a
recording, transcribe it first and give Claude the text.

### Can Claude analyze video files?

Not as a video in a chat, according to the same two pages. You can split the job: give Claude the transcript for what was
said, and upload still frames as images for what was shown. Claude reads JPEG, PNG, GIF and WebP images. Manualyst
does the first half only: it transcribes the sound and does not look at the picture.

### Does Claude need the video's captions?

It needs text, and captions are one source of it. A video without captions can be transcribed from its sound, which
is what Manualyst does on an Apple silicon Mac with macOS 14 or later. YouTube's automatic captions are quicker to
get, are less accurate, and never say who is speaking.

### Can I get timestamps in Claude's answer?

Only if the text you give it has them. Paste a transcript with its times, and ask for the time next to each point.
In Manualyst the transcript carries a time mark at least every 30 seconds, an answer cites the moment, such as
12:47, and a tap opens the recording's transcript there.
