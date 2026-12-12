# Sources and facts

Every fact in a post comes from a source a reviewer can open, and every one is written down in the post's
facts ledger before it goes into the post.

## Where facts may come from

| Source | How to read it | Cite it in the ledger as |
| --- | --- | --- |
| The app repository, kensteele/manualyst, at a named commit | `gh api "repos/kensteele/manualyst/contents/<path>?ref=<sha>" --jq .content \| base64 -d`, or a fresh `git clone` into a temporary folder and `git checkout <sha>`. Never read a checkout someone is working in. | `app <short sha> <path>` (with the line or section) |
| The release notes | `desktop/release-notes/vX.Y.Z.md` at the release commit | `app <sha> desktop/release-notes/vX.Y.Z.md, <section>` |
| The README's Status table, CLAUDE.md, code comments | at the same named commit | `app <sha> README.md Status, <row>` |
| Issues and their comments | `gh issue view <n> -R kensteele/manualyst --comments`, or `gh api repos/kensteele/manualyst/issues/comments/<id>` for one comment | `#<n>` or `#<n> comment <id>` with its date |
| Measured numbers | the comment that posted them, for example the live checks on #19 | `#19 comment <id> (<date>)`, with the conditions it states |
| The release record | From 0.1.11 a release is not on GitHub: its files are on Manualyst's own service, for a signed-in account. Use the release lane's record of the build (the coordinator has it, or it is posted on #19) and the site's `src/config.ts` `APP_RELEASED`. The ledgers of 0.1.4 to 0.1.10 cite `releases vX.Y.Z`, the public GitHub releases that were deleted after 0.1.11 | `the release lane's record of the X.Y.Z build (<date>)` |
| The site itself | its own pages in this repository | `site <path>` |
| Another project (Docling, Claude Code, Graphify) | its tracker, docs or release, looked up on the day | the URL and the date looked up |

Not sources: memory, a brief, a chat, another post (go to what that post cited), a number "everyone knows".

## The facts ledger

Write `content/sources/<slug>.md` before the post. It is committed with the post but never built (it is
outside `src/`), so it may name the private app repository's issues and commits; the post may not.

```markdown
# Facts ledger: <slug>

App commit: <full sha> (<what it is, such as the 0.1.4 release commit>)
Read on: <date>

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| <the sentence or number> | <source, as in the table above> | verified in repo |
```

Status words, one per line:

- **verified in repo**: stated in a commit's file, release notes, README, code or a comment, not re-run.
- **verified by re-run**: the command was run again and reproduced the number (name the command).
- **measured live**: from a live check posted on an issue, with its conditions.
- **author's statement**: only for the owner's own decisions and reasons, written in his words on an issue
  or in the repository (cite where). Never for a number or for how the app behaves.
- **unverified**: may not appear in a post. Find a source or cut the fact.

## Rules for numbers

1. Say what a number measures: "57 of 71 values found on the cited page", not "80% accurate".
2. Units and conditions travel with the number: the model, the machine, how many runs at a time.
3. Keep measured ranges as ranges ("5 to 9 minutes"). No invented point estimates and no rounding that
   flatters.
4. Costs are what Claude Code reports, API-equivalent, while the owner runs on a subscription. Say so wherever
   a cost appears.
5. Numbers from different machines or runs are not mixed into one table.
6. A feature is described as shipped only when the release notes or the README's Status table say it works.
   Built but not checked live is a preview; from the source is "from the source".
7. A measurement of an older feature on a newer release says both ("measured on 0.1.4 with the buttons
   0.1.3 added").
8. A sample measured in the owner's library is described by its shape only ("a 31-page research paper", "a
   project of three documents"), never by a document's title or maker.

## Never public

`scripts/check-content.mjs` fails a build that has any of these in `dist/`, and `test/static/blog-skill.test.mjs`
runs the same rules over this skill, the calendar and the ledgers. Read its `rules` list before writing.
What it cannot catch is on the reviewer:

- the first project's vehicle and its maker, its manual's pages, figures or text, and its dealer ordering documents;
- vehicle identification numbers, serial numbers, addresses;
- the owner's library: document titles, page text, chats, profiles, anything from its data folder;
- local paths, temporary folders, keys, tunnel links, links that carry a key, claude.ai publish links;
- the owner's email and handles (the public repositories the site already links are fine);
- links to the private app repository or its issues (a release post links the site's own `/download/mac`);
- other people's documents unless their license allows it (public domain, CC BY), with the license named.

Screens and examples come from projects cleared for publication: US government works such as IRS forms,
openly licensed research papers, patents, and invented documents.
