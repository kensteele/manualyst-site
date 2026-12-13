---
title: "Recordings you can cite: 11:39 of audio in 42 seconds, transcribed on your Mac"
metaTitle: "Recordings you can cite, transcribed on your Mac"
description: "Manualyst turns an audio or video file or a YouTube link into a transcript on your Mac, and answers cite the moment. What you do, what was measured, and what it does not do yet."
pubDate: 2026-12-02
updated: 2026-12-12
tags: ["Recordings", "Citations", "Apple silicon"]
draft: false
ogAlt: "Recordings you can cite: 11:39 of audio in 42 seconds, transcribed on your Mac"
---

**Since this post:** from 0.1.5 a recording may run up to 9 hours 45 minutes (a YouTube video up
to 4 hours), transcribed in 15-minute parts so that memory no longer grows with its length, and speaker labels
are set up from the app's setup screen. A caption file, a transcript with times or a YouTube video's own
captions import without Whisper, so they work on an Intel Mac too. From 0.1.11 Manualyst can suggest the
speakers' names from what is said, and read a YouTube video's comments into a document of their own. The rest
of this post is as it was for 0.1.4; the [recordings docs](/docs/recordings) are kept current.

Manualyst now reads recordings. Import an audio or video file, or paste a YouTube link, and it becomes a
transcript in your project that you can search and ask about. An answer cites the moment it comes from,
such as "Talk 12:47", and a click plays the recording from there.

The numbers, measured on an Apple silicon Mac: an 11:39 recording with speaker labels took 42 seconds to
import, and a 3:43 NASA video took 29 seconds from its YouTube link. Transcription runs on your Mac. Nothing
is sent anywhere, and no Claude run is spent on it. In 0.1.4 a recording could run up to one hour.

This post walks through what you do, step by step, then what was measured and what it does not do yet. It
shipped in the 0.1.4 release; the [release post](/blog/release-0-1-4) covers the rest of it.

## Importing takes a file or a link, and asks before a long one

The Library's import area takes mp3, m4a, wav, aac, flac, ogg, opus, mp4, mov, m4v, webm and mkv files of up
to 2,048 MB, and YouTube links (a watch, youtu.be, shorts or live link, never a playlist). For a YouTube
link only the audio is downloaded, by a pinned copy of yt-dlp, from the video's address rebuilt from its id.
A video already in your library is refused before anything is downloaded.

Every recording is measured before any work starts. One over 20 minutes or 500 MB waits in the Library for
your go: "34:59 long, 14 MB. Transcribing it on this computer, with speaker labels, takes a while. Start
it?", with Start and Cancel. While it runs, the row says how far it got: "Transcribing 3:20 of 12:47".

Words come from Whisper (large-v3-turbo through mlx-whisper), and speaker labels from pyannote's
community-1 model. Setup installs both, checks every download against a pinned sha256, and the models then
load offline. That is why transcribing needs Apple silicon and macOS 14 or later: the PyTorch, NumPy and SciPy
builds they run on require it. An Intel Mac is told so before anything is downloaded.

## A citation names the moment, and the player starts there

A transcript is cut into segments of 2 to 4 minutes, at a change of speaker or at the longest pause near
about 400 words. Inside a segment, a time mark falls at every change of speaker, at a pause of 1.5 seconds
or more, and at least every 30 seconds. So an answer can cite the moment a sentence was said, not only the
segment it is in.

<figure>
<img class="th-light" src="/media/stills/recording-answer-light.webp" alt="An answer about the January 2019 total lunar eclipse, each statement followed by the moment it was said: 0:40, 1:48, 1:26 and 3:33." width="1600" height="1000" loading="lazy" style="width:100%;height:auto">
<img class="th-dark" src="/media/stills/recording-answer-dark.webp" alt="An answer about the January 2019 total lunar eclipse, each statement followed by the moment it was said: 0:40, 1:48, 1:26 and 3:33." width="1600" height="1000" loading="lazy" style="width:100%;height:auto">
<figcaption>An answer from a 3:43 recording cites four moments, from 0:40 to 3:33. The recording is NASA ScienceCasts: A Super Start to 2019 (NASA Science, CC BY), imported into a test library.</figcaption>
</figure>

Click a citation and the page viewer opens with a player above the transcript. **Play from 12:47** seeks to
the cited moment and plays; your browser plays nothing until you click. In one check, a citation of 6:33 in
a segment that starts at 6:27 opened the viewer titled "At 6:33", and Play started at 394.9 seconds. Prev and
Next move through the transcript while the recording keeps playing, and closing the viewer stops it.

A video file plays as video. A YouTube recording plays the audio kept on your Mac and adds a link, **Open
on YouTube at 12:47**, to the video at that moment. The Mac app asks before it opens your browser, and
YouTube is never embedded in Manualyst.

<figure>
<img class="th-light" src="/media/stills/recording-viewer-light.webp" alt="The page viewer on a phone, titled At 1:48: a player at 1:48 of 3:43, the buttons Play from 1:48 and Open on YouTube at 1:48, and the transcript below with its time marks." width="402" height="874" loading="lazy" style="width:min(100%,320px);height:auto">
<img class="th-dark" src="/media/stills/recording-viewer-dark.webp" alt="The page viewer on a phone, titled At 1:48: a player at 1:48 of 3:43, the buttons Play from 1:48 and Open on YouTube at 1:48, and the transcript below with its time marks." width="402" height="874" loading="lazy" style="width:min(100%,320px);height:auto">
<figcaption>A tap on the citation 1:48 opens the viewer at that moment, not at the segment's start (0:00). Same NASA recording, CC BY.</figcaption>
</figure>

## A playback copy, because phones do not play every container

Not every browser plays what Manualyst imports. In a test, Playwright's WebKit refused an mkv file with H.264
video and AAC sound that Chrome played. So any recording that is not m4a, mp3, wav, or an mp4-family file
with AAC sound gets an audio-only m4a copy at import, made by Manualyst's own LGPL ffmpeg. It added about a
second to a 29-second import. A video with a copy then plays as sound, marked "Sound only", with the original
to download. All 15 test files played from the cited moment in both browsers.

## Speakers get labels, and you can name them

With speaker labels set up, the transcript marks each turn "Speaker 1", "Speaker 2". A 29-second recording
of two voices took 7.4 seconds with labels, and every word went to its true speaker. **Name speakers**, in
the viewer or on the recording's Library row, replaces the labels with names wherever the transcript is
read.

## What was measured

Import times, end to end, on an Apple silicon Mac, on the code that shipped:

- the two-voice 29-second recording with speaker labels: 7.4 seconds;
- [NASA ScienceCasts: A Super Start to 2019](https://www.youtube.com/watch?v=r0Ju5vcEXOA) (NASA Science, CC
  BY), 3:43, from its YouTube link: 29 seconds, for a 1.36 MB audio file;
- an 11:39 recording with speaker labels: 42 seconds, in 4 segments. An earlier run took 68 seconds, of which
  Whisper took 28 and pyannote 20.5.

Memory set the one-hour limit of 0.1.4: Whisper held the whole recording in memory. On an hour of audio it took
136 seconds and peaked at 7.7 GB; on four hours, 513 seconds and 16.2 GB, more than a 16 GB Mac has.
pyannote stayed lower: 5.4 GB for an hour and 7.5 GB for four.

## What it does not do yet

In 0.1.4, recordings stopped at one hour, and speaker labels could not be set up from the Mac app: they
needed a free Hugging Face account, the speaker model's terms and `manualyst setup fix speakers` from
Manualyst's source checkout. Both were lifted in 0.1.5. A recording of an hour or more is now transcribed in
15-minute parts that overlap by 50 seconds and are joined at a pause, with one label per speaker across them,
and the setup screen has **Set up speaker labels**. Playback was checked in
Chrome and in Playwright's WebKit; Safari on a real iPhone is still to check. The
[recordings docs](/docs/recordings) have the setup steps.
