---
name: manualyst-blog
description: This skill should be used when the user or the loop asks to "write a blog post", "draft the release post", "draft the post for vX.Y.Z", "write a deep-dive on <feature>", "write up a showcase", "draft the next post from the calendar", "review a blog draft", "publish an approved post", or "update the content calendar" for manualyst.com. It is the whole procedure for a post on the Manualyst site, from the calendar entry and its sources to a draft on a branch, a Vercel preview and the owner's approval, and it covers the voice, the facts rules, the frontmatter, the media, the checks and the approval gate.
version: 0.1.0
---

# Writing a post for the Manualyst blog

The blog lives in this repository (`src/content/blog/`, one Markdown file per post, schema in
`src/content.config.ts`). The schedule and the record of every post is `content/calendar.md`. A post is
drafted by an agent, checked, shown on a Vercel preview, and goes live only after the owner says yes.

Load the references as the steps below call for them:

- **`references/voice.md`**: the owner's voice and structure rules, adapted for the site.
- **`references/sources.md`**: where facts may come from, how to read them, the facts ledger, and what is
  never public.
- **`references/post-kinds.md`**: release, feature deep-dive, showcase and series article: what each
  covers, its trigger and its shape.
- **`references/post-template.md`**: the frontmatter, a skeleton for the body, and the markup for images
  and the Open Graph image.
- **`scripts/rehearse.mjs`**: the publish rehearsal. It builds a throwaway copy with the post approved and
  runs the checks the normal suite cannot run on a draft.

## Hard rules

1. **Facts only from sources a reviewer can open.** The app repository at a named commit, its release
   notes, issues and their comments, the release record on the public releases repository, and numbers
   measured and posted on an issue. Nothing from memory, from a brief or from another post. Every number
   gets a line in the post's facts ledger, `content/sources/<slug>.md`.
2. **Never public.** The rules in `scripts/check-content.mjs` hold for every post: read its `rules` list
   before writing. In words: nothing about the first project's vehicle or its maker, none of its dealer
   ordering documents, no vehicle identification or serial numbers, none of the owner's library text,
   document titles or chats, no local paths, keys, tunnel or owner links, and no email address or personal
   handle. The app repository
   and its issues are private: link them nowhere in a post.
3. **No em dashes**, in the post, the ledger, the calendar and commit messages. No en dash standing in for
   one either.
4. **Never production without the owner's yes.** A post is drafted with `draft: true`, on a branch, and
   shown on a Vercel preview. Nothing is merged to main or deployed with `--prod` until the owner has
   approved that post, relayed by the coordinator. Release posts follow the same gate until the owner
   says otherwise.
5. **Only the post's own files change**: the post, its media under `public/`, its Open Graph image, its
   ledger and its calendar row. Layouts, components, styles, other posts and `src/config.ts` are out of
   bounds; if one must change, stop and report.

## Procedure

### 1. Pick the entry

Read `content/calendar.md`. Take the entry the coordinator named, or else the earliest entry with status
`idea` whose target date has come and whose notes name no open blocker. A new app release, a new showcase
or a major feature without an entry gets one first (the cadence rules are in the calendar's header). Note
the entry's kind and load its section of `references/post-kinds.md`.

### 2. Gather the sources and write the ledger

Follow `references/sources.md`. Read the app repository at a named commit (the release commit for a
release post) with `gh api` or a fresh clone in a temporary folder, never a checkout someone is working in.
Read the issues and comments the entry names. Write `content/sources/<slug>.md` before the post: one line
per fact, with the source and how to open it. A fact without a line does not go into the post.

### 3. Write the post

Make a branch named `blog/<slug>` from an up-to-date main. Copy the skeleton in
`references/post-template.md` into `src/content/blog/<slug>.md` and write the post in the voice of
`references/voice.md`:

- First paragraph: what changed or what was built, with no scene-setting. Second: the hard numbers. Third:
  what the reader takes from it.
- Section headings state findings, not labels.
- A section that names what does not work yet. Limits are stated as plainly as results.
- No summary at the end and no call to action of its own: the layout's closing card is the call to action.
- Link the release on the public releases repository, the site's own pages (`/docs/...`, `/showcase/...`)
  and published posts only. Linking a draft post makes the production build fail, by design.

Release posts never write the app's name or the word "version" right before a version number ("Manualyst
0.1.4", "version 0.1.4"): `test/lib/version.mjs` fails any page that does so for anything but the current
release, so the post would break the build on the next release. Write the bare number ("0.1.4", "the 0.1.4
release", "on 0.1.2 or 0.1.3"). A source-only feature (see `test/static/claims.test.mjs`) says "source" in
the same paragraph or list item.

### 4. Media and the Open Graph image

Load the `ui-ux-pro-max:ui-ux-pro-max` skill for anything visual. Every image or clip has a light and a
dark poster in WebP, alt text that carries the numbers shown, and a caption that states the finding.
Screens come only from projects cleared for publication (public-domain or openly licensed documents,
invented documents); never from the owner's library. A post with no image of its own is fine; say so in the
handover.

Every post has an Open Graph image, `public/og/<slug>.png`, rendered by `node scripts/make-og.mjs` (the
first tag becomes its eyebrow). That script renders every page's image again: restore the ones that are not
this post's (`git restore public/og` after keeping the new file), so only one image changes.

### 5. Check

Run, in this order (details and the reasons in `references/post-template.md`, "Checks"):

1. Mechanical: `grep -nP "\x{2014}|\x{2013}"` over the post, the ledger and the calendar returns nothing;
   the title is at most 90 characters and the description 50 to 220 (the schema's limits); the word count
   fits the kind.
2. Facts: every number and claim in the post has a ledger line; re-read each source once more.
3. `npm test` (static checks on a production build, where the draft is absent, plus the approved-copy
   build in `test/static/site.test.mjs`, which builds the draft as approved and checks its links, metadata
   and JSON-LD; and `test/static/calendar.test.mjs`).
4. `node .claude/skills/manualyst-blog/scripts/rehearse.mjs <slug>`: the publish rehearsal. It builds a
   throwaway copy with the post approved, runs the version and source-only checks on its page, takes
   full-page screenshots at 390 and 1440 px in light and dark with a check for sideways scroll, and runs
   Lighthouse on the post against the site's budgets. Look at every screenshot.
5. `npm run test:browser` and `npm run test:lighthouse`, or `npm run test:all`, last: a drafts build left in
   `dist/` would break any `--no-build` run.

Check the machine's load (`uptime`) before the browser runs and Lighthouse, and wait while it is high.
Stop any server by its PID, never by name.

### 6. Preview and hand over

Commit on the branch (commit messages without em dashes, with the session's attribution lines). Deploy a
preview from the worktree, never production:

```bash
vercel deploy --cwd <worktree> --scope ringzero
```

A worktree needs the Vercel link first: copy `.vercel/project.json` and `.vercel/README.txt` from the
owner's linked checkout into the worktree's `.vercel/` (git-ignored). The preview build has
`VERCEL_ENV=preview`, so it shows drafts with a Draft banner and `noindex`. Previews sit behind Vercel's
login; the owner sees them signed in.

Update the calendar row: status `drafted` (or `in review` once it is sent to the owner), the branch, the
preview URL. Report to the coordinator: the preview URL, the post's title and word count, the ledger's
path, the test results with Lighthouse numbers, the screenshot paths, and anything left open. The
coordinator reviews the draft against the ledger and asks the owner.

### 7. Publish, only after the owner's yes

When the coordinator relays the owner's yes for this post:

1. Set the calendar status to `approved`, apply the owner's notes, and set `pubDate` to the day it goes live.
2. Set `draft: false` in the frontmatter, the calendar status to `published`, the post cell to
   `https://manualyst.com/blog/<slug>`, and the target date to the `pubDate`.
3. If this post is now the newest one, the browser and Lighthouse checks that name the newest post
   (`test/browser/motion.test.mjs` `PAGES`, `scripts/lighthouse.mjs` `PAGES`) still point at the older one;
   ask the coordinator whether to move them, since those files are not the post's own.
4. `npm run test:all` green, then merge to main and deploy production, as the coordinator directs:
   `vercel deploy --cwd <checkout> --scope ringzero --prod`.

If the owner sends the post back, keep `draft: true`, apply the notes on the same branch, deploy a new
preview and update the calendar row.

## When reviewing a draft

Open `content/sources/<slug>.md` beside the post. For every number and named claim in the post, find its
ledger line and open the source. Check the voice rules in `references/voice.md`, the never-public rules,
the version wording above, and that the limits section exists. Report each problem with the sentence it is
in and the source that contradicts it.
