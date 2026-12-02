# Rubric

Score each new capability on four criteria, 0 to 3, then classify it. Write the scores and one line of
reasoning for each into the issue body and the run log.

## Criteria

| Score | User value (for Manualyst's owners) | Fit with the principles | Effort (inverse: 3 is cheap) | Evidence quality |
| --- | --- | --- | --- | --- |
| 3 | Changes whether an owner gets a right, cited answer, or closes a gap people name | Local-first, runs on the owner's Claude subscription, keeps page citations, adds no npm dependency, sends nothing new off the Mac | Days; fits an existing module | A primary page with a date, and the behavior described in its own words |
| 2 | Clearly useful to many owners or one document kind | Fits with an opt-in (a gated paid run, an optional tool like Docling) | One to two weeks | A primary page without a date, read today |
| 1 | Nice to have, or for a few | Needs a new runtime, a hosted service, or weakens a principle | A month or more, or a new platform | Vendor marketing, a demo, a single forum post |
| 0 | None for manuals and documents | Conflicts with a principle (accounts on a Manualyst server, sending the library away, image or video models) | Not feasible with `claude -p` | A search snippet, a third-party summary, or memory |

The principles come from the app: local-first (the library stays on the Mac), the owner's own Claude
subscription through Claude Code, page citations to the printed page, no npm dependencies in the core,
and privacy (nothing leaves the computer that the README does not list).

## Classes

- **Gap**: another tool does something Manualyst's owners would want, and Manualyst does not.
- **Threat**: a change that weakens a differentiator in #48 (a competitor now cites printed pages, checks
  its sources, runs locally on a Mac), or a platform change that takes away something the app relies on.
- **Idea worth borrowing**: a technique or design that would make an existing Manualyst feature better.
- **Nothing**: no value for manuals and documents, a "Won't copy" item without new evidence, or a change
  the app already has.

## The bar for a new issue

All of these:

- evidence 2 or 3 (a primary page read this run);
- user value 2 or 3;
- fit 2 or 3 (a fit of 1 is a comment on #48, never an issue);
- no existing issue covers it (open or closed): then it is a comment there;
- within the caps (3 per run, 7 in a rolling week).

A Claude Code change that may break the app always clears the bar (evidence: the changelog line), within
the caps; if the caps are full, comment on #19 instead and file it on the next run.

Threats without a proposed change are a single comment on #48 per run, listing each with its source.

## Effort guide

Name the app modules a change would touch (from the README's Layout and the CLAUDE.md items), and say
whether it needs a live check (#19), a new optional tool in setup, or a paid run gated like enrich.
