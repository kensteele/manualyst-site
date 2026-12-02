# Post kinds

Four kinds, the same as the calendar's `kind` column. Each has a trigger, its main sources and a shape.
The voice and the length ranges are in `voice.md`.

## release

**Trigger:** every app release on kensteele/manualyst-releases. One post per release, drafted the day the
release record exists.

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

Link the release page on GitHub (`https://github.com/kensteele/manualyst-releases/releases/tag/vX.Y.Z`),
`/download/mac`, `/whats-new` and the docs page of each feature. Never "Manualyst X.Y.Z" or "version X.Y.Z"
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

## series

**Trigger:** the backlog floor (at least one post every two weeks) once the article's blockers are closed.
The article series is planned on #6, with one issue per article and issues for its blockers.

**Sources:** the article's issue, its evidence ledger as recorded on the issue, the benchmark or test the
article reproduces (re-run it and say "verified by re-run"), and the upstream checks the issue requires
before anything is called new.

**Shape:** the longest kind. The full structure in `voice.md`: opening, context with a cleared example, two
technical stories, the guardrail, what it is not, what it shows. End with a pointer to the next article only
if that one is published.

A series article on the site is the canonical version. A LinkedIn version, with its own packaging, is the
owner's to make and is not part of this procedure.
