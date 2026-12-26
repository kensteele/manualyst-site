# Facts ledger: release-0-1-17

App commits: 3fa8036 (the release notes, README.md and docs), 07aa23f (the code) and cea61f2 (`addLocal` in lib/workspace.mjs). Read again at the release commit before the post goes out.
Read on: 2026-12-25. The post was written before the release was built.

Short names: NOTES is the app's `desktop/release-notes/v0.1.17.md` at 3fa8036. ROW names a README.md Status row at 3fa8036.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| After Check sources, a tap on a citation, or on a quote of the report, opens its page with the quoted words marked and in view; until the page is reloaded | NOTES, New, first item; ROW "The quoted words, marked on their page"; app 07aa23f public/index.html `checkAnswerSources`, `quoteMarksFor`, `showMark` | verified in repo |
| Only quotes are marked, not values, and only where the place is sure | NOTES, Known limits; the same ROW | verified in repo |
| A Docling installed or updated since 8 December can put a table's numbers in the wrong rows; seen in one table of a flight handbook | NOTES, Fixes, first item, and Good to know, first item | verified in repo |
| One that Setup installed or updated since 17 December can fail on a scanned PDF: "Docling failed", nothing stored | NOTES, Fixes, first item | verified in repo |
| One button in Setup and Checks puts the tested Docling in place, on Apple silicon with macOS 14 or later | NOTES, Fixes, first item; app 07aa23f setup/checks.mjs `doclingFound` | verified in repo |
| Not on macOS 13 or on an Intel Mac | NOTES, Good to know; app 07aa23f setup/checks.mjs `doclingFound`, lib/doclingchoice.mjs `DOCLING_INTEL` | verified in repo |
| Updating: no account from 0.1.16; at 0.1.11 to 0.1.15 sign in first; 0.1.10 or earlier is replaced by one download | NOTES, Download; app e25ba9d docs/install-macos.md, Updates | verified in repo |
| "8 quarts" is found as "8-quart", "10 to 15 PSI" as "PSIG"; "1/4 inch" is one number | NOTES, New, second item; app 07aa23f lib/sourcecheck.mjs `NEAR_ORDER`, `mixedNumbers` | verified in repo |
| 118 of 133 quotes and values found in twenty saved answers; 107 before | NOTES, New, second item; ROW "near misses and fractions" | measured, no model |
| Both versions with the tested Docling: the same page text on 965 of 965 pages of seven test documents; twenty questions asked once of each, the pages noted as needed cited by both, no page that does not exist; the citation test on 0.1.17 alone, ten other questions asked twice, 20 of 20 | NOTES, Good to know, last item; ROW "Release 0.1.17, compared with 0.1.16" | measured 2026-12-25 on Claude Code 2.1.358, without the app's skills; one answer a question, so small differences between the two say nothing |
| Save as CSV under a reply's table, with a last column, Sources | NOTES, New, third item; app 07aa23f public/index.html `addTableSave`; lib/browser.mjs `tableFile` | verified in repo |
| `manualyst chats table <chat>` prints the same with the profile's identifiers hidden; `manualyst chats list --all` shows each chat's ID | NOTES, New, third item; app 07aa23f scripts/chats.mjs | verified in repo |
| Setup installs the one tested Docling on Apple silicon with macOS 14 or later; before, the newest of the day | NOTES, New, fourth item; app 07aa23f setup/locks/docling.json (2.151.1) | verified in repo |
| Nothing is replaced without a click; an install that fails or is stopped leaves the Docling that was there | NOTES, New, fourth item | verified in repo |
| The tested Docling reads scans with macOS's text recognition; earlier ones from Setup used RapidOCR, with model files from modelscope.cn at the first scan, and nothing in the app said so; Docling's models come from Hugging Face | NOTES, New, fifth item | verified in repo |
| Intel, macOS 13 and a Docling of one's own | NOTES, Good to know | verified in repo |
| A PDF with a text layer is read as text when Docling fails, and the import says so | NOTES, Fixes, fourth item; app 07aa23f lib/importer.mjs `extractPdf`, `doclingFailedNote` | verified in repo |
| Claude Code 2.1.349 and later | NOTES, Fixes, fifth item | verified in repo |
| A folder of code inside a larger git project: what the project's ignore file leaves out was copied in 0.1.15 and 0.1.16, and is left out now; key files were left out before too | NOTES, Fixes, second item; app lib/workspace.mjs `addLocal`; test/repoimport.test.mjs | tried on both versions with a made-up folder |
| A folder of code prepared to do harm could run a program named in its git settings when it was added, in 0.1.15 and 0.1.16; not a repository added by its GitHub link | NOTES, Fixes, third item; app lib/workspace.mjs `addLocal`; test/repoimport.test.mjs | tried with a made-up folder: three ways on both versions, four on this one |
| A folder that the project ignores as a whole is still copied when chosen, less what its own ignore files leave out; an ignore file named only in the owner's git settings is not read (the privacy page) | NOTES, Fixes, second item; app cea61f2 lib/workspace.mjs `addLocal`, `gitEnv` | tried with a made-up folder |
| Repositories nested in a folder of code inside a larger git project are left out | NOTES, Known limits; app lib/workspace.mjs `addLocal` | tried with a made-up folder |
| Hundreds of spaces between two citations held Check sources for seconds | NOTES, Fixes, sixth item; ROW "long runs of spaces" | verified in repo |
| 270 of 287 numbers against 279, fewer sentences whole, macOS 26 only; one paragraph a page early in two test documents; one table of airport signs left out | NOTES, Known limits | measured, in the notes |
| Sources is empty where a row seems to name a page in a way that cannot be read for sure, and a page written in an unusual way ("P14") can be missed | NOTES, Known limits; ROW "Save as CSV under a reply's table" (the page of the line before the table is then given) | verified in repo |
| The other limits of the marks and of the CSV file; Windows and Linux come later | NOTES, Known limits | verified in repo |
