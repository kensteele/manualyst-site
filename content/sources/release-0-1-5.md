# Facts ledger: release-0-1-5

Later note (after 0.1.11): the release record cited below as "releases v0.1.5" was on the public GitHub releases repository, which was deleted once downloads moved to Manualyst's own service. It was read when the post was written and can no longer be opened. The post's sentence that linked the release page (both Mac builds and their checksums) was removed then; its row stays as the record of what was checked.

App commit: 463a27c44306b1ff03542b88c44373a569fa8977 (the 0.1.5 release commit, app tag v0.1.5, 2026-12-03)
Read on: 2026-12-03, with `git show 463a27c:<path>` from the object store (no working tree read), `gh api` and `gh release view`.

Short names below: NOTES is `desktop/release-notes/v0.1.5.md` at 463a27c; README is `README.md` at 463a27c
(Status rows named by their first cell); CHECKS is #19 comment 7388389902 (2026-12-03, "0.1.5 release checks").

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| The 0.1.5 release is out on December 3, 2026 | releases v0.1.5, publishedAt 2026-12-03T18:35:23Z; site src/config.ts APP_RELEASED | verified in repo |
| A graph of the things a project's documents name and how they relate, each relation tied to a page and a quote | NOTES, What's new, Document graphs | verified in repo |
| Caption files and timed transcripts import as recordings without audio | NOTES, Transcripts without a recording | verified in repo |
| A ready configuration for Claude Code, Claude Desktop or another MCP client, Manualyst's own tools, read only | NOTES, Use a project in other apps | verified in repo |
| Automatic graph build on import only with graphify set up and the switch on, at most 40 pages and 120,000 characters; a larger one is offered | NOTES, Document graphs | verified in repo |
| Recordings up to 9 hours 45 minutes in 15-minute parts; a YouTube video up to 4 hours | NOTES, Recordings over an hour | verified in repo |
| Manualyst's own skills add about 800 tokens to each request's prompt | NOTES, Manualyst's own skills; README "The app's own skills in the owner's runs (#95)" (+789 a request) | verified in repo |
| On 0.1.2, 0.1.3 or 0.1.4 the app offers the release; on 0.1.1 download once and replace | NOTES, Download | verified in repo |
| Build graph on each document in the Library and for all documents in project settings; needs graphify via the setup screen's Fix on Apple silicon | NOTES, Document graphs | verified in repo |
| Graphify assembles the graph from Claude's reads of the pages | README "Document graphs: extraction and assembly (#61, part 2, lane A)" (claude-cli backend through the relay; the assemble pass made 0 claude runs) | verified in repo |
| In your own chats the assistant can search the graph, follow relations and see what depends on a thing, each with its pages | NOTES, Document graphs | verified in repo |
| Map of the documents in the project menu, search, filters, a path between two nodes, a List view; guests never see it | NOTES, Map of the documents ("Only you see it; guests do not") | verified in repo |
| Map checked in headless Chrome on a synthetic 600-page document with 20,000 nodes and 40,000 relations | README "Graph map (#95)" | verified in repo |
| Live command-line run, December 2, 2026: 15 pages of a public research paper, Opus 5.5, two pages at a time (concurrency 2) | README "Document graphs: extraction and assembly" (Live, 15 pages on the default model, Opus 5.5, effort medium, concurrency 2; the public paper arXiv 1706.03762; Claude Code 2.1.334) | measured live |
| $0.889, $0.059 a page, API-equivalent, reported by Claude Code | same row | measured live |
| 149 of 149 nodes and 76 of 78 relations kept; the 2 dropped quoted text that named neither end; all 76 quotes found on their pages by the graph check | same row (`manual graph check`) | measured live |
| Before Build graph runs it asks once: pages, cost on the default model and on Sonnet, about how long, pages left out; a whole project is one question and one go with the sum | NOTES, Document graphs | verified in repo |
| The go carries the page count; if a document needs more, nothing starts and you are asked again | NOTES, Document graphs; NOTES, Paid runs hold to what you were shown | verified in repo |
| A document with fewer pages runs what is left | README "Build graph for a whole project: one plan (#111)" | verified in repo |
| Describe and translate hold to their counts the same way | NOTES, Paid runs hold to what you were shown | verified in repo |
| New projects have the switch on, existing ones off; MANUALYST_AUTO_ENRICH=0 turns automatic runs off | NOTES, Document graphs | verified in repo |
| Checked by the test suite with stand-ins, not yet by a click in the app | README rows "Document graphs in the web app (#61, part 2, lane C)", "Paid runs hold to the counts they were started for (#110)", "Build graph for a whole project: one plan (#111)" (all "Hermetic only"); CHECKS, still needs a device | verified in repo |
| .vtt, .srt and timed Markdown or text (`[00:12:30] Ada: ...`) import as a recording's transcript: searchable, cited by the moment, speakers' names from the file | NOTES, Transcripts without a recording | verified in repo |
| Use YouTube's captions in the import dialog; neither needs Whisper, so they work on an Intel Mac | NOTES, Transcripts without a recording | verified in repo |
| Recordings over an hour transcribed and labelled in 15-minute parts | NOTES, Recordings over an hour | verified in repo |
| The models run directly (copies of setup's venvs, each model child under `/usr/bin/time -l`), 10 hours of synthetic speech (`say`) in three voices, Apple silicon Mac (M3 Max) with 128 GB: Whisper peak 38.4 GB before, 7.6 GB after; speaker model (pyannote) 36.3 GB before, 5.0 GB after | README "Recordings over an hour, in chunks (#87)" (2026-12-02) | measured live |
| A recording just under an hour is still heard in one run, so the highest peak is there (11.1 GB on that audio) | README "Recordings over an hour, in chunks (#87)" (Known limit, by the owner's decision) | measured live |
| Automatic graph build on import is a paid run that does not ask first; the consent section covers runs you start | NOTES, Document graphs ("a paid run that does not ask first, as describe and translate do") | verified in repo |
| Set up speaker labels on the setup screen says what is needed (free Hugging Face account, the model's conditions, one sign-in in Terminal, about 290 MB) before installing | NOTES, Speaker labels from the app | verified in repo |
| Use in other apps is an advanced option in project settings; profile and maintenance log not offered; `manualyst project mcp <project>` from a source checkout | NOTES, Use a project in other apps | verified in repo |
| Run for real December 3, 2026, Claude Code 2.1.335, Haiku, scratch library of one sample document, $0.003 API-equivalent; six document tools listed, neither record tool; error-code question answered with a citation; asked for the profile's serial number, it said no tool had it | README "A project in Claude Code, Claude Desktop or another MCP client (#95)" | measured live |
| Your own chats load Manualyst's own skills and none of your personal Claude Code skills, plugins or memory; MANUALYST_SKILLS=off turns them off | NOTES, Manualyst's own skills | verified in repo |
| The published arm64 build from its downloaded disk image, scratch library: server up in 3 seconds, Claude Code 2.1.335 | CHECKS ("The server came up in 3 s and /api/health answered 200 (Claude Code 2.1.335, skills on)") | measured live |
| A 17-second spoken clip became a transcript in about 4 seconds, no Claude run | CHECKS ("A 17 s spoken clip (m4a) ... became a transcript in about 4 s (Whisper 2.2 s, 1 segment) ... No claude process started.") | measured live |
| Both disk images signed and notarized | CHECKS (signing, notarization 4 of 4 Accepted, both dmgs and both apps) | verified in repo |
| The app's window was not looked at in that check | CHECKS ("The window itself was not looked at.") | verified in repo |
| Fixed: compound units, "in the translation", older report within a millisecond | NOTES, Fixes (in its words) | verified in repo |
| Download and Install in the app; both Mac builds and checksums on the release | NOTES, Download; releases v0.1.5 assets (two .dmg, SHA256SUMS.txt) | verified in repo |
| Known limits: Apple silicon and macOS 14 for transcription; Hugging Face account and Terminal sign-in; graphify on Apple silicon; voice input; Windows and Linux later | NOTES, Known limits | verified in repo |
| Not yet checked live in the app: Build graph (Library and project), the map on iPhone or iPad, Claude Desktop, Set up speaker labels, a real recording over an hour with people talking, a caption import on an Intel Mac | CHECKS, "Still needs a device or the owner (0.1.5)" | verified in repo |

## Since then: the dated note of 2026-12-12 (the content review for AI search), app commit 528bfb3

| Note as written in the post | Source | Status |
| --- | --- | --- |
| Voice input came in 0.1.8 | desktop/release-notes/v0.1.8.md, What's new (dictation) | verified in repo |
