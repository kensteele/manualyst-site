# Facts ledger: docs/patents

App commit: b5000f3, main, read on 2026-12-12. Short names: KIND is the app's `prompts/kinds/patent.md`; ROW-80 is the app
README's Status row "Patent kind, and the Quick Card, Interactive Guide and Animated Explainer buttons (#80)"; UI is the
app's `public/index.html`; SCHEMA is `lib/graphschema.mjs`; PAPERS is this site's `src/content/papers/<slug>.json`.

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| From 0.1.3 | the app's `desktop/release-notes/v0.1.3.md` ("Patents"); `docs/index.md` | verified in repo | 2026-12-12 |
| Granted patents, published applications, file history; A1/A2 against B1/B2 | KIND, bullet 1 | verified in repo | 2026-12-12 |
| Claims apart from description; independent and dependent claims; quote a claim's words; embodiments illustrate | KIND, bullet 2 | verified in repo | 2026-12-12 |
| The locator after the citation: paragraph, column and lines, claim, FIG.; reference numerals tie drawings to text | KIND, bullet 3 | verified in repo | 2026-12-12 |
| No opinion on infringement, validity or patentability; status, ownership, term and fees change | KIND, bullet 4 | verified in repo | 2026-12-12 |
| With web lookup: USPTO Patent Center and Patent Public Search, WIPO and EPO registers, Google Patents, with the date | KIND, bullet 5 | verified in repo | 2026-12-12 |
| A US patent's pages by PDF page; a scan read column by column | `docs/index.md` (patent entry); the app's v0.1.3 notes | verified in repo | 2026-12-12 |
| The patent number as its short name ("US 9256420 B2"); Claude chose Patent by itself for both granted patents | ROW-80 | verified in repo | 2026-12-12 |
| The four suggested questions | UI `patent.ask` (l. 1268-1271) | verified in repo | 2026-12-12 |
| Kind "Patents" under "A set of documents" | UI l. 1090 | verified in repo | 2026-12-12 |
| The patent graph's kinds and relations: claims, depends_on, comprises, elements, steps, figures (shown_in), embodiments, prior art | SCHEMA `patent-1` | verified in repo | 2026-12-12 |
| The buttons cover the problem, how it works with drawings and numbered parts, the independent claims, the key dates | app `lib/browser.mjs` `startArtifacts` COVER.patent | verified in repo | 2026-12-12 |
| Two showcase patents, Fable 5.2 high: builds 2348 s ($14.70) and 2425 s ($17.74), shown as 39 and 40 min; quotes 94 of 94 and 66 of 66 | PAPERS patent-self-update, patent-widget-profiles (`runs`, `check.quotes`); ROW-80 gives 39 and 41 min, $14.70 and $17.74, counting differently | verified in repo | 2026-12-12 |
| An Animated Explainer of US 9,256,420 on 2026-12-12, Opus 5.5 high: 1,000 s, $6.33 | the app README's row "The explainer look" ($6.33); the run record (durationMs 999887) | verified in repo; run record kept by the coordinator | 2026-12-12 |
| A 59-page published application: Quick Card 8.6 min, $5.19, 27 of 30 quotations found, none not found | ROW-80 | verified in repo | 2026-12-12 |
| Drafting 14 to 15 s, $0.12 to $0.21; 54 and 55 drawings 122 to 128 s, $1.26 to $1.32 | PAPERS `runs` | verified in repo | 2026-12-12 |
