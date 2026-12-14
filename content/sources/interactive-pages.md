# Facts ledger: docs/interactive-pages

App commit: b5000f3, main, read on 2026-12-12 (after the 0.1.13 release). Short names: SA is the app's `lib/browser.mjs`
`startArtifacts` (l. 400-466); ROW-80 and ROW-LOOK are the app README's Status rows "Patent kind, and the Quick Card,
Interactive Guide and Animated Explainer buttons (#80)" and "The explainer look: the kit's editorial theme and the reworded
artifact buttons"; ART is the app README's "Artifacts: pages, charts and tools from an answer"; PAPERS is this site's
`src/content/papers/<slug>.json`.

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| Three buttons in an empty chat, in every kind, worded for it; from 0.1.3 | SA (NOUNS, COVER, SCENES); ROW-80; the 0.1.4 post ("came in 0.1.3") | verified in repo | 2026-12-12 |
| Quick Card: one screen, a headline, five to seven tiles that open to detail and page, around one diagram or chart; sent at once | SA (label "Create a Quick Card", `note: false`) | verified in repo | 2026-12-12 |
| Interactive Guide: a map of the parts, about six to ten sections, each around an interactive visualization, contents with progress, a quick-reference card; after the note | SA ("Create an Interactive Guide", `note: true`) | verified in repo | 2026-12-12 |
| Animated Explainer: title scene, about six to eight scenes, captions that cite pages, tappable parts, a recap; after the note | SA ("Create an Animated Explainer", `note: true`) | verified in repo | 2026-12-12 |
| What each covers by kind; more than 12 documents as a collection, by theme | SA (COVER, `collection = count > 12`) | verified in repo | 2026-12-12 |
| **Artifact** under an answer | ART | verified in repo | 2026-12-12 |
| The look, from 0.1.14 (paper, grid, serif headings, sans body, mono labels, rules, pills, dark theme, the project's color at 4.5:1 where the browser has oklch(from), prints light), from the Purcell explainer; reworded buttons; in the 0.1.14 release; checked in headless Chrome, not in the app | ROW-LOOK; app commits f2390d1, 27cd872, ee01883, b80f6c6, 1f32c0f, merged at b5000f3 after the 0.1.13 tag; the 0.1.14 notes ("A new look for interactive pages") | verified in repo | 2026-12-14 |
| Quick Card on three projects 5.4 to 8.9 min, $2.52 to $3.68 (default model, Opus 5.5) | ROW-80 (2026-12-02); the 0.1.4 post | verified in repo | 2026-12-12 |
| Quick Card on a 59-page application 8.6 min, $5.19 (Fable 5.2, high) | ROW-80 | verified in repo | 2026-12-12 |
| Interactive Guide of the 616-page project 20.5 min, $9.65, 12 sections | ROW-80 | verified in repo | 2026-12-12 |
| Animated Explainers of 2026-12-12, Opus 5.5 high: 997 s, $5.61 (15-page paper) and 1,000 s, $6.33 (US 9,256,420) | ROW-LOOK; the two run records (durationMs 996605 and 999887; the paper's answer says it read all 15 pages) | verified in repo; run records kept by the coordinator | 2026-12-12 |
| Showcase papers 29 to 38 min, $7.45 to $12.62; patents 39 and 40 min, $14.70 and $17.74 | PAPERS | verified in repo | 2026-12-12 |
| The note: 10 to 41 minutes, $2.20 to $17.74; Send anyway; a run building a page may take 45 minutes | ART; app README `MANUALYST_ARTIFACT_TIMEOUT_MS` | verified in repo | 2026-12-12 |
| The sandbox: an origin of its own, no app, cookies or storage; Open in a tab keeps it | ART ("View opens the page in a frame sandboxed twice") | verified in repo | 2026-12-12 |
| The page check: headless Chrome at 360 px, network fenced, script errors, failed loads, sideways scrolling, dead controls; exact edits; warnings for cut labels and small text | ART (`check_output`, `patch_output`) | verified in repo | 2026-12-12 |
| Check sources under the page and in the viewer | ART ("Check sources (under the file and in the viewer)") | verified in repo | 2026-12-12 |
| Share link: encrypted, 1, 7 or 30 days, revocable, approved account, refuses a profile identifier | `docs/share-link.md`; the home page's "Sharing" line | verified in repo | 2026-12-12 |
| Print: a kit page with every module open; any other page in a tab; Download; Copy | ART ("In the viewer", "View, Copy, Download and Check sources"); app README row "Print an artifact" | verified in repo | 2026-12-12 |
| "Source: p. N" opens the page viewer; "Ask about this" puts a question in the box | ART ("In the viewer") | verified in repo | 2026-12-12 |
