---
layout: ../../layouts/Doc.astro
title: "Recordings"
description: "Import audio, video and YouTube links as transcripts made on your Mac, cited by the moment and played from there, with names for the speakers and a video's comments."
---

Manualyst reads a recording the way it reads a manual. An audio or video file, or a YouTube link,
is transcribed on your Mac and becomes a document in your library. Answers cite the moment, such
as 12:47, and the viewer plays the recording from there.

## What you need

- A Mac with Apple silicon and macOS 14 or later. The app itself also runs on Intel Macs and on
  macOS 13, but recordings do not; on those Macs the app says so before anything is downloaded.
- The recording tools. In the app, open **Setup and Checks...** from the menu: ffmpeg, yt-dlp and
  Whisper are listed under Optional, each with a Fix button. ffmpeg reads the files (about
  100 MB), yt-dlp fetches YouTube audio (about 55 MB), and Whisper transcribes (with its model,
  about 1.9 GB). Every download is checked against a pinned checksum, and the model then loads
  without a connection. The same ffmpeg converts a HEIC photo or an oversized picture when you
  import an image ([Photos and screenshots](/docs/docling#photos-and-screenshots)).
  If the Whisper model is already on this Mac, in the Hugging Face cache, the setup screen says
  so and reuses it after checking it against its pin, and **Install Whisper** gives the true
  download: about 299 MB (273 MB of Python packages and, when setup has no Python of its own yet,
  25 MB for one), or nothing when setup's own packages are already there.
- Speaker labels are optional. The setup screen's **Set up speaker labels**, under Optional, says
  what is needed before it installs anything: a free Hugging Face account that has accepted the
  conditions on the model's page, one sign-in in Terminal, and about 290 MB more to download.
  Manualyst never reads or stores your Hugging Face sign-in.

[Installing Manualyst on a Mac](/docs/install-mac#audio-and-video-optional) has the setup steps.

## Importing a recording

Add a recording in the Library's import area, as you would a document.

- **Files:** mp3, m4a, wav, aac, flac, ogg, opus, mp4, mov, m4v, webm and mkv, up to 2,048 MB.
- **YouTube:** a video's link (a watch, youtu.be, shorts or live link). Manualyst downloads the
  audio only and keeps the title, channel, length and licence with the document. Playlists and
  live streams are refused.
- **Label speakers:** tick it to tell the voices apart as Speaker 1, Speaker 2. The box is there
  once speaker labels are set up; otherwise the dialog says why not. From 0.1.11 it is also there
  for recordings and YouTube links added while creating a project, or from a project's settings.
- **Read its comments** (YouTube, from 0.1.11): tick it to keep the video's comments as a document
  of their own. See [A YouTube video's comments](#a-youtube-videos-comments) below.

Each step shows how far it got, such as "Transcribing 3:20 of 12:47". A recording longer than
20 minutes, or larger than 500 MB, waits for you to press Start, since it takes a while. In the app's
own tests on an Apple silicon Mac, an 11-minute recording with speaker labels took 42 to 68
seconds. Transcription uses no Claude run.

## A transcript without the recording

From 0.1.5 a transcript can be imported by itself, with no Whisper, so this works on an Intel Mac too.

- **Caption files:** .vtt and .srt.
- **Markdown or text** whose lines carry their own times.
- **YouTube's captions:** choose **Use YouTube's captions** in the import dialog, in place of
  downloading the audio.

Answers cite the moment as they do for a recording. There is no audio to play; a transcript from
YouTube has the link to the video at that moment.

## In answers

A transcript is split into segments of about 2 to 4 minutes, with a time mark at each change of
speaker and at least every 30 seconds. Search finds the words that were spoken.

- A citation names the recording and the moment, for example "Workshop talk 12:47". Tap it and the
  viewer opens at that moment, with a player that plays from the cited moment when you press Play.
  In the Mac app, a video file plays as video. A format a phone may not play gets a playback
  copy at import.
- A recording imported from YouTube also has **Open on YouTube at 12:47**, a plain link to the
  video at that moment. The Mac app asks before it opens your browser. YouTube is never embedded:
  the player plays the audio kept on your Mac.
- **Name speakers**, in the viewer or on the recording's row in the Library, replaces "Speaker 1"
  and "Speaker 2" with names wherever the transcript is read. The stored transcript keeps its
  labels. From 0.1.11 Manualyst can also work the names out; see the next section.
- [Check sources](/docs/check-sources) reads a cited moment as it reads a cited page.

## Names for the speakers

From 0.1.11, Manualyst can work out who "Speaker 1" and "Speaker 2" are from what is said in the
recording. Claude reads the transcript and proposes names, each with the quotes it rests on, and
the app checks every quote against its moment and against whose line it is. It is an extra: without Claude Code you name the
speakers yourself, and transcripts, search and answers work the same.

- A name is filled in by itself only when the transcript shows it plainly: the speaker says it, or
  another speaker says it to them or introduces them, and nothing contradicts it.
- Every other name is a suggestion in **Name speakers**, with links to the moments behind it, to
  **Use** or **Dismiss**. From 0.1.13 the project's page says how many names are suggested, with a
  button that opens **Name speakers**, and naming asks for a quote with the speaker's whole name,
  so a name the recording says plainly is filled in instead of waiting as a suggestion.
- Names you set are never changed.
- This step uses your Claude plan or API key, unlike transcription. It runs by itself after an import only if you use Claude Code, and only for a transcript that fits one run (up to 120,000 characters), under the project's switch
  **Describe, translate and name speakers**; a longer transcript is offered with an estimate first.

In the app's own run on a 57-minute podcast with three voices, all three names were right: the
host was named by itself and both guests were suggested, in 6.8 seconds, for what would be $0.17
at API prices (Opus 5.5 at medium effort, one run). A long recording read in several parts, and
the form in the signed Mac app, have not been tried by hand yet.

## A YouTube video's comments

From 0.1.11, a YouTube video's comments can be read into your library. Nothing is read unless you
ask: tick **Read its comments** when you import the video, or choose **Get the comments** on its
row in the Library for a video you already have.

- The comments become a document of their own, "Comments on" and the video's title, in the same
  projects as the recording. The transcript is not touched.
- One thread is one page, in YouTube's Top comments order: a comment with its replies, each with
  the author as YouTube shows it, its likes and an approximate date. An answer cites a thread like
  any other page, and search and [Check sources](/docs/check-sources) work as for any document.
- A time a comment names, such as 12:47, opens that moment of the recording when the recording is
  in the same project.
- A video with at most 10,000 comments is read whole. One with more asks first, and at most
  100,000 are read; the question and the result say so when that cut it short.
- Reading the comments again replaces the earlier copy, and asks first. Removing the recording
  removes its comments with it.
- Reading the comments uses no Claude run. Comment ids, channel ids, channel addresses and avatar
  addresses are never kept.
- From 0.1.13, in a project with a [document graph](/docs/document-graphs), the comments are added
  to the graph after they are read. That step uses your Claude plan or API key: if you use Claude Code, a short set of comments is read by itself, a long one is offered first with its estimated cost. Comments are
  never described, translated or labeled with speakers.

Reading comments has been tested against a stand-in, not yet against YouTube itself. Comment dates are approximate, as YouTube shows them ("2 years ago").

## Speaking a question

The same Whisper also takes dictation. The microphone button in the question box records what you
say and turns it into text on your Mac; the words go into the box where the cursor is, and nothing
is sent until you send the message. Press the button again to stop; it stops by itself at 5
minutes.

- macOS asks once for the microphone, which the app allows to its own page only, for sound alone.
  No browser speech service is used.
- It needs the Whisper that recordings use: an Apple silicon Mac with macOS 14 or later. Without
  Whisper the button says what is missing and offers **Setup and Checks**.
- Measured on an Apple silicon Mac, from stop to text: 2.5 seconds for a 5-second clip and 2.8
  seconds for a 30-second clip, and 25 seconds for the first clip on a freshly copied Whisper.
- It takes one clip at a time. The button itself, with macOS's microphone prompt, has not been
  tried by hand in the signed app yet.

## What stays on your Mac

- Transcription and speaker labels run on your Mac. Manualyst never uploads a recording; the file
  and its transcript are kept in your library. The sound of a dictated question never leaves the
  Mac either.
- A YouTube link downloads that video's audio from YouTube, and its comments only when you ask.
- Working out speakers' names sends the transcript to Claude. That run may also read the project's
  documents for how names are spelled and, for a YouTube video, its description, chapters and tags. It runs only if you use Claude Code, and then also when another model answers your questions.
- Setup downloads the tools and models once.
- When you ask a question, your question, the project's context and the parts of the transcript the
  assistant reads go to Claude to write the answer, as a manual's pages do. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag#what-leaves-my-mac) they go to that program instead.

## Limits for now

- Up to 9 hours 45 minutes per recording, and a YouTube video up to 4 hours. Recordings over an
  hour are transcribed and labelled in 15-minute parts, so memory does not grow with the length.
- Transcribing needs Apple silicon and macOS 14 or later; importing captions does not.
- Speaker labels need a free Hugging Face account and one sign-in in Terminal.
- One video at a time: no playlists, no live streams.

## Questions

### Can I ask questions about a YouTube video and get the timestamp?

Yes. Paste the video's link into a Manualyst project: the audio is transcribed on your Mac, or choose
**Use YouTube's captions** to import the video's own captions instead. Every answer cites the moment,
such as "12:47", and **Open on YouTube at 12:47** opens the video at that moment; when the audio was
transcribed, the app also plays it from there. Tick **Read its comments** and the comments become a
document too, one thread a page, which an answer cites like any page. A YouTube video may run up to 4
hours, one video at a time.

### Does the video need captions?

No. Whisper transcribes the audio on your Mac, so a video without captions works. If you have a caption
file (.vtt or .srt) or a transcript with times, or the video has its own captions, those import without
Whisper, on an Intel Mac too.

### Is my audio sent anywhere to be transcribed?

No. Transcription runs on your Mac with Whisper, and no Claude run is spent on it. With every question,
the question, the project's context and the parts of the transcript the assistant reads go to Claude, as in any project, or to LM Studio or Ollama if you picked a model there.
