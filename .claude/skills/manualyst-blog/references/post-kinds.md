# Post kinds

Six kinds, the same as the calendar's `kind` column. Each has a trigger, its main sources and a shape.
The voice and the length ranges are in `voice.md`.

The owner's cadence policy decides which kinds fill the calendar: releases only when they carry something
materially new or useful (bug-only releases get no post); deep-dives when a major feature or showcase
ships; and the regular two-week cadence from `novel-use` and `comparison` posts.

## release

**Trigger:** an app release (from 0.1.11 on Manualyst's own service, behind sign-in) that carries something materially new or
useful (a feature, a new kind of source, a change in what the user does). A release of bug fixes only gets
no post. One post per qualifying release, drafted the day the release record exists.

**Sources:** `desktop/release-notes/vX.Y.Z.md` at the release commit (the commit the release was built
from; the releases record and the site's What's new comment name it), the release record, the README's
Status rows for the features in it, the issues those rows name, and any live measurement posted on #19 for
that release.

**Shape:**

1. Opening (three paragraphs): what this release adds, in one sentence per headline feature; the numbers
   that matter (sizes, limits, measured times); who should update and how.
2. One section per headline feature, headed by what it now does for the reader. Each says how to use it,
   what it needs, and one fact the release notes or an issue give that the What's new page does not.
3. A section on what was measured on this release, if #19 has live checks for it, with their conditions.
4. "Fixed": a short list, in the release notes' words.
5. "Updating": who gets it in the app and who downloads it once, from the release notes.
6. "Known limits": the release notes' list, plus any limit an issue states.

Link `/download/mac`, `/whats-new` and the docs page of each feature. There is no release page to link: from
0.1.11 a release is handed out by the site's download page to a signed-in account, and the GitHub releases of
0.1.0 to 0.1.10 were deleted. "Updating" says that a copy at 0.1.10 or earlier downloads the new one once. Never "Manualyst X.Y.Z" or "version X.Y.Z"
in the text (see SKILL.md, step 3). Tags: `Releases` first, then existing feature tags.

## deep-dive

**Trigger:** a major feature has shipped in a release (its issue closed, its Status row Working), or the
owner asks for one. One post per feature.

**Sources:** the feature's issue and every comment, its README Status row, its docs page on the site, the
code and tests at the release commit, measurements on #19 or the issue.

**Shape:** the opening; what it does, on a cleared example; two technical stories (problem, before,
change, after, the test that guards it), one with the exhibit; the guardrail (what is enforced and which
test pins it); what it does not do yet; what it shows for a team building with agents.

## showcase

**Trigger:** a new page under `/showcase/` (an explainer the app made, with its runs). One post per
explainer or per group of explainers made the same way.

**Sources:** the showcase page and its data file in this repository (`src/content/papers/`), the issue the
explainer came from, the run times and costs recorded there, and the Check sources report shown on the page.
The document must be cleared for publication (public domain, openly licensed, a patent).

**Shape:** what the app was asked, and what it made; how long it took and what it cost
(API-equivalent); what Check sources found; what a reader can do with the explainer; what it got wrong or
left out. Link the showcase page; embed its clip's light and dark posters only if they already exist.

## novel-use

**Trigger:** the regular cadence. A way of using Manualyst that a reader would not guess from the home
page: a patent read claim by claim, a repair video and its manual in one project, a paper's statistics
checked against its tables.

**Sources:** a project cleared for publication (public domain, openly licensed, a patent, invented
documents), run in a scratch library on a fresh clone of the app, never the owner's; the showcase pages and
their data files; the issues that measured the runs.

**Shape:** what the reader wants to get done; the project and the questions, step by step, as a user does
them; what came back, with the citations and what Check sources found; the time and cost (API-equivalent);
where it fell short. Screens from the scratch library, in light and dark.

## comparison

**Trigger:** the regular cadence, or a change in another tool (a release, a new feature) that touches what
Manualyst does. The sister skill `manualyst-landscape` proposes these as calendar rows.

**Sources:** for the other tool, its own docs, changelog or release notes, each with the URL and the date it
was checked, in the ledger; never a review, a forum post or memory. For Manualyst, the usual sources at a
named commit. A fact about the other tool that has no dated source does not go in.

**Shape:** the job both tools are used for; what each does, side by side, every line about the other tool
sourced and dated; where Manualyst has the advantage, and why; where the other tool is better, stated
fairly and without hedging; when to use which, or both. The site's `/compare/notebooklm` page and
`manualyst-vs-gemini-notebook` post are the model. Recheck every fact about the other tool on the day of
publishing; tools change fast.

## series

**Trigger:** the backlog floor (at least one post every two weeks) once the article's blockers are closed.
The article series is planned on #6, with one issue per article and issues for its blockers.

**Sources:** the article's issue, its evidence ledger as recorded on the issue, the benchmark or test the
article reproduces (re-run it and say "verified by re-run"), and the upstream checks the issue requires
before anything is called new.

**Shape:** the longest kind: the deep-dive shape above, with more room for the evidence (a reproduced
benchmark or test as the exhibit). End with a pointer to the next article only
if that one is published.

A series article on the site is the canonical version. A LinkedIn version, with its own packaging, is the
owner's to make and is not part of this procedure.
