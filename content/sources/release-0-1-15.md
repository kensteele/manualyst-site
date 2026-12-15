# Facts ledger: release-0-1-15

App commit: 678d80e, on the app's branch release-0.1.15, the commit the release was built from, tagged v0.1.15.
Read on: 2026-12-15, the release's notes `desktop/release-notes/v0.1.15.md` and `README.md` at 678d80e, and the page's own text (`public/index.html`).

The app's files come through Manualyst's own service to a signed-in account: there is no public release record to cite, and the post links the site's download page.

Short names below: NOTES is `desktop/release-notes/v0.1.15.md`; ROW-235, ROW-236 and so on are the README.md Status rows that name that issue; LIVE is the release's check of 2026-12-15 on an empty throwaway library, from the source at 5a579c8 (the same code as 678d80e but the version and the notes).

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| A public GitHub repository's link among the links of the New project dialog or the Library; answers cite the file and its lines | NOTES, New, first item; ROW-242 | verified in repo |
| An address of one branch or folder works, and only that folder is fetched | ROW-242 ("A /tree/ address gives the ref and a sparse folder") | verified in repo |
| Choose code folder copies the folder without .git, node_modules, key files or what its ignore rules leave out | ROW-242 (`--repo-dir`) | verified in repo |
| Local tools are read-only, off until allowed, and the app asks before it turns them on; Local tools is ticked for a message | NOTES, first item; ROW-242 | verified in repo |
| The code graph needs graphify and no model; without it answers still read the code | NOTES, Known limits; ROW-242; blog/graphify-code-and-document-graphs | verified in repo |
| A small public repository of 13 files: clone and code graph in 9 seconds | LIVE (`import --repo`, sindresorhus/slugify: 13 files, 0.1 MB, 68 nodes, "in 9s") | measured |
| Only public GitHub repositories and folders on the Mac | NOTES, Known limits; ROW-242 ("Not built") | verified in repo |
| Choose folder, dropping a folder, a zip; the list first, with what is skipped and why; over 500 files or 2 GB it asks | ROW-243; LIVE (`--dry-run` on a folder, a zip imported) | verified in repo |
| The phone link: off until pressed, 12 hours, ends on Turn off or with the app, needs cloudflared, a key | NOTES, New, third item; ROW-235; the dialog's own words | verified in repo |
| A quick tunnel's traffic passes through Cloudflare | ROW-235 ("a Cloudflare quick tunnel") | verified in repo |
| A website project's graph has its own schema; tiles and price tables are read with no model, at no cost; list, sort and compare | ROW-238, ROW-239, ROW-240 | verified in repo |
| The earlier schema found nothing on a site's tile grids and plan pages | ROW-239 ("the contract-shaped documents-1 that found nothing on a site's tile grids and plan pages") | verified in repo |
| Repeated pages left out, collapsed answers opened, a crawl again says what changed | ROW-241 | verified in repo |
| The project menu's actions are top bar buttons; Send feedback is the last | ROW-236, ROW-244 | verified in repo |
| Send feedback opens a filled-in GitHub form; the app sends nothing | ROW-244 | verified in repo |
| A website graph made before 0.1.15 stays until the project changes, then the lists are free and Claude's reading is paid | ROW-239 (its last sentences) | verified in repo |
| Tested on invented pages and a copy of one real site, no paid build of a real site yet | ROW-239, ROW-240 | verified in repo |
| The phone link has not been opened on a real phone; Cloudflare refuses new free links made too often | ROW-235 ("For #19"); LIVE (the link started with a real cloudflared, its address never resolved from this network, and after several tries Cloudflare answered 429) | measured |
| 0.1.11 and later offer this update itself, signed in; 0.1.10 and earlier cannot find it | NOTES, Download; the 0.1.11 notes | in the release's notes |
