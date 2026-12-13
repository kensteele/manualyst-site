# Facts ledger: graphify-code-and-document-graphs

App commit: 528bfb3 (app main on 2026-12-12, after the 0.1.13 release; the README rows and refs below are the
same as at the 0.1.5 release for the facts they give). The first draft (2026-12-02) was read at 2645b16
(README.md and CLAUDE.md the same as at the 0.1.4 release commit 4674e23); its code-graph facts were read
again at 528bfb3 and still hold.
Read on: 2026-12-12 (rewrite for document graphs); 2026-12-02 (first draft).

Short names, all at 528bfb3: CODE is README.md's Status row "Code graphs for local tools (#61, part 1)" (line
62). LANE-A, LANE-B, LANE-C and MAP are the rows "Document graphs: extraction and assembly (#61, part 2, lane
A)" (63), "Document graph: what the model can ask (#61 part 2, the model's side)" (65), "Document graphs in
the web app (#61, part 2, lane C)" (64) and "Graph map (#95)" (66). DG is README.md's "Document graphs (#61
part 2)" section (line 660). USER is README.md's "Code graphs (#61, optional)" item (line 1326). REF-CODE is
claude-md-refs/local-tools-and-code-graphs.md's "Code graphs" item; REF-DG is claude-md-refs/document-graphs.md.
NOTES-5 is desktop/release-notes/v0.1.5.md. DOCS is the site's src/pages/docs/document-graphs.md.

## What changed on 2026-12-12

The draft's last section said the document graph "is not built yet" and the map "is still open as well". Both
shipped in 0.1.5 (NOTES-5, "Document graphs", "Map of the documents"). The owner kept the post (2026-12-12,
"If we're using graphify in a novel way, worth keeping?"), so it was rewritten to cover both graphs and
published; it had never been published, so its date is the day it went out (2026-12-13, the commit's day).

| Old (draft) | New (published) | Source |
| --- | --- | --- |
| Title "Code graphs with Graphify: 40 tool calls instead of 49, and the same citations"; description "... and what comes next for documents" | "Graphify in Manualyst: code graphs with no model, document graphs that cite each page"; the description names both graphs and 0.1.5 | NOTES-5 |
| "the setup screen's **Fix** for graphify, on an Apple silicon Mac" | "**Install graphify** in **Setup and Checks...**, on an Apple silicon Mac with macOS 14 or later" | app setup/checks.mjs (graphifyFix "Install graphify, for document graphs and code graphs"; check "Document and code graphs (optional)"); setup/locks/graphify.json (wheels for macOS 14 arm64); DOCS "What you need" |
| "Next: a graph of a project's documents, every edge citing its page ... It is not built yet" | the sections "A document graph keeps a relation only when its quote is on the page" and "Graphify runs the build, and Manualyst runs every Claude call" | LANE-A, LANE-B, DG, REF-DG, NOTES-5 |
| "Graphify's own Claude backend cannot run as it is on imported documents" (a plan) | the same reasons, then what was built: the shim and the relay, the translator's locked flags | REF-DG (graphify extracts only through its claude-cli backend, wrapped; the shim never runs claude; the relay checks key, `graphifyLine()`, the source block; `buildGraphArgs`; `graphDocEnv` built from nothing) |
| "Each project kind gets a schema ... an edge that breaks it is rejected and counted. Each edge records its page, the model, the prompt's version and the document's version" (requirements) | schemas per project kind, a relation outside the schema rejected and counted; each page's answer kept by page text, schema, prompt version and model | app lib/graphschema.mjs (SCHEMAS item-1, documents-1, research-1, patent-1; checkFragment returns `rejected: {rule: n}`); REF-DG (units keyed by page text sha256, schema, prompt version and model key) |
| "The third part, a map of the graph, is still open as well" | the Map of the documents, in the project menu | MAP; NOTES-5 "Map of the documents" |
| (none) | four read-only graph tools in the owner's chats, never a guest's | LANE-B; app lib/claude.mjs `DOC_GRAPH_TOOLS` |
| (none) | the limits section | DOCS "Limits"; LANE-A, MAP |

## Graphify itself

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Graphify, open source, Apache 2.0; address github.com/Graphify-Labs/graphify | `gh api repos/Graphify-Labs/graphify` on 2026-12-12: full_name Graphify-Labs/graphify, license Apache-2.0 | verified by re-run |
| (not in the post: test/lib/version.mjs reads any x.y.z as a Manualyst version) graphify 0.9.124 in the measured runs | CODE, LANE-A (graphify 0.9.124); setup/sources.mjs (graphifyy 0.9.124) | verified in repo |

## Code graphs (shipped in 0.1.4)

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Code graphs shipped in 0.1.4 | #61 comment 7355652789 (6603c91); desktop/release-notes/v0.1.4.md, Code graphs | verified in repo |
| Each cloned repository gets a graph from Graphify's local parser (`extract --code-only`), no model, no key | CODE; USER | verified in repo |
| For projects with local tools; the Mac app keeps them off until Manualyst > Allow Local Tools..., after a warning | app desktop/lib/menus.mjs (label "Allow Local Tools...", the warning's button "Allow Local Tools") | verified in repo |
| Install graphify in Setup and Checks..., Apple silicon, macOS 14 or later | see the change table above | verified in repo |
| Proved model-free: network denied by macOS's sandbox, a failing `claude` first on PATH, junk API keys: no call, no key passed, nothing written into the clone or the home folder | CODE; REF-CODE | measured live |
| Graphs live beside the clones, count toward the workspace's disk cap, about 0.5 MB per 1 MB of checked-out code, removed with the clone; a clone waits for its graph | USER; REF-CODE | verified in repo |
| flask, 102 code files: 2,327 nodes, 3,715 edges, 2.3 to 4.6 s | CODE | measured live |
| django, 1,018 files: 17,470 nodes, 14.8 s ("15 seconds") | CODE; USER ("django's 1,018 files took 15 s") | measured live |
| Graphify's MCP server: every tool takes a project path and loads a graph from anywhere on disk; Claude Code's tool permissions filter names, never arguments | REF-CODE decision 1 | verified in repo |
| Manualyst's server in front: seven read tools (what calls a function, what a change affects, how two parts connect, with file and line), never the pull-request tools (they run gh) or the one that reads file text, only listed arguments, results without local folders | REF-CODE decision 1; app lib/claude.mjs `GRAPH_TOOLS` (seven) | verified in repo |
| Up to 24 clones; one server per run; at most three Graphify servers at once | app lib/workspace.mjs `MAX_REPOS = 24`; app mcp/codegraph.mjs `MAX_CHILDREN = 3`; REF-CODE decision 2 | verified in repo |
| Five questions on flask, default model, one run per question per arm, 2 December 2026: 40 tool calls with the graph, 49 without; 40 against 44 without the repository listing | CODE | measured live |
| 7 calls against 12 on one impact question through "affected"; tied on three; one call worse on one | CODE | measured live |
| 101 s against 127 s; $0.52 against $0.66, API-equivalent as Claude Code reports | CODE | measured live |
| Every bracketed citation in both arms matched its lines; every known call site named in both | CODE | measured live |
| `info.load_app()` 2 of 16, `current_app.ensure_sync` none; the answers said so and searched the text for the rest | CODE ("grepped for the rest") | measured live |

## Document graphs (shipped in 0.1.5)

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Document graphs came in 0.1.5 | NOTES-5, "Document graphs"; the 0.1.5 release was tagged 2026-12-03 | verified in repo |
| Claude reads each page once, one run a page, and names the things on it and the relations the page states, each relation with its page and a quote | DG; LANE-A ("15 calls (one a page)"); DOCS | verified in repo |
| Kinds named: a component, a procedure, a claim, a deadline | app lib/graphschema.mjs: item-1 (component, procedure), research-1 and patent-1 (claim), documents-1 (deadline) | verified in repo |
| A schema per kind of project; an owner's manual's kinds include components, procedures, faults and warnings; a fault can be resolved by a procedure; a relation outside the schema is rejected and counted | app lib/graphschema.mjs (item-1 kinds; triple fault resolved_by procedure; checkFragment's `rejected` counts) | verified in repo |
| Every relation quotes its page word for word and names at least one of its ends there, or it is dropped | DG; app lib/graphschema.mjs header ("the evidence quoted word for word on that page, naming at least one end") | verified in repo |
| Each page's answer kept by the page's text, the schema, the prompt's version and the model; a page already read is not paid for again; adding, removing or rebuilding a document puts the graph together again from what was read, at no cost; new or changed pages wait for Build graph | REF-DG (graph_units keyed by page text sha256, schema, prompt version, model key; done and empty cached); DG ("assembled again from the cache ($0, no model)"; "A rebuilt page whose text changed waits"); DOCS Limits | verified in repo |
| The measured build: 15 pages of a public research paper (arXiv 1706.03762), 2 December 2026, default model Opus 5.5 at medium effort, two at a time; 15 calls; $0.889, $0.059 a page; no refusals, no failures; 76 of 78 relations kept, the 2 dropped quoting text that named neither end; all 76 quotes found on their pages; about 6.6 s a page | LANE-A ("Live, 15 pages on the default model (Opus 5.5, effort medium), concurrency 2: 15 calls (one a page), $0.889 ($0.059 a page), 0 refusals, 0 empty pages, 0 failures; 149 of 149 nodes and 76 of 78 edges kept (97.4%: the 2 dropped quoted text that named neither end), `manual graph check` found all 76 quotes on their pages; 14 pages in 92.5 s wall (about 6.6 s a page)"; Claude Code 2.1.334) | measured live |
| The app's estimate before your own builds: about $0.058 a page on Opus 5.5 and $0.037 on Sonnet 5.5 | app lib/enrich.mjs `GRAPH_RATES = { default: 0.058, sonnet: 0.037 }`; DOCS "What it costs" | verified in repo |
| It asks before a build with the pages, both estimates and about how long; a small document (at most 40 pages and 120,000 characters) imported into a project whose graph switch is on is built without asking | NOTES-5; LANE-C; DOCS "Builds that start by themselves" | verified in repo |
| Graphify's own Claude backend: no tool lockdown, loads your Claude Code settings, hooks and memory, splits text by size and loses page ids | #61 comment 7288813725 ("Cons inside Manualyst") | verified in repo |
| TrustGraph evaluated and set aside: calls the API with a key outside Claude Code, a stack of services | #61 comment 7296833033 | verified in repo |
| Graphify does the page loop, the build and the grouping (clustering); its `claude` is a two-line shim that never runs Claude and hands each call to a relay, which checks the build's key, Graphify's exact command line and one source block this build wrote, then runs Claude Code with the translator's locked flags; one page, nothing to call, no profile; Graphify's environment built from nothing, no key, no token | DG ("graphify does the page loop, the build and the clustering; every page is read by one `claude -p` run with nothing to call (the translator's boundary), through a relay that checks each call"); REF-DG (the shim "a two-line /bin/sh", `GraphRelay`, the 24-hex key, `graphifyLine()`, one `<untrusted_source>` block this build wrote, `buildGraphArgs` = `buildTranslateArgs` flag for flag, `graphMessage` "never a profile", `graphDocEnv` "no provider variable ... no token") | verified in repo |
| Four read-only tools in your own chats: find things by name, explain one thing's relations with quotes, how two things connect in up to six steps, what depends on a thing up to three steps back | LANE-B (`graph_query`, `graph_explain`, `graph_path` "at most 6 steps", `graph_affected` "up to 3 steps back") | verified in repo |
| Answers from Manualyst's own reading of the files, each page in the chat's citation form, beginning by saying the graph is a map to pages, not a source; a guest link's runs never get the tools | LANE-B ("never from graphify-mcp"; "resolved on the project's own shelf into the citation form"; "every answer starts by saying the graph is a map to pages, not a source"; "A guest link's runs never get it") | verified in repo |
| The Map of the documents in the project menu: search, filters, each thing's pages and quotes, a path between two things | MAP; NOTES-5 | verified in repo |

## Limits

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| A quote on its page does not prove the relation | DOCS Limits | verified in repo |
| The contents, the index, pages under 15 words and pages over 19,000 characters are not read | DOCS Limits; REF-DG ("pages over 19,000 characters are skipped") | verified in repo |
| Setup installs graphify only on Apple silicon with macOS 14 or later; by hand on Intel; Windows builds no document graphs | DOCS "What you need"; NOTES-5 Known limits; LANE-A ("Windows builds none (POSIX shim and socket)") | verified in repo |
| The map not tried on an iPhone or iPad; it does not show code graphs | MAP ("Not checked yet: a real iPhone and iPad"; "Not in this version: ... code graphs"); DOCS Limits | verified in repo |

## Questions

No Questions section: the questions a reader would ask (what a build costs, what leaves the Mac, how to build
one, how accurate it is) are answered on `/docs/document-graphs`, which the post links and which links back.
