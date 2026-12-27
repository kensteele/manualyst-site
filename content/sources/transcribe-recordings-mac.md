# Facts ledger: transcribe-recordings-mac
Read on: 2026-12-14
Targets "transcription with timestamps" (Semrush 320 a month, KD 6, as given in the writer's task); secondary: youtube transcript with timestamps, speech to text app for mac. The page restates the recordings docs and the recordings post, and says where transcription runs and what goes to Claude.

Short names: REC is the site's src/pages/docs/recordings.md; POST is src/content/blog/recordings-cited-transcripts.md; INSTALL is src/pages/docs/install-mac.md; CONFIG is src/config.ts; README is the app's README.md, Status table. Where POST (written for 0.1.4) and REC differ, REC is followed.

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| A free Mac app; an audio or video file or a YouTube link is transcribed on the Mac and becomes a document; answers cite the moment, such as 12:47; the viewer plays from there | REC opening paragraph; CONFIG `REQUIREMENTS` ("Manualyst is free") | verified in repo |
| Transcription is done with Whisper | REC "What you need" ("Whisper transcribes"); POST ("Words come from Whisper") | verified in repo |
| Apple silicon and macOS 14 or later; the app itself also runs on Intel Macs and macOS 13, recordings do not; those Macs are told before anything is downloaded | REC "What you need" | verified in repo |
| Setup and Checks... lists ffmpeg, yt-dlp and Whisper, each with a Fix button; ffmpeg about 100 MB, yt-dlp about 55 MB, Whisper with its model about 1.9 GB | REC "What you need" | verified in repo |
| Every download is checked against a pinned checksum; the model then loads without a connection | REC "What you need" | verified in repo |
| Setup steps are at /docs/install-mac#audio-and-video-optional | INSTALL "Audio and video (optional)" | verified in repo |
| Added in the Library's import area; files mp3, m4a, wav, aac, flac, ogg, opus, mp4, mov, m4v, webm, mkv, up to 2,048 MB | REC "Importing a recording" | verified in repo |
| YouTube: a watch, youtu.be, shorts or live link; playlists and live streams are refused | REC "Importing a recording" | verified in repo |
| Label speakers tells the voices apart as Speaker 1, Speaker 2; the box is there once speaker labels are set up | REC "Importing a recording" | verified in repo |
| A recording longer than 20 minutes, or larger than 500 MB, waits for Start | REC "Importing a recording" | verified in repo |
| Progress such as "Transcribing 3:20 of 12:47" | REC "Importing a recording" | verified in repo |
| Search finds the words that were spoken | REC "In answers" | verified in repo |
| For a YouTube link, the audio only is downloaded; title, channel, length and licence are kept with the document | REC "Importing a recording" | verified in repo |
| The current version (%APP_VERSION%); the recordings docs are kept current | CONFIG `APP_VERSION`; POST "Since this post" ("the recordings docs are kept current") | verified in repo |
| A citation names the recording and the moment, for example "Workshop talk 12:47"; a tap opens the viewer at that moment, with a player that plays from there on Play | REC "In answers" | verified in repo |
| Segments of about 2 to 4 minutes; a time mark at each change of speaker and at least every 30 seconds | REC "In answers" | verified in repo |
| So an answer can cite the moment a sentence was said, not only the segment it is in | POST "A citation names the moment, and the player starts there" | verified in repo |
| A segment's id is `t-` and its start time: `t-1230` is 12:30, `t-10230` is 1:02:30; in a project with a recording, citations read "12:30" | README Status "Recording transcripts: segment ids (#74, the readers)". That row is "Hermetic only" (hand-made transcripts), so the page states the id's form only and no measurement | verified in repo |
| Open on YouTube at 12:47, a plain link to the video at that moment; YouTube is never embedded; the player plays the audio kept on the Mac | REC "In answers" | verified in repo |
| Check sources reads a cited moment as it reads a cited page | REC "In answers" | verified in repo |
| Use YouTube's captions in the import dialog, in place of downloading the audio; no Whisper, so it works on an Intel Mac | REC "A transcript without the recording" | verified in repo |
| Caption files .vtt and .srt; Markdown or text whose lines carry their own times; answers cite the moment; no audio to play; a transcript from YouTube has the link to the video at that moment | REC "A transcript without the recording" | verified in repo |
| Speaker labels are optional: a free Hugging Face account that has accepted the conditions on the model's page, one sign-in in Terminal, about 290 MB more; Manualyst never reads or stores the Hugging Face sign-in | REC "What you need" | verified in repo |
| Name speakers replaces "Speaker 1" and "Speaker 2" wherever the transcript is read | REC "In answers" | verified in repo |
| From 0.1.11 Claude reads the transcript and proposes names with the quotes they rest on; the app checks every quote against its moment | REC "Names for the speakers" | verified in repo |
| A name is filled in by itself only when the transcript shows it plainly; every other name is a suggestion to Use or Dismiss; names you set are never changed | REC "Names for the speakers" | verified in repo |
| Naming uses the Claude plan or API key, unlike transcription; it runs by itself after an import only for a transcript of up to 120,000 characters, under the switch Describe, translate and name speakers; a longer one is offered with an estimate first | REC "Names for the speakers" (last bullet) | verified in repo |
| Comments, from 0.1.11, only when asked: Read its comments at import, or Get the comments on the Library row | REC "A YouTube video's comments" | verified in repo |
| The comments are a document of their own, one thread a page, in YouTube's Top comments order; an answer cites a thread like any other page | REC "A YouTube video's comments" | verified in repo |
| A time a comment names opens that moment of the recording when the recording is in the same project | REC "A YouTube video's comments" | verified in repo |
| At most 10,000 comments are read whole; more asks first; at most 100,000 are read | REC "A YouTube video's comments" | verified in repo |
| Reading comments has been tested against a stand-in, not yet against YouTube itself | REC "A YouTube video's comments" (last paragraph); README Status "A YouTube video's comments as a document (#193)", Hermetic only | verified in repo |
| Transcription and speaker labels run on the Mac; Manualyst never uploads a recording; the file and its transcript are kept in the library | REC "What stays on your Mac" | verified in repo |
| Table: transcription uses no Claude run | REC "Importing a recording" ("Transcription uses no Claude run") | verified in repo |
| Table: speaker labels run on the Mac, with no Claude run | REC "What stays on your Mac"; "Names for the speakers" ("This step uses your Claude plan or API key, unlike transcription") names the naming step as the one that uses Claude | verified in repo |
| Table: a YouTube link downloads that video's audio from YouTube | REC "What stays on your Mac" | verified in repo |
| Table: reading the comments uses no Claude run, and happens only when you ask; in a project with a document graph, adding the comments to the graph uses the Claude plan or API key | REC "A YouTube video's comments" (the bullets "Reading the comments uses no Claude run" and "From 0.1.13, in a project with a document graph") | verified in repo |
| Table: working out speakers' names sends the transcript to Claude and uses the Claude plan or API key | REC "What stays on your Mac"; "Names for the speakers" | verified in repo |
| Table: after an import, Claude reads parts of the documents to draft the project's questions and profile (from 0.1.19 only if Claude Code is used: set up, and not set to Never use it in Settings); /docs/claude-plan has the whole list | src/pages/docs/claude-plan.md "What leaves your Mac" | verified in repo |
| Table: a question sends the question, the project's context and the parts of the transcript the assistant reads to Claude | REC "What stays on your Mac" | verified in repo |
| "Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code." | CONFIG `REQUIREMENTS`, word for word | verified in repo |
| Up to 9 hours 45 minutes per recording; a YouTube video up to 4 hours; over an hour, 15-minute parts, so memory does not grow with the length | REC "Limits for now" | verified in repo |
| An 11-minute recording with speaker labels took 42 to 68 seconds in the app's own tests on an Apple silicon Mac | REC "Importing a recording" | verified in repo |
| A 3:43 NASA video took 29 seconds from its YouTube link | POST, third paragraph and "What was measured" | verified in repo |
| The microphone button in the question box uses the same Whisper to turn speech into the question's text | REC "Speaking a question" | verified in repo |
| A YouTube link's audio goes to the Mac; the answer is written by Claude under your own plan or key | REC "What stays on your Mac"; src/pages/docs/manuals.md "What leaves your Mac" ("under your own plan or key") | verified in repo |
| A video without captions works, since Whisper transcribes the audio; one video at a time, no playlists, no live streams | REC "Does the video need captions?"; "Limits for now" | verified in repo |
