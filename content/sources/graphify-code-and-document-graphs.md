# Facts ledger: graphify-code-and-document-graphs

App commit: 2645b16112558e35ad6070e046529ecf2cd88aa7 (app main on 2026-12-02; README.md and CLAUDE.md the
same as at the 0.1.4 release commit 4674e23)
Read on: 2026-12-02.

Short names: ROW is README.md's Status row "Code graphs for local tools (#61, part 1)" (line 49). USER is
README.md's "Code graphs (#61, optional)" item (line 1078). GRAPHS is CLAUDE.md's "Code graphs (#61,
lib/codegraph.mjs, mcp/codegraph.mjs)" item. NOTES is desktop/release-notes/v0.1.4.md at 4674e23.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Code graphs shipped in 0.1.4, part 1 of the plan | #61 comment 7355652789 (6603c91); NOTES, Code graphs | verified in repo |
| Optional, installed with the setup screen's Fix for graphify on an Apple silicon Mac; off unless installed; runs no model | NOTES, Code graphs | verified in repo |
| For projects with local tools; in the Mac app, local tools are off until Manualyst > Allow Local Tools..., after a warning | README.md lines 254 to 256 (the app) | verified in repo |
| Graphify, by Graphify Labs, Apache 2.0; address github.com/Graphify-Labs/graphify | #61 comment 7296833033 ("Correction: GitHub now reports Graphify's license as Apache 2.0"); `curl -sI https://github.com/safishamsi/graphify` answers 301 to Graphify-Labs/graphify (2026-12-02) | verified by re-run |
| Each clone gets a graph from Graphify's local parser (`extract --code-only`), no model, no key | ROW; USER | verified in repo |
| Proved model-free: network denied under sandbox-exec, a failing `claude` first on PATH, junk API keys: no call, no key passed, nothing written into the clone or the home folder | ROW; GRAPHS | measured live |
| Graphs live beside the clones, rebuilt when folders are added, removed with the clone, count toward the workspace's disk cap, about 0.5 MB per 1 MB of checked-out code; a clone waits for its graph | USER | verified in repo |
| flask, 102 code files: 2,327 nodes, 3,715 edges, 2.3 to 4.6 s, 1.8 MB | ROW | measured live |
| django with `django/` checked out, 1,018 files: 17,470 nodes, 38,153 edges, 14.8 s, 18 MB; loaded in under 1 s | ROW | measured live |
| Seven read-only tools: what calls a function, what a change affects, how two parts connect, with file and line | USER; GRAPHS decision 1 | verified in repo |
| Graphify's MCP server: every tool takes a project path and loads a graph.json from anywhere on disk; Claude Code's tool permissions filter tool names, never arguments | GRAPHS decision 1 ("checked: it loaded a second graph ...") | verified in repo |
| Manualyst's own server in front: only the seven read tools, never the pull-request tools (they run gh) or the one that reads file text; only each tool's listed arguments, so a path never reaches Graphify; results without the data, clone or graph folder or the home folder | GRAPHS decision 1 | verified in repo |
| One server per run, the graph chosen from the project's own clones; at most 3 Graphify servers at once, the least recently used one ending; a project holds up to 24 clones | GRAPHS decision 2 | verified in repo |
| A fresh build into a folder of its own, swapped in when complete; a failed or stopped build removes only its folder | GRAPHS decision 4 and the build paragraph | verified in repo |
| Five questions on flask ("what calls X", "what is affected if Y changes"), default model, one run per question per arm: 40 tool calls with the graph, 49 without; without `list_repos` 40 against 44 | ROW | measured live |
| The graph clearly helped one impact question, 7 calls against 12, through `affected`; tied on three; one call worse on one | ROW | measured live |
| 101 s against 127 s; $0.52 against $0.66 (API-equivalent, as Claude Code reports) | ROW | measured live |
| Every bracketed citation in both arms read back against the clone and matched its lines; every known call site named in both arms | ROW | measured live |
| The graph misses calls through untyped receivers: `info.load_app()` 2 of 16, `current_app.ensure_sync` none; the answers said so and searched the text for the rest | ROW ("grepped for the rest") | measured live |
| An analyst bound to flask used `affected` and `get_neighbors` and named the callers correctly, 36 s, $0.21 | ROW | measured live |
| Part 2 (a page-cited graph of a project's documents) and part 3 (the map) are still open | #61 comment 7355652789 | verified in repo |
| Graphify's own `claude -p` backend cannot run as is on imported documents: no tool lockdown, the user's settings, hooks and memory load, no run policy, outside the app's cost ledger, and page ids are lost (it chunks by tokens per file) | #61 comment 7288813725 ("Cons inside Manualyst") | verified in repo |
| TrustGraph evaluated and rejected, staying with Graphify: it calls the API with a key outside `claude -p`, it is a service stack, it would replace measured parts | #61 comment 7296833033 | verified in repo |
| Two requirements for part 2: a schema per project kind with validation, edges that break it rejected and counted; a build record per edge (the page id, the model, the prompt's version, the document's version) | #61 comment 7296833033 ("Two ideas from it become requirements for part 2") | verified in repo |
| Example node types: an item's part, procedure, fault code, fuse, spec, warning; a document set's claim, method, dataset, figure | same comment | verified in repo |
