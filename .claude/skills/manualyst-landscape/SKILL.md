---
name: manualyst-landscape
description: This skill should be used when the user or the coordinator's loop asks "what's new with competitors", "run the landscape check", "landscape research", "gap check", "research tools", "what changed in Claude Code", "check the Claude Code changelog", "anything new in NotebookLM", "scan document AI tools", or asks for the daily landscape run for Manualyst. It checks Claude Code and the tools Manualyst competes with or learns from, judges each new capability, files at most 3 reviewed GitHub issues on kensteele/manualyst, feeds comparison ideas to the blog calendar and logs the run.
version: 0.1.0
---

# Landscape research for Manualyst

Manualyst (app repository `kensteele/manualyst`) is a local-first Mac app that answers from the owner's
manuals, documents, papers, patents and recordings with page citations, through the owner's own Claude Code
subscription. This skill keeps a dated watch on Claude Code (which every answer runs through) and on the
tools Manualyst competes with or could learn from, and turns real, sourced changes into issues for the
owner's review. It runs daily, usually from the coordinator's loop. A day with nothing new is short.

## Ground rules

- Every `gh issue` and `gh label` call names the app repository: `-R kensteele/manualyst`. Run git and
  file edits in this site repository with `git -C <repo>` or `cd <repo> &&`, never from another folder.
- Never read or change `~/projects/manualyst`, `~/projects/manualyst-site` or the owner's app folder. Read
  the app's files with `gh api repos/kensteele/manualyst/contents/<path> --jq .content | base64 -d`.
- A claim about another tool needs a primary source read this run (its changelog, release, help page or
  docs), with that page's date, or "no date shown, read YYYY-MM-DD". A search snippet, a third-party blog
  or memory is a lead, never a source.
- Never start a model run: no `claude -p`, no `npm run probe`, no paid check. `claude --version` is the
  only Claude Code command this skill runs.
- Never put Ford, Bronco, a VIN, an order guide or anything from the owner's library, profiles or chats in
  an issue, comment or query. Search queries name the other tools only.
- No em dashes in anything written (issues, comments, references). Paraphrase quoted titles that have one.
- Caps: at most 3 new issues per run, and at most 7 in any rolling 7 days (count `landscape` issues created
  in the last 7 days before filing). Comments on existing issues are not capped but must add new evidence.
- Never print secrets. Commit only this skill's own files; never push main, never deploy.

## Procedure

### 0. Prepare (2 minutes)

1. Read `references/tracked-tools.md` and the newest entries of `references/runs.md`. The window of this
   run is everything dated after each row's "last checked".
2. Count the rolling cap:
   `gh issue list -R kensteele/manualyst --label landscape --state all --search "created:>=<today-6d>"`.
3. Read what Manualyst does today: the app README's Status table (`README.md` via `gh api`), epic #48
   (`gh issue view 48 -R kensteele/manualyst`), especially its "Won't copy, and why" table, and the issue
   titles (`gh issue list -R kensteele/manualyst --state all --limit 300`).

### 1. Claude Code, every run

Follow `references/claude-code-watch.md`. In short: `claude --version`; read the official changelog
(https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md) for every version after the
one the tracked row names; check each entry against the dependency list there; compare new model ids with
`DEFAULT_MODELS` in the app's `lib/claude.mjs`. Anything that may break Manualyst is an issue labelled
`landscape` and `bug` titled "Claude Code X.Y.Z: ...", whose first step is "run `npm run probe` (free)
and, if needed, `npm run probe -- --live`". A new Anthropic model is an issue too, labelled `landscape` and
`enhancement`, with the same first step. New capabilities worth adopting (a flag, a tool, an effort level)
are judged like any other finding.

### 2. Discover

For each row of the tracked list, check its primary sources:

- Open-source tools: `gh api repos/<owner>/<repo>/releases?per_page=5` (tag, date, notes). Note a
  moved repository (the API answers with the new `full_name`).
- Hosted tools: the official release notes, help or blog page in the row.

Then search for new tools with WebSearch (standard mode first; extended only for a lead worth it), one or
two queries per category: hosted notebooks, local document assistants, manual Q&A, extraction,
transcription, graph RAG, citation checking. Add a new tool to the list only after a primary source is read.
Report only what is new since the row's last check.

### 3. Judge

Score each new capability with `references/rubric.md`: user value, fit with Manualyst's principles
(local-first, the owner's own Claude subscription, page citations, no npm dependencies, privacy), effort,
evidence. Classify it as a gap, a threat, an idea worth borrowing, or nothing. A capability in #48's
"Won't copy" table is nothing, unless the run has new dated evidence that changes its reason: then it is a
comment on #48.

### 4. Dedupe

Before filing, search open and closed issues by the tool's name and two or three keywords:
`gh issue list -R kensteele/manualyst --state all --search "<words> in:title,body"`. When an issue already
covers it, comment there with the new dated evidence instead (template in `references/issue-template.md`).
Competitor and threat notes without a proposed change go as one comment on #48.

### 5. File

1. Make sure the label exists: `gh label list -R kensteele/manualyst | grep -q '^landscape'` or
   `gh label create landscape -R kensteele/manualyst --description "Found by the landscape research skill; needs the owner's review" --color 0E8A16`.
2. Write the body to a scratch file from `references/issue-template.md`. Check it:
   `perl -CSD -ne 'print "$.: $_" if /\x{2014}|ford|bronco|\bvin\b|order guide/i' <file>` must print nothing.
3. `gh issue create -R kensteele/manualyst --title "<the gap, stated>" --label landscape --label enhancement --body-file <file>`
   (Claude Code breakage: `--label landscape --label bug`). Never a priority label: the owner sets it.
4. Only what meets the filing bar in the rubric. A run that files nothing is a good run.

### 6. Feed the blog

When a finding shows a fair, sourced advantage for Manualyst (or a fair loss worth explaining), and
`content/calendar.md` exists on this branch, add an `idea` row following that file's "Fields" section:
kind `deep-dive` (the calendar allows release, deep-dive, showcase, series), trigger
"landscape: comparison with <tool>", sources the dated pages, a target date that keeps the table in order,
and notes starting "Comparison idea:". Run `npm test` after editing the calendar. If the file is missing,
list the idea in the run log and the report instead.

### 7. Log and update

1. Update each checked row of `references/tracked-tools.md`: "last checked" to today, and "last notable
   change" when one was found (date first). Claude Code stays the first row.
2. Append a run to `references/runs.md` (format at the top of that file): queries, tools checked (a quiet
   tool is "no change"), Claude Code versions read, issues filed, comments, blog ideas, the cap count.
3. `npm test`, then commit both files with "Landscape run YYYY-MM-DD" and the session's trailer lines.
4. Report: issues filed (URLs), comments (URLs), Claude Code notes, blog ideas, and what was skipped and why.

A day with nothing new: steps 0 to 2, a "no change" line per tool in the log, no issue, a one-line report.

## Additional resources

- **`references/tracked-tools.md`**: the dated list of tools, sources and last changes.
- **`references/claude-code-watch.md`**: what Manualyst depends on in Claude Code, and how to read a release.
- **`references/rubric.md`**: scores, classes and the bar for filing.
- **`references/issue-template.md`**: the issue, Claude Code issue and comment templates.
- **`references/runs.md`**: the run log, newest last.
- `test/static/landscape.test.mjs` checks this skill's files on every `npm test`.
