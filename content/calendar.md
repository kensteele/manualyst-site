# Content calendar

The schedule and the record of every post on manualyst.com's blog (app issue #93). The coordinator's loop
reads it at each wake-up; a site agent writes posts with the `manualyst-blog` skill
(`.claude/skills/manualyst-blog/`, the owner's local copy, not in this repository) and updates the post's
row. `test/static/calendar.test.mjs` checks this file on every `npm test`.

## Cadence (the owner's policy, 2026-12-02)

- A release gets a post only when it carries something materially new or useful. A release of bug fixes
  only gets none.
- A new showcase or a major feature gets a deep-dive once it has shipped.
- The regular cadence is novel ways to use Manualyst (`novel-use`) and comparisons with other recent and
  evolving tools where Manualyst has the advantage (`comparison`). A comparison needs sourced, dated facts
  about the other tool (its docs, changelog or release notes, with the date checked) and a fair statement
  of where the other tool is better; never a claim about another tool without a source. The sister skill
  `manualyst-landscape` adds `comparison` rows.
- A floor of at least one post every two weeks: no gap of more than 14 days between the target dates of
  consecutive entries from the newest published post on. Every cadence slot is a `novel-use` or a
  `comparison` idea, with its candidate subjects and their sources in the row.
- Every post needs the owner's yes before it goes live. A draft is shown on a Vercel preview only.

## Fields

One entry per table row, in order of target date. Cells never hold a "|"; an empty cell is "-".

- **slug**: the post's file name, `src/content/blog/<slug>.md`.
- **kind**: release, deep-dive, showcase, series, novel-use or comparison (`references/post-kinds.md` in the
  skill).
- **trigger**: what put it on the calendar (a release, a shipped feature, a showcase page, the floor).
- **sources**: where its facts come from, separated by ";" (app issues as #n, app commits as short sha).
- **target**: the target date, YYYY-MM-DD; for a published post, its `pubDate`.
- **status**: idea, drafted, in review, approved or published. Only these five.
  - idea: no post file yet.
  - drafted: the post exists with `draft: true` on its branch; a preview may exist.
  - in review: sent to the owner with the preview link.
  - approved: the owner said yes; still `draft: true` until it is published.
  - published: `draft: false`, live on manualyst.com.
- **branch**, **preview**, **post**: the branch it was written on, `yes` once a Vercel preview of it exists
  (its address goes to the coordinator, never into this file: the repository is public), and the live URL
  (published only).
- **notes**: blockers (open issues that must close first) and anything the next agent needs.

## Folded posts

A post folded into a page has no row below (it has no file), only a line here.

- `manualyst-vs-gemini-notebook` (comparison, published 2026-11-30): folded into `/compare/notebooklm` on
  2026-12-12, the owner's call. Its address redirects there permanently (`vercel.json`); its ledger,
  `content/sources/manualyst-vs-gemini-notebook.md`, says what moved. It was the model for a comparison post:
  the next one is a post of its own subject, not a short version of the comparison page.

## Entries

| slug | kind | trigger | sources | target | status | branch | preview | post | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| building-on-docling | deep-dive | Docling pipeline shipped | #1; #6; app README Status | 2026-11-30 | published | - | - | https://manualyst.com/blog/building-on-docling | - |
| check-sources | deep-dive | Check sources shipped | #27; #49; app README Status | 2026-11-30 | published | - | - | https://manualyst.com/blog/check-sources | Updated 2026-12-02: chat answers are checked from 0.1.4 (ledger: content/sources/check-sources.md). |
| docling-mlx-whisper | series | owner's go-ahead, 2026-11-30 | docling-project/docling pull request 2366; #6 | 2026-11-30 | published | - | - | https://manualyst.com/blog/docling-mlx-whisper | - |
| interactive-artifacts-claude-code | deep-dive | artifacts shipped | #20; #26; #29; app README Status | 2026-11-30 | published | - | - | https://manualyst.com/blog/interactive-artifacts-claude-code | - |
| recordings-cited-transcripts | deep-dive | feature shipped in 0.1.4 (#74) | #74; #87; #92; app 2645b16 README Status rows for #74 | 2026-12-02 | published | - | - | https://manualyst.com/blog/recordings-cited-transcripts | Published on the owner's yes (2026-12-02). Ledger: content/sources/recordings-cited-transcripts.md. No screenshots yet. |
| release-0-1-4 | release | release v0.1.4, 2026-12-02 | app 4674e23 desktop/release-notes/v0.1.4.md; releases v0.1.4; #19 comment 7355200100; #49; #73; #74; #76 | 2026-12-02 | published | - | - | https://manualyst.com/blog/release-0-1-4 | Published on the owner's yes (2026-12-02), Graphify link fixed. Ledger: content/sources/release-0-1-4.md. |
| release-0-1-5 | release | release v0.1.5, 2026-12-03 | app 463a27c desktop/release-notes/v0.1.5.md; releases v0.1.5; #19 comment 7388389902; #61; #87; #92; #95; #104; #110; #111 | 2026-12-03 | published | - | - | https://manualyst.com/blog/release-0-1-5 | Published on the owner's yes (2026-12-03). Ledger: content/sources/release-0-1-5.md. No screenshots. |
| release-0-1-6 | release | release v0.1.6, 2026-12-03 | app 682eb4e desktop/release-notes/v0.1.6.md; releases v0.1.6; #19 comment 7391132420; #95; #128; #129 | 2026-12-03 | published | - | - | https://manualyst.com/blog/release-0-1-6 | Published on the owner's yes (2026-12-03). Ledger: content/sources/release-0-1-6.md. No screenshots. |
| release-0-1-7 | release | release v0.1.7, 2026-12-03 | app d767ae9 desktop/release-notes/v0.1.7.md; releases v0.1.7; #19 comment 7396182199; #131; #114 | 2026-12-04 | published | - | - | https://manualyst.com/blog/release-0-1-7 | Published on the owner's yes (2026-12-04). Ledger: content/sources/release-0-1-7.md. No screenshots. |
| release-0-1-8 | release | release v0.1.8, 2026-12-04 | app bdc884c desktop/release-notes/v0.1.8.md and README Status rows for #120, #122, #132, #133, #135, #136, #144, #146, #157; releases v0.1.8; #19 comment 7429463401; #150; #151 | 2026-12-04 | published | - | - | https://manualyst.com/blog/release-0-1-8 | Published on the owner's yes (2026-12-04), with the site's 0.1.8 update. Ledger: content/sources/release-0-1-8.md. No screenshots. |
| release-0-1-9 | release | release v0.1.9, 2026-12-06 | app 06f8359 desktop/release-notes/v0.1.9.md and README Status rows for #56 and #174, #169, #120, #172, #132; releases v0.1.9; the release lane's record of the 0.1.9 build, to be posted on #19 | 2026-12-06 | published | - | - | https://manualyst.com/blog/release-0-1-9 | Published on the owner's go (2026-12-06), with the site's 0.1.9 update. Drafted at app c979abc and read again at 06f8359. Ledger: content/sources/release-0-1-9.md. No screenshots, no preview. |
| release-0-1-10 | release | release v0.1.10, 2026-12-06 | app 36dec23 desktop/release-notes/v0.1.10.md and README Status rows for the Legal kind and legal sources, #142 (first part), #95, #169 and #181; releases v0.1.10; the release lane's record of the 0.1.10 build | 2026-12-06 | published | - | - | https://manualyst.com/blog/release-0-1-10 | Published on the owner's go (2026-12-06), with the site's 0.1.10 update. Drafted from the lane heads and read again at 36dec23. Ledger: content/sources/release-0-1-10.md. No screenshots, no preview. |
| release-0-1-11 | release | release 0.1.11, 2026-12-11 | app 590ba0f (the build; the notes were added at d5c231a and are unchanged since) desktop/release-notes/v0.1.11.md and README Status rows for #192 (the app's side), #191, #188, #193 and #184; site README, Sign in to download and Private links | 2026-12-11 | published | - | - | https://manualyst.com/blog/release-0-1-11 | Written with the site's 0.1.11 update, before the release was built; the notes and the README rows it rests on are the same at the build's commit (590ba0f). Correct the date if the release slips. No GitHub release exists for it (downloads moved behind sign-in), so it links the download page. No Measured on the release build section, no screenshots, no preview. Ledger: content/sources/release-0-1-11.md. |
| release-0-1-12 | release | release 0.1.12, 2026-12-12 | app 98135e4 desktop/release-notes/v0.1.12.md and README Status rows for #209, #207 and #210 | 2026-12-12 | published | - | - | https://manualyst.com/blog/release-0-1-12 | Written with the site's 0.1.12 update, on the owner's go for the release (2026-12-12). Ledger: content/sources/release-0-1-12.md. No screenshots. |
| release-0-1-13 | release | release 0.1.13, 2026-12-12 | app 7613662 desktop/release-notes/v0.1.13.md and README Status rows for #217, #215 and #216 | 2026-12-12 | published | - | - | https://manualyst.com/blog/release-0-1-13 | Written with the site's 0.1.13 update, on the owner's go for the release (2026-12-12). Ledger: content/sources/release-0-1-13.md. No screenshots. |
| graphify-code-and-document-graphs | deep-dive | features shipped in 0.1.4 (code graphs, #61 part 1) and 0.1.5 (document graphs and the map, #61 part 2, #95) | #61 and its comments; app 2645b16 README Status row for #61; app 528bfb3 README Status rows for #61 part 2 lanes A, B and C and #95, desktop/release-notes/v0.1.5.md, claude-md-refs/document-graphs.md and local-tools-and-code-graphs.md | 2026-12-13 | published | - | - | https://manualyst.com/blog/graphify-code-and-document-graphs | Held from 2026-12-02 until document graphs shipped, then published on the owner's go (2026-12-12: "If we're using graphify in a novel way, worth keeping?", yes), rewritten for 0.1.5 at app 528bfb3; never published before, so its date is the day it was published. Ledger: content/sources/graphify-code-and-document-graphs.md. No screenshots. |
| notebooklm-alternatives-mac | comparison | Semrush keyword research, 2026-12-13: "notebooklm alternatives" and its forms, about 1,600 US searches a month at KD 13 to 26 | elephas.app and elephas.app/pricing (read 2026-12-13); github.com/lfnovo/open-notebook and open-notebook.ai (read 2026-12-13); anythingllm.com and docs.anythingllm.com (read 2026-12-13); support.claude.com article 9517075 and claude.com/download (read 2026-12-13); site /compare/notebooklm (Google's pages read 2026-12-12); app 528bfb3 README Status | 2026-12-13 | published | aiseo-content | yes | https://manualyst.com/blog/notebooklm-alternatives-mac | Written on the owner's go of 2026-12-13 ("apply any valuable findings from semrush into the site content/blog posts"), with the Semrush content changes; the preview is the coordinator's, before the production deploy. Links /compare/notebooklm both ways; its title is the plural, the page's the singular "NotebookLM alternative for Mac". Every fact about another tool is from that tool's own page; re-read each before any update. Ledger: content/sources/notebooklm-alternatives-mac.md. No screenshots. |
| release-0-1-14 | release | release 0.1.14, 2026-12-14 | app 404e684 (the commit the release was built from, tagged v0.1.14; the post was written at 198329a, and nothing it rests on changed between them) desktop/release-notes/v0.1.14.md and README Status rows for the site crawl, the Website kind, light and dark mode and the explainer look | 2026-12-14 | published | - | - | https://manualyst.com/blog/release-0-1-14 | Written with the site's 0.1.14 update on branch release-0.1.14, before the release was built; published with the release on 2026-12-14, built from app 404e684. Ledger: content/sources/release-0-1-14.md. No screenshots, no preview. |
| apple-intelligence-notion-evernote-alternatives-mac | comparison | Semrush checklist P3-4, 2026-12-14: AI answers name Mac apps in "alternatives to Apple Intelligence" prompts (AI Visibility, 2026-12-13); no Google volume measured | apple.com and support.apple.com, notion.com and its help center, evernote.com (each read 2026-12-14; Evernote's help center did not load) | 2026-12-14 | published | seo-semrush | - | https://manualyst.com/blog/apple-intelligence-notion-evernote-alternatives-mac | Written with the Semrush checklist's work (owner, 2026-12-14: "Do all the SEO recommendations"), short and sourced from each vendor's own pages; it says where each tool is better and claims no best. Ledger: content/sources/apple-intelligence-notion-evernote-alternatives-mac.md. Not deployed. |
| release-0-1-15 | release | release 0.1.15, 2026-12-15 | app 678d80e (the commit the release was built from, tagged v0.1.15) desktop/release-notes/v0.1.15.md and README Status rows for #235, #236 and #238 to #244 | 2026-12-15 | published | - | - | https://manualyst.com/blog/release-0-1-15 | Written with the site's 0.1.15 update on the owner's go for the release (2026-12-15). Ledger: content/sources/release-0-1-15.md. No screenshots, no preview. |
| release-0-1-16 | release | release 0.1.16, 2026-12-16 | app 2329c15 (the release commit) desktop/release-notes/v0.1.16.md and README.md Status rows for updates without an account, the phone link, the menu's zips, the doctor and #261; site workers/api/src at be6953c | 2026-12-16 | drafted | post-0.1.16 | - | - | Written before the release was uploaded. The ledger's "Gaps" lists what only the release can settle (sizes, the upload's day, live checks); go through it before publishing. The commit that publishes it also adds its topics to src/lib/release-topics.ts (test/static/guides.test.mjs fails on topics for a post that is not built) and cuts the last 0.1.16 bullet of What's new to 55 words, the most once a post is linked. Ledger: content/sources/release-0-1-16.md. No screenshots, no preview. |
| patents-claim-by-claim | novel-use | cadence slot | site /showcase/patent-self-update and /showcase/patent-widget-profiles with src/content/papers/*.json; #80; 0.1.3 release notes | 2026-12-16 | idea | - | - | - | Candidates: reading a patent claim by claim with the Patent kind; the two explainers on the site, their times, costs and Check sources. |
| recordings-vs-notebook-sources | comparison | cadence slot | Gemini Notebook help pages on audio and YouTube sources (check and date each); site /compare/notebooklm; #48; #74 | 2026-12-30 | idea | - | - | - | Candidates: Gemini Notebook's audio and YouTube sources against cited moments transcribed on the Mac. Say fairly what Gemini Notebook does better (no install, any computer). |
| video-and-manual-together | novel-use | cadence slot | #74 ("a repair walkthrough, maker demos, talks"); a cleared video and document in a scratch library | 2027-01-13 | idea | - | - | - | Candidates: a public-domain or CC BY how-to video beside its printed instructions in one project, answers citing both the page and the moment. Screens from a scratch library only. |
| citations-across-assistants | comparison | cadence slot | Claude API citations docs (no date shown, read 2026-12-03); Gemini API File Search docs (no date shown, read 2026-12-03); OpenAI File Search guide (no date shown, read 2026-12-03); CollateAI App Store listing (1.10, read 2026-12-03); verifiable-rag on PyPI (0.5.2, 2026-05-31); citefact on PyPI (0.3.0, 2026-09-15); #48; #97 | 2027-01-27 | idea | - | - | - | Comparison idea, confirmed by manualyst-landscape on 2026-12-03: the Claude API cites PDF pages 1-indexed (end exclusive), not printed labels; Gemini API File Search may carry a page_number and does not say whether it is the PDF index or the printed label; OpenAI File Search's guide shows an annotation with a file, filename and index, and no page; Collate links into the PDF with highlights and names no page numbers; verifiable-rag cites a page and character span and checks each sentence with local NLI models; citefact checks quotes and claims against cited sources. Manualyst cites the printed label and checks values and quotes (Check sources). Say fairly where others are better (no install, hosted scale, a sentence-level check, #97). Re-read each page and its date before writing. |
| docling-real-world-manual | series | floor; article 1 of the series on #6 | #6; #14; #11; #13 | 2027-02-03 | idea | - | - | - | Blocked by #11 (unverified numbers) and #13 (upstream checks). Rework with building-on-docling, which covers part of it. |
| one-manual-to-500-documents | series | floor; article 2 of the series on #6 | #6; #15; #7; #11 | 2027-02-10 | idea | - | - | - | Blocked by #11. `npm run bench:scale -- --docs 500` reproduces its numbers. |
| series-opener | series | floor; the series opener on #6 | #6; #8; #10 | 2027-02-17 | idea | - | - | - | Blocked by #8 (owner decisions) and #10 (visuals). |
