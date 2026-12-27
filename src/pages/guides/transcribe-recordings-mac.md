---
layout: ../../layouts/Guide.astro
title: "Transcription with timestamps you can cite, from recordings and YouTube videos"
metaTitle: "Transcription with timestamps you can cite"
description: "Turn an interview, talk or YouTube video into a transcription with timestamps, made on your Mac. Answers from Manualyst cite the moment, such as 12:47."
section: "Guides"
published: "2026-12-14"
updated: "2026-12-26"
---

Manualyst, a free Mac app, turns an audio or video file or a YouTube link into a transcription with
timestamps, made on your Mac with Whisper. Ask a question about it and the answer cites the moment it was
said, such as 12:47, and a tap opens the transcript there, with a player that starts at that moment.

## What do I need to transcribe on a Mac?

A Mac with Apple silicon and macOS 14 or later. The app itself also runs on Intel Macs and on macOS 13,
but transcribing does not; on those Macs the app says so before anything is downloaded.

The recording tools are optional downloads. In the app, **Setup and Checks...** lists them, each with a
Fix button:

- **ffmpeg** reads the files (about 100 MB).
- **yt-dlp** fetches YouTube audio (about 55 MB).
- **Whisper** transcribes (with its model, about 1.9 GB).

Every download is checked against a pinned checksum, and the model then loads without a connection.
[Installing Manualyst on a Mac](/docs/install-mac#audio-and-video-optional) has the setup steps.

## How do I transcribe a recording or a YouTube video?

Add it in the Library's import area, as you would a document.

1. **Add the file or the link.** Files: mp3, m4a, wav, aac, flac, ogg, opus, mp4, mov, m4v, webm and mkv,
   up to 2,048 MB. YouTube: a watch, youtu.be, shorts or live link. Playlists and live streams are refused.
2. **Tick Label speakers** if you want the voices told apart as Speaker 1, Speaker 2. The box is there
   once speaker labels are set up.
3. **Press Start for a long one.** A recording longer than 20 minutes, or larger than 500 MB, waits for
   your go, since it takes a while.
4. **Watch it run.** Each step shows how far it got, such as "Transcribing 3:20 of 12:47".
5. **Ask.** The transcript is a document in your project, and search finds the words that were spoken.

For a YouTube link, Manualyst downloads the audio only and keeps the title, channel, length and licence
with the document. The current version is %APP_VERSION%; the [recordings docs](/docs/recordings) are kept
current with it.

## How is a timestamp cited?

A citation names the recording and the moment, for example "Workshop talk 12:47". Tap it and the viewer
opens at that moment, with a player that plays from there when you press Play.

A transcript is split into segments of about 2 to 4 minutes, with a time mark at each change of speaker
and at least every 30 seconds. So an answer can cite the moment a sentence was said, not only the segment
it is in.

Inside the library, a segment's id is `t-` and its start time: `t-1230` is the segment that starts at
12:30, and `t-10230` one that starts at 1:02:30. You see the time, not the id: in a project with a
recording, citations read "12:30".

A recording imported from YouTube also has **Open on YouTube at 12:47**, a plain link to the video at
that moment. YouTube is never embedded: the player plays the audio kept on your Mac.
[Check sources](/docs/check-sources) reads a cited moment as it reads a cited page.

## Can I get a YouTube transcript with timestamps without transcribing?

Yes. Choose **Use YouTube's captions** in the import dialog, in place of downloading the audio. That
needs no Whisper, so it works on an Intel Mac too.

The same goes for a transcript you already have: a caption file (.vtt or .srt), or a Markdown or text
file whose lines carry their own times. Answers cite the moment as they do for a recording. There is no
audio to play; a transcript from YouTube has the link to the video at that moment.

## Can it tell the speakers apart, and name them?

Yes, with speaker labels, an optional setup. It needs a free Hugging Face account that has accepted the
conditions on the model's page, one sign-in in Terminal, and about 290 MB more to download. Manualyst
never reads or stores your Hugging Face sign-in.

**Name speakers** replaces "Speaker 1" and "Speaker 2" with names wherever the transcript is read. From
0.1.11, Manualyst can also work the names out: Claude reads the transcript and proposes names, each with
the quotes it rests on, and the app checks every quote against its moment. A name is filled in by itself
only when the transcript shows it plainly. Every other name is a suggestion to **Use** or **Dismiss**,
and names you set are never changed.

Naming uses your Claude plan or API key, unlike transcription; it is an extra, and without Claude Code you name the speakers yourself. It runs by itself after an import only if you use Claude Code, and only for a transcript of up to 120,000 characters, under the project's switch **Describe, translate and name
speakers**; a longer transcript is offered with an estimate first.

## Can it read a YouTube video's comments?

Yes, from 0.1.11, and only when you ask: tick **Read its comments** when you import the video, or choose
**Get the comments** on its row in the Library. The comments become a document of their own, one thread a
page, in YouTube's Top comments order, and an answer cites a thread like any other page.

A time a comment names, such as 12:47, opens that moment of the recording when the recording is in the
same project. A video with at most 10,000 comments is read whole; one with more asks first, and at most
100,000 are read. Reading comments has been tested against a stand-in, not yet against YouTube itself.

## Where does transcription run, and what goes to Claude?

Transcription and speaker labels run on your Mac. Manualyst never uploads a recording; the file and its
transcript are kept in your library.

| Step | Where it runs | Uses your Claude plan or key |
| --- | --- | --- |
| Transcribing a file | On your Mac, with Whisper | No |
| Speaker labels (Speaker 1, Speaker 2) | On your Mac | No |
| A YouTube link | The audio is downloaded from YouTube, then transcribed on your Mac | No |
| Reading a video's comments | Fetched from YouTube when you ask | No, except in a project with a document graph: adding the comments to the graph does |
| Working out speakers' names | Sends the transcript to Claude | Yes, if you use Claude Code, whichever model answers |
| After an import | Claude reads parts of your documents to draft the project's questions and profile | Yes, if you use Claude Code, whichever model answers |
| Asking a question | Your question, the project's context and the parts of the transcript the assistant reads go to the model you choose, in LM Studio or Ollama or Claude | Only if you choose Claude |

Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.
[Your Claude plan, an API key or a local model](/docs/claude-plan) has the whole list of what leaves your Mac.

## How long can a recording be, and how fast is it?

Up to 9 hours 45 minutes per recording, and a YouTube video up to 4 hours. Recordings over an hour are
transcribed and labelled in 15-minute parts, so memory does not grow with the length.

The post [Recordings you can cite](/blog/recordings-cited-transcripts) has the app's own import times.

## Questions

### Is there a speech to text app for Mac that cites timestamps?

Manualyst is one. It transcribes an audio or video file, or a YouTube link, on your Mac with Whisper, and
its answers cite the moment something was said, such as "Workshop talk 12:47"; a tap opens the transcript
there with a player. Transcribing needs Apple silicon and macOS 14 or later. The microphone button in the
question box uses the same Whisper to turn what you say into the text of your question.

### Is my audio sent anywhere to be transcribed?

No. Transcription runs on your Mac with Whisper, and no Claude run is spent on it. Manualyst never uploads
a recording. A YouTube link downloads that video's audio from YouTube to your Mac. When you ask a
question, your question, the project's context and the parts of the transcript the assistant reads go to the model you choose to write the answer: to a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac), or to Claude, under your own plan or key.

### Does the YouTube video need captions?

No. Whisper transcribes the audio on your Mac, so a video without captions works. If the video has its own
captions, **Use YouTube's captions** imports them without Whisper, on an Intel Mac too.  A YouTube video may run
up to 4 hours, one video at a time: no playlists and no live streams.

### Can I transcribe on an Intel Mac?

Not with Whisper: transcribing needs Apple silicon and macOS 14 or later, and on another Mac the app says
so before anything is downloaded. Importing captions does not need it. A .vtt or .srt caption file, a
Markdown or text transcript whose lines carry their own times, and a YouTube video's own captions all
import on an Intel Mac, and answers cite the moment as they do for a recording.

### How long does a transcription take?

In the app's own tests on an Apple silicon Mac, an 11-minute recording with speaker labels took 42 to 68
seconds, and a 3:43 NASA video took 29 seconds from its YouTube link. A recording longer than 20 minutes, or
larger than 500 MB, waits for you to press Start. One recording may run up to 9 hours 45 minutes, and
anything over an hour is transcribed in 15-minute parts.
