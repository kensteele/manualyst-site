# Facts ledger: docs/research-papers

App commit: b5000f3, main, read on 2026-12-12. Short names: KIND is the app's `prompts/kinds/research.md`; UI is the app's
`public/index.html`; SCHEMA is `lib/graphschema.mjs`; PAPERS is this site's `src/content/papers/<slug>.json` (the showcase
build records).

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| For papers, preprints, reports, theses and notes | KIND, first bullet | verified in repo | 2026-12-12 |
| Cites the printed page ("p. 251", "p. e878") and names the paper in a project with several | app README ("Page ids"; "With several manuals, citations and page refs name the manual"); the home page's citation text | verified in repo | 2026-12-12 |
| Names a paper by authors and year; claims apart from evidence; read the results; disagreements by method, population and measures; newer one and whether it answers | KIND, bullets 1 to 3 | verified in repo | 2026-12-12 |
| With web lookup: doi.org, arXiv, Semantic Scholar, PubMed, the publisher; says what came from the web; never a web summary as the paper's words | KIND, bullet 4 | verified in repo | 2026-12-12 |
| A short name such as "Vaswani 2017" | app README, "The library" ("Vaswani 2017" for a paper in a research project) | verified in repo | 2026-12-12 |
| The four suggested questions | UI `research.ask` (l. 1264-1267) | verified in repo | 2026-12-12 |
| Kind "Research papers" under "A set of documents"; Claude can choose it | UI l. 1090 (the kind picker); app `lib/derive.mjs` (auto kind) | verified in repo | 2026-12-12 |
| Docling cuts out figures, which Claude describes | `docs/docling.md`; app README "Figure descriptions" | verified in repo | 2026-12-12 |
| Check sources reads estimates with intervals and counts with percentages, figure descriptions and table cells, and says "not found", never "wrong" | app README, "Check sources" (under Artifacts) | verified in repo | 2026-12-12 |
| The research graph's kinds: claim, finding, method, dataset, measure, population, intervention, limitation, work | SCHEMA `research-1` | verified in repo | 2026-12-12 |
| The buttons cover the question, the method, each key result with its evidence, the limits | app `lib/browser.mjs` `startArtifacts` COVER.research | verified in repo | 2026-12-12 |
| Four showcase papers; builds 29 to 38 min, $7.45 to $12.62, Opus 5.5 high | PAPERS (purcell-swimmer 1885 s $7.45; oscillator-attention 1752 s $10.02; bee-code 1927 s $10.42; heat-walks 2269 s $12.62) | verified in repo | 2026-12-12 |
| Quotes found: 68 of 70 (2 over a page break), 98 of 98, 44 of 44, 65 of 65 | PAPERS `check.quotes` | verified in repo | 2026-12-12 |
| Drafting 9 to 15 s, $0.07 to $0.17; figures 7 to 21, $0.16 to $0.45 | PAPERS `runs` | verified in repo | 2026-12-12 |
| A first question about a 31-page paper: 119 s, 12 turns, $1.21 | app README row "Research paper to an animated explainer (the MeterRouter trial)" | verified in repo | 2026-12-12 |
| The kind adds no run of its own | KIND is prompt text only; the app's run list (derive, figure, translate, graph) is per project, not per kind | verified in repo | 2026-12-12 |
