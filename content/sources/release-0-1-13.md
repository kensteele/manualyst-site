# Facts ledger: release-0-1-13

App commit: 7613662, on the app's branch release-0.1.13 (merged into main as a fast-forward), the commit the release was built from, tagged v0.1.13.
Read on: 2026-12-12, `desktop/release-notes/v0.1.13.md`, `README.md` and the code at 7613662. The release was built, notarized and uploaded before the post was written.

The app's files come through Manualyst's own service to a signed-in account: there is no public release record to cite, and the post links the site's download page.

Short names below: NOTES is `desktop/release-notes/v0.1.13.md`; ROW-SHARE, ROW-COMMENTS and ROW-NAMES are the README.md Status rows for #217 (in the Share link row), #215 and #216.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Share link refused whenever "Offer Publish to claude.ai" was off, which is the default; it no longer looks at that setting | NOTES, Fixes; `lib/publish.mjs` checkPage `share`; `lib/share.mjs` (both calls pass `share: true`); #217 | verified in repo |
| Every other check stays: HTML only, no profile identifiers, no document marked not for publishing | `lib/publish.mjs` checkPage; `test/share.test.mjs` | verified in repo |
| Publish itself still follows its setting | `test/publish.test.mjs` (Publish refuses with the setting off) | verified in repo |
| A video's comments were never added to the graph; now the graph step runs for them alone after they are read, in the Library, at import and in a new project's draft | ROW-COMMENTS; `server/server.mjs` (`only: "graph"`); `lib/enrich.mjs`; #215 | verified in repo |
| A short set is read by itself; a long one is offered first with its estimate | `lib/enrich.mjs` (the small-document limit, 40 pages or 120,000 characters); `test/enrichreview.test.mjs` | verified in repo |
| Comments are never described, translated or labeled | NOTES; `public/index.html` enrichGo sends the graph alone | verified in repo |
| `import --comments` and `manual comments` add the comments to the graph, print the command for a long set, skip it with `--no-graph` | `scripts/import.mjs`, `scripts/manual.mjs` (commit d36a55f) | verified in repo |
| A name is filled in by itself only when its quotes hold every word of it | `lib/speakers.mjs` autoNames | verified in repo |
| The quotes picked often held only part of a name, and such a name waited as a suggestion | #216 (the owner's report and its cause) | verified in repo |
| Naming now asks for a quote with the whole name; the rule is as strict as before | `prompts/speakers.md` (commit 8f46121); autoNames unchanged | verified in repo |
| The project's page says how many names are suggested, with a button that opens Name speakers; gone once used, typed or dismissed; never for a guest | ROW-NAMES; `lib/browser.mjs` speakerNoteHtml | verified in repo |
| Checked with stand-ins; not tried by hand on a real video or recording yet | ROW-COMMENTS, ROW-NAMES (Not live yet, #19) | verified in repo |
| 0.1.11 and 0.1.12 offer this update itself, signed in; 0.1.10 and earlier cannot find it | NOTES, Download | verified in repo |
| The release is out on December 12, 2026 | the upload of 2026-12-12 (latest.json names 0.1.13) | verified live |
