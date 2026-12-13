# Facts ledger: release-0-1-7

Later note (after 0.1.11): the release record cited below as "releases v0.1.7" was on the public GitHub releases repository, which was deleted once downloads moved to Manualyst's own service. It was read when the post was written and can no longer be opened. The post's sentence that linked the release page (both Mac builds and their checksums) was removed then; its row stays as the record of what was checked.

App commit: d767ae969173a7c295bc9b1fb07998608deb02e4 (the 0.1.7 release commit, the merge of release-0.1.7 on app main, 2026-12-03)
Read on: 2026-12-03, with `git show d767ae9:<path>` in a fresh fetch of the app repository, `git diff 682eb4e d767ae9`, `gh api` for issue comments, and `gh release view v0.1.7 -R kensteele/manualyst-releases`.

Short names below: NOTES is `desktop/release-notes/v0.1.7.md` at d767ae9; ROW-131 is README.md Status at d767ae9, row "Document graphs you can find (#131)"; ROW-114 is README.md Status at d767ae9, row "`/api/health` without a synchronous `claude --version` (#114)"; CHECKS is #19 comment 7396182199 (2026-12-03, "0.1.7 release checks"); BROWSER is `lib/browser.mjs` at d767ae9, `graphHowHtml` (the how-to dialog that Map of the documents and, in a browser or on an Intel Mac, Set up document graphs open); SETTINGS is `public/index.html` at d767ae9, the settings' `asGraphSetup` section (line 959).

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| The 0.1.7 release is out on December 3, 2026 | releases v0.1.7, publishedAt 2026-12-03T23:51:19Z (15:51 PST); site src/config.ts APP_RELEASED | verified in repo |
| Title: document graphs you can find, and a graph build you can watch and stop | NOTES, What's new (its first two headings) | verified in repo |
| Until now every document-graph control stayed hidden until graphify was installed, and nothing said so | NOTES, Document graphs you can find | verified in repo |
| The setup screen's graphify row reads Document and code graphs (optional) and says the install covers both | NOTES, Document graphs you can find; ROW-131 ("its fix says both graphs") | verified in repo |
| graphify is about 27 MB | ROW-131 ("with its 27 MB"); BROWSER ("Install graphify (about 27 MB)") | verified in repo |
| On an Apple silicon Mac without graphify it is marked Recommended, with Don't recommend (row then reads "Not installed (your choice)") and Recommend again; nothing installs without your click | NOTES, Document graphs you can find; ROW-131 ("never installed without the owner's click") | verified in repo |
| From the source, in Terminal: `manualyst setup graphify dismiss` and `manualyst setup graphify recommend` | NOTES ("In Terminal: ..."); ROW-131; the `manualyst` command is the source checkout's bin/ (app claude-md-refs/conventions.md: "`manualyst <x>` (bin/) is every `npm run <x>`") | verified in repo |
| Without graphify, project settings show a Document graph section that says what a graph gives you, with one button, Set up document graphs: in the app it opens the setup screen; in a browser it gives the command to run; on an Intel Mac it shows the steps to install with pipx | NOTES; ROW-131 (desktop opens Setup and Checks; a browser says `manualyst setup fix graphify`; Intel shows the pipx steps) | verified in repo |
| The section says what a graph is: how the project's documents connect, each with the page it was read on, and that Claude reads each page once to build it | SETTINGS ("A map of how this project's documents connect, each part, step and fact with the page it was read on. Claude reads each page once to build it, and you see the pages, cost and time first.") | verified in repo |
| Map of the documents is in the project menu before a graph exists and says how to get one: switch the graph on, Build graph in the settings or the Library | NOTES; ROW-131 | verified in repo |
| Building asks first, with the pages, the cost and the time | SETTINGS ("you see the pages, cost and time first"); BROWSER ("You see the pages, the cost and the time before anything runs") | verified in repo |
| Coming back to the window, the page checks again at most every 10 seconds, so graphify installed while open shows Build graph without a reload | NOTES; ROW-131 ("at most every 10 s") | verified in repo |
| Progress bar in the chat's top bar with pages read of total (waiting, reading, putting it together), then Graph ready with a link to the map ("Graph ready, 1 failed"), or stopped or failed | NOTES, A graph build you can watch and stop | verified in repo |
| Details: pages read and left, the cost so far against the estimate (Advanced on), Stop the graph build stops only the graph step; describing figures and translating go on | NOTES; ROW-131 | verified in repo |
| The project settings' Build graph row shows the same progress | NOTES; ROW-131 | verified in repo |
| On a phone a running build shows the icon and a short bar | NOTES; ROW-131 | verified in repo |
| A screen reader hears only the changes of phase, never each page count | NOTES; ROW-131 (in progress, ready with how many failed, stopped, failed) | verified in repo |
| The page asks the server again every few seconds only while a build is running | ROW-131 | verified in repo |
| While a graph is waiting, building or behind, chats in that project tell the assistant the pages read of the total, so it can say the graph is still being built instead of that it has no graph tools; every other chat exactly as before | NOTES, The assistant knows a graph is still being built | verified in repo |
| One short note on the message; the system prompt is unchanged | ROW-131 ("one short note ... every other run's message is byte for byte as before, and the system prompt is unchanged") | verified in repo |
| Fixed: the health check no longer holds every other request while it asks Claude Code for its version; asked in the background, kept for a minute or until Claude Code changes, kept answer served meanwhile | NOTES, Fixes | verified in repo |
| With a stand-in Claude Code whose version answer takes 3 seconds, another request is answered while the first health answer waits; before, it waited the 3 seconds | ROW-114 | verified in repo |
| Only the first answer after a start waits for the version | ROW-114 | verified in repo |
| Checked by the test suite (setup buttons also by the desktop tests, the page's states in a headless browser on test data); not yet tried by hand in the signed app | NOTES, Fixes (last paragraph); CHECKS, "Still needs a device or the owner (0.1.7)" | verified in repo |
| Headless Chrome on the no-graphify state at 390 and 1440 px, light and dark | ROW-131 | verified in repo |
| Release build: the draft release's arm64 disk image re-downloaded after signing, the app copied to a scratch folder and started with a scratch library; health check answered 200 17 seconds after launch, with Claude Code 2.1.336 | CHECKS ("/api/health answered 200 17 s after launch (Claude Code 2.1.336, graph true; with #114 the version is asked in a child)") | verified in repo |
| A 17-second spoken clip became a searchable transcript in 19 seconds, 2.2 of them in Whisper | CHECKS ("became a transcript in 19 s (Whisper 2.2 s, 1 segment), stored as t-000, which search finds") | verified in repo |
| No setup fix started on that launch, with a scratch app folder that already had Docling, graphify and the other tools | CHECKS ("a scratch app folder (a copy of the 0.1.6 check's, with ffmpeg, yt-dlp, Whisper, speakers, Docling and graphify)"; "No setup fix started.") | verified in repo |
| SIGTERM: every app process gone after 0.96 seconds; the library passed an integrity check afterwards | CHECKS | verified in repo |
| Both disk images signed and notarized (4 of 4 Accepted), Gatekeeper accepts them | CHECKS ("Signing, notarization (4 of 4 Accepted), staples, Gatekeeper ... for both dmgs") | verified in repo |
| On 0.1.2 to 0.1.6 the app offers 0.1.7 (Download and Install); on 0.1.1 download once and replace; from then on updates install from the app | NOTES, Download | verified in repo |
| Both Mac builds and checksums on the release | releases v0.1.7 assets (Manualyst-0.1.7-arm64.dmg, Manualyst-0.1.7-x64.dmg, SHA256SUMS.txt) | verified in repo |
| Known limits: "2-16" read as pages 2 to 16, page button opens page 2; Apple silicon and macOS 14 for transcription; Hugging Face account and Terminal sign-in; graphify offered on Apple silicon, by hand on Intel; voice input; Windows and Linux later | NOTES, Known limits | verified in repo |
| Not yet checked live: the update from 0.1.6 in the app; Set up document graphs opening the setup screen, the Recommended row with its buttons, the chat bar's progress and Stop during a real Build graph, the still-building answer, the screen reader's phase changes, the app's start with the new health check | CHECKS, "Still needs a device or the owner (0.1.7)"; #19 comment 7395689973 (the list of live checks for #131 and #114) | verified in repo |
| Document graphs arrived in 0.1.5 | site src/pages/whats-new.astro, 0.1.5 entry; published post /blog/release-0-1-5 | verified in repo |

## Since then: the dated notes of 2026-12-12 (the content review for AI search), app commit 528bfb3

| Note as written in the post | Source | Status |
| --- | --- | --- |
| "2-16": fixed in 0.1.8 for Check sources and the page buttons under an answer, and in 0.1.9 for pages the assistant writes | desktop/release-notes/v0.1.8.md, Fixes, first item; desktop/release-notes/v0.1.9.md, Fixes | verified in repo |
| Voice input came in 0.1.8 | desktop/release-notes/v0.1.8.md, What's new (dictation) | verified in repo |
