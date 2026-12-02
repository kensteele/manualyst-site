# Content calendar

The schedule and the record of every post on manualyst.com's blog (app issue #93). The coordinator's loop
reads it at each wake-up; a site agent writes posts with the `manualyst-blog` skill
(`.claude/skills/manualyst-blog/`) and updates the post's row. `test/static/calendar.test.mjs` checks this
file on every `npm test`.

## Cadence

- Every app release gets a release post, drafted the day the release is out.
- Every new showcase or major feature gets a deep-dive once it has shipped.
- A floor of at least one post every two weeks, taken from the backlog: no gap of more than 14 days between
  the target dates of consecutive entries from the newest published post on.
- Every post needs the owner's yes before it goes live. A draft is shown on a Vercel preview only.

## Fields

One entry per table row, in order of target date. Cells never hold a "|"; an empty cell is "-".

- **slug**: the post's file name, `src/content/blog/<slug>.md`.
- **kind**: release, deep-dive, showcase or series (`references/post-kinds.md` in the skill).
- **trigger**: what put it on the calendar (a release, a shipped feature, a showcase page, the floor).
- **sources**: where its facts come from, separated by ";" (app issues as #n, app commits as short sha).
- **target**: the target date, YYYY-MM-DD; for a published post, its `pubDate`.
- **status**: idea, drafted, in review, approved or published. Only these five.
  - idea: no post file yet.
  - drafted: the post exists with `draft: true` on its branch; a preview may exist.
  - in review: sent to the owner with the preview link.
  - approved: the owner said yes; still `draft: true` until it is published.
  - published: `draft: false`, live on manualyst.com.
- **branch**, **preview**, **post**: the branch it was written on, the Vercel preview URL, and the live URL
  (published only).
- **notes**: blockers (open issues that must close first) and anything the next agent needs.

## Entries

| slug | kind | trigger | sources | target | status | branch | preview | post | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| building-on-docling | deep-dive | Docling pipeline shipped | #1; #6; app README Status | 2026-11-30 | published | - | - | https://manualyst.com/blog/building-on-docling | - |
| check-sources | deep-dive | Check sources shipped | #27; app README Status | 2026-11-30 | published | - | - | https://manualyst.com/blog/check-sources | Says chat answers are not checked yet; 0.1.4 changed that (the release post says so). |
| docling-mlx-whisper | series | owner's go-ahead, 2026-11-30 | docling-project/docling pull request 2366; #6 | 2026-11-30 | published | - | - | https://manualyst.com/blog/docling-mlx-whisper | - |
| interactive-artifacts-claude-code | deep-dive | artifacts shipped | #20; #26; #29; app README Status | 2026-11-30 | published | - | - | https://manualyst.com/blog/interactive-artifacts-claude-code | - |
| manualyst-vs-gemini-notebook | deep-dive | compare page | #48; Google's own pages | 2026-11-30 | published | - | - | https://manualyst.com/blog/manualyst-vs-gemini-notebook | - |
| release-0-1-4 | release | release v0.1.4, 2026-12-02 | app 4674e23 desktop/release-notes/v0.1.4.md; releases v0.1.4; #19 comment 7355200100; #49; #73; #74; #76 | 2026-12-03 | drafted | site-blog | https://manualyst-site-n7c4728yw-ringzero.vercel.app | - | Ledger: content/sources/release-0-1-4.md. Waiting for the owner's yes. |
| recordings-cited-transcripts | deep-dive | feature shipped in 0.1.4 (#74) | #74; app README Status rows for #74; site /docs/recordings | 2026-12-10 | idea | - | - | - | Use a cleared recording (the CC BY NASA video in #74's Status row), never the owner's. |
| check-sources-for-answers | deep-dive | feature shipped in 0.1.4 (#49) | #49; #73; #89; #90; app README Status row for #49 | 2026-12-17 | idea | - | - | - | Follow-ups #89 and #90 are limits to name. |
| patent-self-update-explainer | showcase | showcase page /showcase/patent-self-update | site src/content/papers/patent-self-update.json; #80 | 2026-12-31 | idea | - | - | - | One of the two patent explainers on the site since 2026-12-01. |
| code-graphs | deep-dive | feature shipped in 0.1.4 (#61 part 1) | #61; app README Status row for #61; app CLAUDE.md code graphs | 2027-01-07 | idea | - | - | - | Optional feature for local tools; say what is from the source. |
| patent-widget-profiles-explainer | showcase | showcase page /showcase/patent-widget-profiles | site src/content/papers/patent-widget-profiles.json; #80 | 2027-01-14 | idea | - | - | - | The second patent explainer. |
| docling-real-world-manual | series | floor; article 1 of the series on #6 | #6; #14; #11; #13 | 2027-01-21 | idea | - | - | - | Blocked by #11 (unverified numbers) and #13 (upstream checks). Rework with building-on-docling, which covers part of it. |
| one-manual-to-500-documents | series | floor; article 2 of the series on #6 | #6; #15; #7; #11 | 2027-01-27 | idea | - | - | - | Blocked by #11. `npm run bench:scale -- --docs 500` reproduces its numbers. |
| series-opener | series | floor; the series opener on #6 | #6; #8; #10 | 2027-02-03 | idea | - | - | - | Blocked by #8 (owner decisions) and #10 (visuals). |
