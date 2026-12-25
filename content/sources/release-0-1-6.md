# Facts ledger: release-0-1-6

Later note (after 0.1.11): the release record cited below as "releases v0.1.6" was on the public GitHub releases repository, which was deleted once downloads moved to Manualyst's own service. It was read when the post was written and can no longer be opened. The post's sentence that linked the release page (both Mac builds and their checksums) was removed then; its row stays as the record of what was checked.

App commit: 682eb4ece9a9c494bc3226e9317f8187b7b1bb17 (the 0.1.6 release commit, app tag v0.1.6, 2026-12-03)
Read on: 2026-12-03, with `gh api repos/kensteele/manualyst/contents/<path>?ref=682eb4e`, `gh api repos/kensteele/manualyst/compare/463a27c...682eb4e`, `gh api` for issue comments, and `gh release view`; app issue #132 read with `gh issue view` on 2026-12-03.

Short names below: NOTES is `desktop/release-notes/v0.1.6.md` at 682eb4e; README is `README.md` at 682eb4e
(Status rows named by their first cell); CHECKS is #19 comment 7391132420 (2026-12-03, "0.1.6 release checks");
CHECKS-SETUP is `setup/checks.mjs`, its diff from 463a27c to 682eb4e.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| The 0.1.6 release is out on December 3, 2026; title: the graph skill, measured, and its citing rules in every chat | releases v0.1.6, publishedAt 2026-12-03T20:18:00Z (12:18 PST); site src/config.ts APP_RELEASED | verified in repo |
| The graph skill, which your chats load, now has its full text: a walk per kind of question, and citing only pages it has read | NOTES, What's new, The graph skill, written and measured | verified in repo |
| The skill's citing rules are in the assistant's own instructions, so runs without the skill follow them too | NOTES, Cite what was read, in every chat | verified in repo |
| Setup screen fixes for Docling and Whisper already on the Mac | NOTES, Fixes | verified in repo |
| The checks found that when the setup window opened and took focus while someone was typing in another app, a stray key could start an install; a fix is under way so the window does not take focus on its own and installs need a click | CHECKS (two scratch launches: installs started with real input in the page that did not come from the check); app issue #132 (2026-12-03, "Setup window takes focus on open and a stray key can start an install": "The setup window took focus as it opened while someone was typing elsewhere on the Mac"; "The likely cause is a key typed for another app (Return or Space) landing on a focused Install button"; Wanted: no focus taken on its own, no Install button focused by default) | verified in repo |
| 10 tasks, each graded without a model; with the skill 28 of 30 in the app and 25 of 30 outside; without it 10 of 20 and 7 of 20 | NOTES, The graph skill; README "The graph skill's text and its evals (#95, lane K)" | verified in repo |
| Without the skill, with the rules in the instructions: 20 of 20 in the app (10 of 20 before), 19 of 20 outside (7 of 20 before); 10 tasks, 2 runs each | NOTES, Cite what was read; README "The graph skill's proven rules in the app's own texts (#95, lane P)" | verified in repo |
| Install Whisper gives about 299 MB at most when the model is cached, where the button used to say about 1.9 GB | NOTES, Fixes (about 299 MB: 273 MB packages, 25 MB Python); CHECKS-SETUP (removed label "a download of about 1.9 GB"; whisperDownload: "this is the most") | verified in repo |
| On 0.1.2 to 0.1.5 the app offers the release (Download and Install); on 0.1.1 download once and replace | NOTES, Download | verified in repo |
| The walk per question shape: how two things connect, what affects or depends on something, what it is and consists of, what calls it; read around and fill gaps with search; grep for what a parser's graph misses | NOTES, The graph skill; README lane K row ("to grep for what a parser's graph misses") | verified in repo |
| A search hit, a graph result's quote, or a contents, index or glossary entry is not a page read; each citation right after its fact, on that fact's own page | README lane K row | verified in repo |
| Loads in the app from the plugin the app ships, and outside in Claude Code set up as Use in other apps shows | NOTES, The graph skill; README lane K row (shipped plugin/, `--plugin-dir` and the config `manualyst project mcp` prints) | verified in repo |
| Claude Code 2.1.335, Opus 5.5 at high effort; public sources only: arXiv 1706.03762 with its graph, the FAA Airplane Flying Handbook with a graph of front matter and chapters 1 and 2 and again without, Flask (pallets/flask) at a pinned commit with its code graph | README lane K row; NOTES (Claude Code 2.1.335, Opus 5.5 at high effort) | verified in repo |
| Pass conditions: source check, every cited page read before the citing text, at least 80% of gold pages or call sites named, expected graph tool called ("among other checks": also no quote found only on another page, the arm loaded) | README lane K row | verified in repo |
| First call on all 20 questions that called for it, in the app and outside; in the app on none of 20 that did not; outside, deferred MCP tools make that number weaker | NOTES, The graph skill; README lane K row ("0 of 20 there is weaker than in the app") | verified in repo |
| The one task failing with the skill is on a project without a graph and cites a glossary page it did not read; the skill is not called there | README lane K row (D7) | verified in repo |
| Rules text: a search hit, its snippet, or a contents, index or glossary entry is not a page read (read the page or leave it out); each fact cited to its own page, right after it; Use in other apps gets the same rules, shorter; a project without a graph gets these rules and nothing else | NOTES, Cite what was read; README lane P row | verified in repo |
| The task on a project without a graph failed 8 of 8 in the first round, now passes 4 of 4 | README lane P row ("D7 ... passes 4 of 4: lane K's runs failed it in 8 of 8 in iteration 1") | verified in repo |
| The one failure left, outside the app, cites a page found by search and not read | README lane P row (outside, D5) | verified in repo |
| Both steps' evals cost $36.14 in all | README lane P row ("#95's evals cost $36.14 in all"; lane K $28.69, lane P $7.45) | verified in repo |
| Whisper model in the Hugging Face cache: the setup screen says so, reuses it after checking against its pin; about 299 MB at most or nothing when setup's own packages are there | NOTES, Fixes; CHECKS-SETUP (whisperFix, sizeText) | verified in repo |
| Docling already on the Mac (pipx): update line marked optional, says Manualyst does not look for new versions; `pipx upgrade docling` in Terminal | NOTES, Fixes; CHECKS-SETUP (DOCLING_UPDATE.pipx) | verified in repo |
| Release build from its downloaded arm64 disk image, scratch library, health check answered with Claude Code 2.1.336 | CHECKS ("/api/health answered 200 (Claude Code 2.1.336)") | verified in repo |
| A 17-second spoken clip became a searchable transcript in 20 seconds, 2.2 in Whisper | CHECKS ("became a transcript in 20 s (Whisper 2.2 s, 1 segment), stored as t-000, which search finds") | verified in repo |
| Stopped with SIGTERM, no app process left 0.12 seconds later | CHECKS ("every app process was gone after 0.12 s") | verified in repo |
| Both disk images signed and notarized | CHECKS (notarization 4 of 4 Accepted, both dmgs) | verified in repo |
| Fixed: no Install as an app in the desktop app's project menu; Chrome, Safari, an iPhone and Open in Browser still offer it; setup starts a fix only from your own click | NOTES, Fixes (in its words) | verified in repo |
| Checked by the test suite, not yet tried by hand in the signed app | NOTES, Fixes ("have not yet been tried by hand in the signed app"); CHECKS, still needs a device | verified in repo |
| Both Mac builds and checksums on the release | releases v0.1.6 assets (two .dmg, SHA256SUMS.txt) | verified in repo |
| Known limits: "2-16" read as pages 2 to 16, page button opens page 2; Apple silicon and macOS 14 for transcription; Hugging Face account and Terminal sign-in; graphify on Apple silicon; voice input; Windows and Linux later | NOTES, Known limits | verified in repo |
| Not yet checked live: the update from 0.1.5, the setup screen lines and no-click rule by hand, the menu without Install as an app, the evals after the next Claude Code upgrade | CHECKS, "Still needs a device or the owner (0.1.6)" | verified in repo |

## Since then: the dated notes of 2026-12-12 (the content review for AI search), app commit 528bfb3

| Note as written in the post | Source | Status |
| --- | --- | --- |
| The setup window's focus: fixed in 0.1.8 | desktop/release-notes/v0.1.8.md, Fixes (the setup window no longer takes the focus; a key starts a fix only after 3 quiet seconds) | verified in repo |
| "2-16": fixed in 0.1.8 for Check sources and the page buttons under an answer, and in 0.1.9 for pages the assistant writes | desktop/release-notes/v0.1.8.md, Fixes, first item; desktop/release-notes/v0.1.9.md, Fixes ("This completes the 0.1.8 fix") | verified in repo |
| Voice input came in 0.1.8 | desktop/release-notes/v0.1.8.md, What's new (dictation) | verified in repo |

## Since then: the dated note of 2026-12-25 (with 0.1.17)

| Note as written in the post | Source | Status |
| --- | --- | --- |
| If yours works, do not update it for now; a Docling installed or updated since December 8 can put a table's numbers in the wrong rows | desktop/release-notes/v0.1.17.md, Fixes (first item) and Good to know | verified in repo |
