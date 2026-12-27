# Facts ledger: videos-and-audio

Read on: 2026-12-25

Why this page: /claude/videos-and-audio targets "can claude transcribe audio" first and "can claude watch videos" second,
with "can claude watch youtube videos", "can claude analyze video" and "can claude listen to audio". The nearest page, /guides/transcribe-recordings-mac, keeps "transcription with timestamps": it is for someone who wants a
transcript, this one for someone who asks what Claude can do.

Short names for URLs: MODELS https://platform.claude.com/docs/en/models/overview ; UPLOAD
https://support.claude.com/en/articles/8241126-upload-files-to-claude ; VOICE
https://support.claude.com/en/articles/11101966-use-voice-mode ; MEETINGS
https://claude.com/resources/articles/claude-meetings ; TOOLS https://code.claude.com/docs/en/tools-reference ; GOOGLE
https://support.google.com/gemininotebook/answer/16215270 . SITE is this site's own pages, REC its
src/pages/docs/recordings.md.

| Fact as written on the page | Source | Status |
| --- | --- | --- |
| "All current models support text and image input, text output, multilingual capabilities, and tool use." | MODELS | verified on the page |
| Document types and image formats; no audio or video format in the list | UPLOAD, "Supported file types" (PDF, DOCX, CSV, TXT, HTML, ODT, RTF, EPUB, JSON, XLSX; JPEG, PNG, GIF, WebP) | verified on the page; the absence is ours to state, and the page says "lists no" |
| Voice mode: "Your speech is converted to text, the recording is deleted, and the transcript is saved in your chat history." | VOICE, "Your voice recordings" | verified on the page; a user can choose to share recordings, and the page says "by default" |
| Claude Meetings: "saves a transcript, summary, and screen descriptions, not audio"; rolling out in beta on Team and Enterprise plans | MEETINGS; "Support is currently available for Google Meet, with other platforms coming soon." | verified on the page |
| Claude Motion: MP4, MOV and WebM files, "up to 60 seconds from each video"; captions: "Claude transcribes what's said, so check the words."; "you can't upload audio files"; Team and Enterprise plans | https://support.claude.com/en/articles/17454997-get-started-with-claude-motion | verified on the page |
| Record a skill, in Claude Cowork on a Mac: "You send Claude a video of your screen, clicks, typing, and voice, and Claude proposes a skill for you to review before you save it."; "A recording can run for about 10 minutes."; Pro, Max, Ultra and Team plans; "It isn't available in chat" | https://support.claude.com/en/articles/12512198-how-to-create-custom-skills , "Record a skill"; https://claude.com/changelog/record-a-skill (21 July 2026) | verified on the page |
| The changelog from July to December 2026 announces no video or audio input for a chat | https://claude.com/changelog , every page back to July searched for video, audio, YouTube, transcripts and recordings; Record a skill (the row above) is the one entry of the kind, and is not for a chat | an absence, read on 2026-12-25; the entries' titles and summaries, not each linked article |
| Connectors and plugins from other companies work with video or transcripts | https://claude.com/marketplace/plugins/transcription-subtitles and https://claude.com/marketplace/plugins/vidiq-connector (named here only) | verified on the pages; no product is named or recommended |
| Claude Code's Read tool handles images, PDFs and Jupyter notebooks beyond plain text, and refuses files it treats as binary | TOOLS, "Read tool behavior" | verified on the page; that Claude may run an installed transcriber follows from "a shell command or script" there |
| A summary from a link alone can rest on the title and description | An inference, worded with "can" and "may" | our own wording |
| A long message counts toward usage | https://claude.com/pricing : "How fast you reach a limit depends on the model you use, how long your chats are, and how large your files are." (read 2026-12-14, ledger claude-upload-limits) | verified on the page |
| Gemini Notebook: "Only the text transcript of the video is imported as a source."; public videos with captions | GOOGLE, "Import through YouTube URL" | verified on the page |
| Transcribed on the Mac with Whisper; no Claude run for it; the recording is never uploaded | REC, "Importing a recording" and "What stays on your Mac" | verified in repo |
| Apple silicon and macOS 14 or later for transcribing; caption files and YouTube's captions on any Mac the app runs on | REC, "What you need" and "A transcript without the recording"; app README, "Transcripts without a recording" (04a2081) | verified in repo |
| Text of the transcript goes to Claude after an import (the project's questions and profile; a translation; the speakers' names), from 0.1.19 only if Claude Code is used (set up, and not set to Never use it in Settings), and with a question to Claude | SITE src/pages/docs/claude-plan.md, "What leaves your Mac"; REC, "Names for the speakers"; app lib/enrich.mjs `decideEnrich` and `autoEnrich` (04a2081) | verified in repo |
| Citations name the moment; the viewer plays from it; the link to YouTube at that time; a time mark at least every 30 seconds | REC, "In answers" | verified in repo |
| Check sources reads a cited moment | REC, "In answers" | verified in repo |
| Only the sound is read: a YouTube link downloads the audio only, and a file is transcribed | REC, "Importing a recording"; app README, "Recordings" (04a2081) | verified in repo |
| Up to 9 hours 45 minutes; a YouTube video up to 4 hours; no playlists or live streams | REC, "Limits for now"; app README (04a2081) | verified in repo |
| YouTube's automatic captions are less accurate and never say who speaks | App README, "Transcripts without a recording" (04a2081) | verified in repo |
| The requirements sentence, word for word | SITE src/config.ts `REQUIREMENTS` | verified in repo |
