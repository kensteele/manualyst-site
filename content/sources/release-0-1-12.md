# Facts ledger: release-0-1-12

App commit: 98135e4, on the app's branch release-0.1.12, the commit the release was built from.
Read on: 2026-12-12, `desktop/release-notes/v0.1.12.md`, `README.md` and the code at 98135e4. The post was written before the release was built, so it has no section on the build.

The app's files come through Manualyst's own service to a signed-in account: there is no public release record to cite, and the post links the site's download page.

Short names below: NOTES is `desktop/release-notes/v0.1.12.md`; ROW-MAP, ROW-13 and ROW-CC are the README.md Status rows for #209, #207 and #210.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| In a project with a labeled recording the map said "This project's document graph could not be read: assemble it again" | NOTES, Fixes; `lib/graphmap.mjs` (the message); #209 | verified in repo |
| The app wrote the relations correctly and the reader refused the whole file | `lib/docgraph.mjs` assembleNow (`schema`, `schemas`); `lib/graphread.mjs` checkDocGraph at v0.1.11 | verified in repo |
| Building again wrote the same file | ROW-MAP; the same code | verified in repo |
| The assistant could not use the graph and searched the pages instead | `mcp/docgraph.mjs` UNREADABLE | verified in repo |
| A graph already built opens as it is, with no rebuild and no Claude run | NOTES; ROW-MAP; the change is in the reader only | verified in repo |
| A graph built while graphify did not answer its version check was refused and is read now | `lib/graphread.mjs` checkDocGraph; `test/mcp-docgraph.test.mjs`; ROW-MAP | verified in repo |
| The tests build the graph as the app does, for five kinds of project, and open the map on it | `test/graphbuild.test.mjs`, the last test | verified in repo |
| Earlier versions said macOS 12; the app is built on parts that need macOS 13; not tried on macOS 12 | ROW-13; `desktop/electron-builder.config.cjs` | verified in repo |
| Two built-in plugins added in recent versions (2.1.341 and 2.1.345); neither loads today; both are turned off; the free check passes 13 of 13 on 2.1.346 | ROW-CC; `lib/claude.mjs` BUILTIN_PLUGINS_OFF | verified in repo |
| The app stops a run that loads a plugin it does not know | `lib/claude.mjs` skillInitProblem, latchSkills | verified in repo |
| 0.1.11 offers this update itself, signed in; 0.1.10 and earlier cannot find it | NOTES, Download | verified in repo |
| Not tried by hand on a real recording yet | ROW-MAP | verified in repo |
| The release is out on December 12, 2026 | `src/config.ts` APP_RELEASED (the planned day; the coordinator corrects it if the release slips) | author's statement |
| The line at the top, 26 December 2026: from 0.1.18 on a model in LM Studio or Ollama can answer too | `content/sources/claude-plan.md`, "Claude is not required" | verified in repo |
