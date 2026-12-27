# Facts ledger: literature-review-matrix

Read on: 2026-12-25

The page /guides/literature-review-matrix. Short names: CHECK is `src/pages/docs/check-sources.md`; RESEARCH is `src/pages/docs/research-papers.md`; LIMITS is `src/pages/docs/limits.md`.

## The names, and how to fill one in

| Fact as written on the page | Source | Status |
| --- | --- | --- |
| A synthesis matrix is "a table that can be used to organize your research by theme and source"; sources down the side, themes along the top | https://montclair.libguides.com/literature-reviews/matrix (last updated Jun 24, 2025) | read 2026-12-25 |
| A research table first, a synthesis table once the sources are gathered; in the synthesis table each row is a source and each finding has its own column | https://usi.libguides.com/literature-review-basics/tables (last updated Sep 26, 2023) | read 2026-12-25 |
| An evidence table's columns, shown on made-up data ("a simple table based on fictitious data"): Reference; Population, Sample, and Setting; Study Design; Independent Variable; Outcomes and Results; Limitations. "Risk of bias" stands in a cell under Limitations | https://guides.lib.uiowa.edu/reviewshealthsciences/synthesis (last updated Dec 10, 2026) | read 2026-12-25 |
| Check early extractions "against the source document"; "retain clear information on the provenance of the data" | https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-05 (Cochrane Handbook version 6.5, chapter 5, last updated October 2019: pilot testing of forms, and the tabulation paragraph) | read 2026-12-25 |
| The names overlap and guides use them differently | The three library guides above: Southern Indiana says "synthesis table or synthesis matrix" and calls the first kind a research table | read 2026-12-25 |
| The seven steps, the columns, the template and the question on how many columns | The writer's advice, given as advice | the page itself |
| A blank template as a CSV file, under 1 KB, with a page column beside each fact; free to use and change | `public/templates/literature-review-matrix.csv`, made for this page; `test/static/guides.test.mjs` holds its header to the page's | verified in repo |

## The filled example

Put together for the page from the papers' PDFs on arXiv, each opened on 2026-12-25; no answer or table of Manualyst. Every row below was looked up on its page: the words stand in the PDF's text on that page, and pages with tables or two columns were also read as pictures. Zhou et al., Chrupała, and Pasqualetti and Guo print page numbers, which match the count of the file's pages (Zhou et al. print them in the running head from page 2, and Pasqualetti and Guo at the foot from page 2). Berkovich Lahav et al. print none, so the page says "PDF p.".

The papers: https://arxiv.org/abs/2608.25779v3, https://arxiv.org/abs/2609.12306v1, https://arxiv.org/abs/2608.17455v2, https://arxiv.org/abs/2606.12059v2, each CC BY 4.0 (`src/content/papers/*.json`, attribution).

| Paper | Page | Cell | Words on that page |
| --- | --- | --- | --- |
| Chrupała 2026 | p. 14 | Question | "We ask how a colony can move from the direct-pointing code, available on a horizontal comb, to the gravity-referenced code used on a vertical one" |
| Chrupała 2026 | p. 14 | Question: still communicate | "ask whether communication can survive as the comb tilts under that pressure" |
| Chrupała 2026 | p. 1 | Method: selection between colonies | "populations of bee-like agents, with selection acting at the level of colonies" |
| Chrupała 2026 | p. 22 | Method: 1,024 trials for each decoder | "We run 1024 trials per decode variant" |
| Chrupała 2026 | p. 22 | Method: 10 seeds a trial | "Each trial evaluates a panel of J = 10 seeds" |
| Chrupała 2026 | p. 22 | Method: 120 generations | "colonies evolve for 120 generations throughout" |
| Chrupała 2026 | p. 27 | Finding: 95 and 90 of 100 (Table 8) | "Strongest validated candidate per decode over 100 held-out seeds" |
| Chrupała 2026 | p. 27 | Finding: the row itself | "Stable seeds (of 100)" |
| Chrupała 2026 | p. 31 | Limits: direction only | "Only the directional component of the dance is modeled" |
| Chrupała 2026 | p. 31 | Limits: benefit put in from outside | "is an exogenous, fixed-form term (Section 3.7) rather than one derived from a mechanical or thermal account of comb architecture" |
| Chrupała 2026 | p. 7 | Theme 1: computed | "Our goal is not to model bee biology in detail" |
| Chrupała 2026 | p. 22 | Theme 2: two ways of reading | "we run the experiments below with each variant" |
| Chrupała 2026 | p. 1 | Questions: the abstract | "the transition proceeds reliably and without a breakdown of communication" |
| Chrupała 2026 | p. 1 | Questions: the abstract, outside those conditions | "Outside that confluence it remains possible, though rarer" |
| Chrupała 2026 | p. 31 | Questions: page 31 | "This is a claim about what is possible, not what was likely in the actual evolutionary history of Apis" |
| Zhou et al. 2026 | p. 2 | Question | "time-dependent problems without volumetric or temporal discretization" |
| Zhou et al. 2026 | p. 2 | Method: time budget | "We augment each random walk with a time budget" |
| Zhou et al. 2026 | p. 13 | Method: other random-walk methods | "We compare against walk on boundary (WoB) and walk on heat balls (WoHB)" |
| Zhou et al. 2026 | p. 14 | Method: finite elements | "Comparison with the Finite Element Method" |
| Zhou et al. 2026 | p. 15 | Finding: one point | "it launches walks only from the selected probe" |
| Zhou et al. 2026 | p. 15 | Finding: three minutes | "one million shared walks reconstruct this temperature history in about three minutes" |
| Zhou et al. 2026 | p. 15 | Finding: an hour, overestimated | "the FEM solve takes about one hour and overestimates the temperature" |
| Zhou et al. 2026 | p. 15 | Limits: variance | "The primary limitation remains Monte Carlo variance" |
| Zhou et al. 2026 | p. 16 | Limits: constant diffusivity | "Our formulation assumes a linear heat equation with constant diffusivity" |
| Zhou et al. 2026 | p. 15 | Theme 1: public model | "publicly released tokamak model" |
| Zhou et al. 2026 | p. 15 | Theme 1: quote | "rather than a complete thermal-hydraulic model" |
| Berkovich Lahav et al. 2026 | PDF p. 3 | Question | "Our objective is to identify two types of optimal gaits. The first maximizes the net displacement achieved over a single cycle, while the second maximizes Lighthill's energetic efficiency" |
| Berkovich Lahav et al. 2026 | PDF p. 3 | Method: silicone oil | "The fluid is a highly viscous silicone oil" |
| Berkovich Lahav et al. 2026 | PDF p. 3 | Method: camera | "The camera tracks two reflectors attached to the motors" |
| Berkovich Lahav et al. 2026 | PDF p. 4 | Method: two parameters fitted | "fitting these two parameters drastically improves the agreement" |
| Berkovich Lahav et al. 2026 | PDF p. 5 | Method: optimal control | "we now review the formulation of an optimal control problem" |
| Berkovich Lahav et al. 2026 | PDF p. 11 | Finding: 45% | "produces a 45% greater Lighthill's efficiency than the first generally-shaped efficiency-optimal gait" |
| Berkovich Lahav et al. 2026 | PDF p. 11 | Limits, first half | "the optimal gaits identified here have not" |
| Berkovich Lahav et al. 2026 | PDF p. 12 | Limits, second half | "yet been experimentally demonstrated" |
| Berkovich Lahav et al. 2026 | PDF p. 4 | Theme 1: measured | "represent the mean net displacement per cycle X as a function of the gait amplitude" |
| Berkovich Lahav et al. 2026 | PDF p. 9 | Theme 2: circular and square | "compares the performance of these gaits to those of circular and square shaped gaits" |
| Pasqualetti and Guo 2026 | p. 1 | Question | "asking whether that computation can serve as attention" |
| Pasqualetti and Guo 2026 | p. 9 | Method: keyword spotting | "For keyword spotting (KWS), we train transformers" |
| Pasqualetti and Guo 2026 | p. 10 | Method: subject-verb agreement | "At this configuration we compare the mechanisms over 50 seeds each" |
| Pasqualetti and Guo 2026 | p. 11 | Method: language modeling | "We evaluate causal language modeling on two datasets" |
| Pasqualetti and Guo 2026 | p. 10 | Finding: 3 and 12 of 50 | "occur in 3/50 oscillator runs versus 12/50 softmax runs" |
| Pasqualetti and Guo 2026 | p. 12 | Finding: softmax ahead (Table 4) | "the gap decreases from +11.7 PPL at d_osc = 2 to +3.6 PPL at d_osc = 32" |
| Pasqualetti and Guo 2026 | p. 18 | Limits: small models | "Our language-model experiments use small transformers" |
| Pasqualetti and Guo 2026 | p. 18 | Limits: quote | "a full physical realization will face effects we do not model" |
| Pasqualetti and Guo 2026 | p. 16 | Theme 1: from a formula | "Our training and task evaluations compute the equilibrium from its closed form" |
| Pasqualetti and Guo 2026 | p. 18 | Theme 1: left to a follow-up | "whose quantitative study we leave to a hardware-focused follow-up" |
| Pasqualetti and Guo 2026 | p. 8 | Theme 2: same architecture | "uses standard scaled dot-product attention with identical architecture and hyperparameters" |

| Sentence as written on the page | Where it comes from |
| --- | --- |
| Table 8 of Chrupała 2026: 95 stable seeds of 100 (flatten), 90 (unproject) | p. 27, the table, read as a picture |
| Only the robot paper reports measurements of a physical system, and even there the best strokes were not tried | The first theme's four cells above; the page's own reading, given as such |
| Manualyst made an interactive explainer of each paper | `src/content/papers/*.json`; /showcase |

## Manualyst

| Fact as written on the page | Source | Status |
| --- | --- | --- |
| No separate matrix feature; a table is an answer you ask for | No site page or README row names one; CHECK, "Save a table with its sources" ("a table the assistant wrote") | verified in repo |
| From 0.1.17 Save as CSV under a table; the cells without their citations, and a last column, Sources, with the document and page a row cites; empty where a page cannot be read for sure | CHECK, "Save a table with its sources" | verified in repo |
| Check sources reads a table row as a unit, looks up quotes and values with a unit, not bare counts, and is a heuristic | CHECK, "Under an answer", "What it reads" and "Reading the report"; `src/pages/use-cases/research-papers.md`, "How do I check the numbers in an answer?" | verified in repo |
| The kind Research papers; a PDF or a link to one | RESEARCH, "Choosing it" | verified in repo |
| macOS 13 or later; own paid Claude plan, an Anthropic API key, or a model in LM Studio or Ollama | LIMITS; `src/config.ts` REQUIREMENTS | verified in repo |
| The question, the project's context and the pages go to Claude, or to LM Studio or Ollama if you picked a model there | RESEARCH; `src/pages/docs/claude-plan.md`; LIMITS, "Where are my documents kept?" | verified in repo |
| How well it fills in a matrix has not been measured | No measurement on the site or in the README | verified by absence |
| Manualyst does not read Excel files | LIMITS, "Which files and sources can it read?" does not list them | verified in repo |
| Web lookup, ticked for a message, can look for a published version or a correction | RESEARCH, "What it changes" | verified in repo |
