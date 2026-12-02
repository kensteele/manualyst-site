# Issue and comment templates

Fill every section. Sources are primary pages read this run, each with its own date or "no date shown,
read YYYY-MM-DD". Name Manualyst's README sections by their headings or Status row names, never their
example text. No em dashes, no owner data (SKILL.md, step 5, has the check).

## A gap, threat or idea (labels: landscape, enhancement)

Title: the gap, stated as what Manualyst lacks or should do ("Check sources reads values and quotes only:
add an opt-in check that the cited page supports the sentence").

```markdown
Found by the landscape research skill on YYYY-MM-DD. Needs the owner's review.

## What other tools do

- **<Tool>** (<version or page>, <date>): <what it does, in its own words where it matters>. [source](<url>)
- ...

## What Manualyst does today

From the app README (<section or Status row name>): <one to three sentences>. Related issues: #n, #m.

## Proposed change

<What to build, where it fits (modules), what stays out, and how it keeps the principles.>

## Rubric

| Criterion | Score | Why |
| --- | --- | --- |
| User value | n/3 | ... |
| Fit | n/3 | ... |
| Effort | n/3 | ... |
| Evidence | n/3 | ... |

Class: gap | threat | idea.

Needs the owner's review: priority, scope and whether to do it at all.
```

## A Claude Code change (labels: landscape, bug)

Title: "Claude Code X.Y.Z: <what changed>".

```markdown
Found by the landscape research skill on YYYY-MM-DD. Needs the owner's review.

## First step

Run `npm run probe` (free) and, if needed, `npm run probe -- --live`.

## What changed

Claude Code X.Y.Z (changelog entry added YYYY-MM-DD, [CHANGELOG.md](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md)):

> <the changelog line, exactly>

Installed here: <`claude --version` output>.

## Why it may touch Manualyst

<Which flag, setting, event or behavior, and where the app relies on it (CLAUDE.md item, file).>

## What to check

- <the probe check or test that would show it>
- <the live check, if any, for #19>

## Rubric

<as above>

Needs the owner's review.
```

## A comment on an existing issue

```markdown
Landscape research, YYYY-MM-DD: new evidence for this issue.

- **<Tool>** (<version>, <date>): <what is new and why it matters here>. [source](<url>)

<One or two sentences on how it changes the options or the estimate.> Needs the owner's review.
```
