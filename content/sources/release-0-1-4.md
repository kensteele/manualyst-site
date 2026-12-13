# Facts ledger: release-0-1-4

Later note (after 0.1.11): the release record cited below as "releases v0.1.4" was on the public GitHub releases repository, which was deleted once downloads moved to Manualyst's own service. It was read when the post was written and can no longer be opened. The post's sentence that linked the release page (both Mac builds and their checksums) was removed then; its row stays as the record of what was checked.

App commit: 4674e234c297d0a781c73df9c4f0b7566547f31f (the 0.1.4 release commit, 2026-12-02)
Read on: 2026-12-02, with `gh api "repos/kensteele/manualyst/contents/<path>?ref=4674e23"` and `gh issue view`.

Short names below: NOTES is `desktop/release-notes/v0.1.4.md` at 4674e23; README and CLAUDE are `README.md`
and `CLAUDE.md` at 4674e23.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| The 0.1.4 release is out on December 2, 2026 | releases v0.1.4, publishedAt 2026-12-02T19:05:45Z; site src/config.ts APP_RELEASED | verified in repo |
| Recordings: an audio or video file or a YouTube link, transcribed on your Mac, answers cite the moment ("12:47") | NOTES, What's new, Recordings | verified in repo |
| Docling by default after asking once; Check sources under chat answers | NOTES, What's new | verified in repo |
| Recordings need Apple silicon and macOS 14 or later, up to one hour for now | NOTES, Known limits | verified in repo |
| Docling about 870 MB to download, about 2 GB on disk | NOTES, Docling by default; README Status row #76 | verified in repo |
| Check sources runs no model and reads only your library | NOTES, Check sources for answers | verified in repo |
| On 0.1.2 or 0.1.3 the app offers the release; on 0.1.1 download once and replace | NOTES, Download | verified in repo |
| The viewer plays the recording from the cited moment; Open on YouTube at 12:47 asks before opening the browser; playback copy for formats a phone may not play | NOTES, Recordings | verified in repo |
| Whisper on your Mac; only the audio is downloaded for a YouTube link | NOTES, Recordings | verified in repo |
| Nothing is sent anywhere and no Claude run is spent on transcription | README line 430, "Nothing is sent anywhere, and no Claude run is spent." (section on recordings) | verified in repo |
| Segments of 2 to 4 minutes, cut at a change of speaker or a pause | CLAUDE, Recordings, "Segments (lib/transcript.mjs ...)": cuts at a turn or the longest pause, 2 to 4 minutes (the last may run to about 6) | verified in repo |
| An 11:39 recording with speaker labels took 42 s to import, on an Apple silicon Mac | README Status row "Recordings: import, transcribe, speaker labels (#74, the pipeline)": rerun on the final code, the 11:39 m4a with `--speakers` 42 s, this Mac, arm64 | measured live |
| A 3:43 NASA video under CC BY took 29 s from its YouTube link | same row: the CC-BY NASA video by URL, 3:43, rerun 29 s | measured live |
| Speaker 1, Speaker 2 when speaker labels are set up; names can be given; set up from the command line in a source checkout for now | NOTES, Recordings and Known limits | verified in repo |
| Docling reads tables, figures and page structure that plain text extraction misses; asked once with its cost; a note after a no; install later | NOTES, Docling by default | verified in repo |
| Docling "began at IBM Research" | site src/content/blog/building-on-docling.md, first paragraph (published, owner-approved wording) | verified in repo |
| One real install took 175 s on a fast connection | README Status row #76: "a fast connection ... 175 s in all" | measured live |
| The Library offers to read documents again one at a time on a click; page numbers and saved citations may change; translations made again, a paid run that asks first | NOTES, What's new and "Asked about Docling at your next launch" | verified in repo |
| Until this release Check sources checked only the pages the assistant writes | NOTES, Check sources for answers (new in 0.1.4); site src/content/blog/check-sources.md before its 2026-12-02 update | verified in repo |
| Check sources for answers: each value and quote beside a citation; on the cited page, in a figure's description, elsewhere, or not found; heuristic, "not found on the cited page", never "wrong" | NOTES, Check sources for answers | verified in repo |
| Ten saved real answers, first with the rules written for pages (the spike) | #49 body, Acceptance ("A spike first ..."); README Status row #49: "first with the checks unchanged (the spike), then through the new answer check" | verified in repo |
| Research-paper answers: 35 of 57 values and 2 of 7 statistics found before; 57 of 71 and 21 of 22 after | #49 comment 7351181265 (2026-12-02); README Status row #49 | measured live (read-only on a copy of the library, no model) |
| 14 of the 19 values reported elsewhere were on a lead-in citation's page, taken by the next citation | README Status row #49: "14 of 19 'found elsewhere' were on the lead-in's page" | measured live |
| Faster on very large pages; stops with a note instead of taking minutes | NOTES, Check sources is faster | verified in repo |
| Every known slow shape runs end to end at 3 MB in about 1.5 s or less; 60,000 generated pages give the same reports, apart from digit chains over six groups | #73 comment 7349087526 (2026-12-02) | verified in repo |
| Code graphs: optional, for local tools, Graphify, "what calls this" and "what does a change affect" with file and line references, no model, off unless installed with the setup screen's Fix on an Apple silicon Mac | NOTES, Code graphs | verified in repo |
| Graphify's address, github.com/Graphify-Labs/graphify | the owner's correction relayed 2026-12-02 (the #61 address redirects there) | verified in repo |
| The three buttons came in 0.1.3 | site src/pages/whats-new.astro, 0.1.3 entry (from the 0.1.3 release notes) | verified in repo |
| Quick Card 5.4 to 8.9 min in three projects: a 31-page research paper and projects of two and three documents | #19 comment 7355200100 (2026-12-02), main at 4674e23 | measured live |
| $2.52 to $3.68 per card, API-equivalent, reported by Claude Code | same comment, Cost column | measured live |
| Default model Claude Opus 5.5, no model picked; two runs at a time | same comment: "no model, effort or advisor picked ... The saved replies name claude-opus-5-5"; "Two ran at a time" | measured live |
| Interactive Guide 20.5 min, 16 figures inlined | same comment, guide row | measured live |
| Every page passed its page check before the run ended | same comment, "In every run the model's last tool call was a check with no problems left" | measured live |
| Fixed: the four items | NOTES, Fixes (verbatim) | verified in repo |
| Library and chats stay; asked about Docling once at the next launch if never answered | NOTES, Download | verified in repo |
| Release page has both Mac builds and checksums | releases v0.1.4 assets: arm64 and x64 .dmg, SHA256SUMS.txt | verified in repo |
| Whisper holds the whole recording in memory, peaked at 7.7 GB for an hour of audio; longer ones wait for transcription in parts | README line 431 to 433 (recordings section); README Status row #74, "Memory, measured on repeated audio" | measured live |
| Speaker labels from the command line in a source checkout; the setup screen does not offer them yet; a free Hugging Face account | NOTES, Known limits | verified in repo |
| A value with no citation on its line is not checked: 17 of 123 values in the ten answers | CLAUDE, Check sources of a chat answer: "(on the spike's answers 17 of 123)"; README Status row #49 (106 of 123 classified after) | verified in repo |
| Voice input does not work in the app; Windows and Linux later | NOTES, Known limits | verified in repo |

Not used, on purpose: the #19 runs' project kinds and the larger projects' page counts (they describe the
owner's library; only the research paper's 31 pages are named, by shape), and the Animated Explainer, which
#19 did not run on 0.1.4.

## Since then: the dated notes of 2026-12-12 (the content review for AI search), app commit 528bfb3

| Note as written in the post | Source | Status |
| --- | --- | --- |
| From 0.1.5 a recording may run up to 9 hours 45 minutes (a YouTube video up to 4 hours), transcribed in 15-minute parts, and the setup screen has Set up speaker labels | desktop/release-notes/v0.1.5.md, "Recordings over an hour" and "Speaker labels from the app" | verified in repo |
| Voice input came in 0.1.8 | desktop/release-notes/v0.1.8.md, What's new (dictation) | verified in repo |
