# Facts ledger: recordings-cited-transcripts

Later note (after 0.1.11): the release record cited below as "releases v0.1.4" was on the public GitHub releases repository, which was deleted once downloads moved to Manualyst's own service. It was read when the post was written and can no longer be opened. The post's link to that release page was removed then; the sentence it stood in stays.

App commit: 2645b16112558e35ad6070e046529ecf2cd88aa7 (app main on 2026-12-02; README.md and CLAUDE.md are
byte for byte the same as at the 0.1.4 release commit 4674e23)
Read on: 2026-12-02, with `gh api "repos/kensteele/manualyst/contents/<path>?ref=2645b16"` and `gh issue view`.

Short names: NOTES is `desktop/release-notes/v0.1.4.md` at 4674e23. README-USER is README.md's
"Recordings (#74)" paragraphs (lines 424 to 450 at 2645b16). ROW-PIPE is the README Status row "Recordings:
import, transcribe, speaker labels (#74, the pipeline)" (line 157); ROW-UI is "Recordings in the web app:
the viewer's player, speaker names, the import dialog (#74, the UI)" (line 161); README-SETUP is README.md
lines 206 to 222 (setup for recordings). CLAUDE-SEG is CLAUDE.md's "Segments (lib/transcript.mjs ...)".

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Shipped in 0.1.4, released 2026-12-02 | #74 comment 7355650589; releases v0.1.4 publishedAt 2026-12-02T19:05:45Z | verified in repo |
| Formats: mp3, m4a, wav, aac, flac, ogg, opus, mp4, mov, m4v, webm, mkv; YouTube watch, youtu.be, shorts or live link, never a playlist | README-USER | verified in repo |
| Recording uploads up to 2,048 MB | README-USER | verified in repo |
| The Library's import area takes recordings and YouTube links | README-USER, second paragraph | verified in repo |
| Probed first; over 20 minutes or 500 MB it waits for your go, with Start and Cancel | README-USER; ROW-UI (the Library's question, Start ran it, Cancel canceled) | verified in repo |
| The question's words: "34:59 long, 14 MB. Transcribing it on this computer, with speaker labels, takes a while. Start it?" | ROW-UI | measured live |
| Progress reads "Transcribing 3:20 of 12:47" | README-USER | verified in repo |
| A YouTube video already imported is refused before any download | ROW-PIPE ("a second import of it was refused before any download") | measured live |
| Whisper (mlx-whisper, large-v3-turbo) for words; pyannote (community-1) for speaker labels; models installed by setup, loaded offline | README-USER; README-SETUP; ROW-PIPE (model names) | verified in repo |
| Nothing is sent anywhere and no Claude run is spent | README-USER | verified in repo |
| For a YouTube link, only the audio, with a pinned yt-dlp, from the watch address rebuilt from the video id; never a live stream | README-USER | verified in repo |
| Every download setup makes is pinned by sha256; ffmpeg is an LGPL build | README-SETUP | verified in repo |
| Apple silicon and macOS 14 or later, because the PyTorch, NumPy and SciPy builds need it; an Intel Mac is told so before any download | README-SETUP; NOTES Known limits | verified in repo |
| Segments of 2 to 4 minutes, cut at a change of speaker or the longest pause near about 400 words; a mark at every change of speaker, at a pause of 1.5 s or more, and at least every 30 s | CLAUDE-SEG | verified in repo |
| A citation reads like "Talk 12:47" and opens the viewer with a player above the transcript | README-USER, second paragraph | verified in repo |
| Play from 12:47 seeks to the cited moment, not the segment's start, and plays; a browser plays nothing without your click | README-USER | verified in repo |
| Example: a moment at 6:33 inside a segment that starts at 6:27 opened "At 6:33" and played from 394.9 s | ROW-UI | measured live |
| Prev and Next keep the recording playing; closing the viewer stops it | README-USER | verified in repo |
| A video file plays as video; a YouTube recording plays the audio kept on the Mac and links "Open on YouTube at 12:47"; the desktop app asks before opening the browser; YouTube is never embedded | README-USER; NOTES | verified in repo |
| Name speakers in the viewer or the Library row replaces "Speaker 1" wherever the transcript is read | README-USER | verified in repo |
| A playback copy (audio-only AAC m4a) for any container but m4a, mp3, wav and the mp4 family with AAC; WebKit refused an mkv with H.264 and AAC; the copy added about a second to a 29 s import; a video then plays as sound, marked "Sound only", with the original to download | ROW-UI, "Playback by container" | measured live |
| All 15 test files, the real YouTube import included, played from the cited moment in both browsers | ROW-UI ("all 15 ... played from 0:12 in both browsers") | measured live |
| Played from the cited moment in Chrome and in Playwright's WebKit, a real iPhone not yet checked | ROW-UI ("Playwright's WebKit is not Safari ... Not checked: ... Safari itself and a phone") | measured live |
| 29 s two-voice WAV with speaker labels: 7.4 s, every word with its true speaker | ROW-PIPE (rerun on the final code; "every word with its true speaker" from the first run, same segments and speakers on the rerun) | measured live |
| NASA video r0Ju5vcEXOA, 3:43, by its YouTube link: 29 s; 1.36 MB m4a at 49 kb/s | ROW-PIPE | measured live |
| Its title "NASA ScienceCasts: A Super Start to 2019", channel NASA Science | YouTube oEmbed for r0Ju5vcEXOA, checked 2026-12-02 | verified by re-run |
| Its license CC BY | ROW-PIPE ("the CC-BY NASA video r0Ju5vcEXOA ... the licence recorded") | verified in repo |
| 11:39 recording with speaker labels: 42 s; the first run 68 s, Whisper 28 s and pyannote 20.5 s; 4 segments | ROW-PIPE | measured live |
| Memory and time for an hour and four hours: Whisper 136 s, 7.7 GB and 513 s, 16.2 GB; pyannote 119 s, 5.4 GB and 351 s, 7.5 GB; four hours would not fit a 16 GB Mac | #87 body (measured 2026-12-02) | measured live |
| The cap is one hour for now; longer recordings need transcription in chunks, with speakers kept apart across chunks | #87 body; NOTES Known limits | verified in repo |
| Speaker labels need a free Hugging Face account and accepting the speaker model's terms; set up from the command line (`manualyst setup fix speakers`); the app's setup screen offers Fix for ffmpeg, yt-dlp and Whisper but not speaker labels | #92 body; NOTES Known limits | verified in repo |
| The app's setup screen lets these fixes run up to 4 hours while they report progress | README-SETUP | verified in repo |

Measured on the developer's Apple silicon Mac (README "this Mac, arm64"); the post says "on an Apple silicon
Mac".

## Screenshots (2026-12-02)

Made in a scratch library: a fresh clone of kensteele/manualyst at 2645b16 in a temporary folder, with its
own data and app folders (`MANUALYST_DATA`, `MANUALYST_APP_DIR`), yt-dlp and Whisper installed there by
`manualyst setup fix`, auto describe and derive off, served on 127.0.0.1 only. Nothing from the owner's
library, app folder or server. The only document is NASA ScienceCasts: A Super Start to 2019 (NASA Science,
YouTube r0Ju5vcEXOA, CC BY, the licence as yt-dlp reported it at import), imported by its link in 28 s. One
question on claude-sonnet-5-5, web off ("What does the recording say about the total lunar eclipse in January
2019 ...?"), API-equivalent $0.057. The answer cited 0:40, 1:48, 1:26 and 3:33 (the recording is one segment,
0:00 to 3:43). Clicking 1:48 opened the viewer titled "At 1:48", the player at 1:48 / 3:43, with Play from
1:48 and Open on YouTube at 1:48. Captured with Playwright and Chrome at 402 x 874 and 800 x 500, scale 2,
light and dark. Only screenshots are on the site; the audio is not.

## Update of 2026-12-12 (the content review for AI search)

App commit: 528bfb3 (main; 0.1.13 released 2026-12-12). Read on 2026-12-12. The post stays as it was for 0.1.4; the
note at the top and the limits section say what later releases changed.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| From 0.1.5 up to 9 hours 45 minutes (a YouTube video up to 4 hours), in 15-minute parts that overlap by 50 seconds and are joined at a pause, one label per speaker across them, so memory no longer grows | desktop/release-notes/v0.1.5.md, "Recordings over an hour"; README.md "Recordings" (l. 553-557); app lib/media.mjs MAX_SECONDS | verified in repo |
| From 0.1.5 the setup screen has Set up speaker labels | desktop/release-notes/v0.1.5.md, "Speaker labels from the app" | verified in repo |
| Caption files, timed transcripts and a YouTube video's own captions import without Whisper, on an Intel Mac too | desktop/release-notes/v0.1.5.md (caption files); README.md "Transcripts without a recording" (l. 562-572) | verified in repo |
| From 0.1.11 names suggested from what is said, and a YouTube video's comments as a document of their own | desktop/release-notes/v0.1.11.md, What's new | verified in repo |
| "That is why transcribing needs Apple silicon and macOS 14 or later" | as above: captions need no transcriber | verified in repo |
