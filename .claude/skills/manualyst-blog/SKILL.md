---
name: manualyst-blog
description: This skill should be used when the user or the loop asks to "write a blog post", "draft the release post", "draft the post for vX.Y.Z", "write a deep-dive on <feature>", "write up a showcase", "draft the next post from the calendar", "review a blog draft", "publish an approved post", or "update the content calendar" for manualyst.com. It is the whole procedure for a post, from a calendar entry and its sources to a draft, a Vercel preview and the owner's approval.
version: 0.1.0
---

# Writing a post for the Manualyst blog

The blog lives in this repository (`src/content/blog/`, one Markdown file per post, schema in
`src/content.config.ts`). The schedule and the record of every post is `content/calendar.md`. A post is
drafted by an agent, checked, shown on a Vercel preview, and goes live only after the owner says yes.

The **coordinator** is whoever assigned the post (the loop's coordinating agent, as a rule): it names the
entry and the branch, reviews the draft and relays the owner's answer. With no coordinator, report to the
owner directly and wait for the answer; never take silence as a yes.

Load the references as the steps below call for them:

- **`references/voice.md`**: the owner's voice and structure rules, adapted for the site.
- **`references/sources.md`**: where facts may come from, how to read them, the facts ledger, and what is
  never public.
- **`references/post-kinds.md`**: release, feature deep-dive, showcase and series article: what each
  covers, its trigger and its shape.
- **`references/post-template.md`**: the frontmatter, a skeleton for the body, and the markup for images
  and the Open Graph image.
- **`scripts/og.mjs`**: renders one post's Open Graph image.
- **`scripts/rehearse.mjs`**: the publish rehearsal. It builds a throwaway copy with the post approved and
  runs the checks the normal suite cannot run on a draft.

## What gets a post (the owner's cadence policy, 2026-12-02)

- **A release** gets a post only when it carries something materially new or useful. A release of bug fixes
  only gets none.
- **The regular cadence** (at least one post every two weeks) is about novel ways to use Manualyst, and
  comparisons with other recent and evolving tools where Manualyst has the advantage.
- **A comparison** needs sourced, dated facts about the other tool (its docs, changelog or release notes,
  with the date each was checked) and a fair statement of where the other tool is better. Never a claim
  about another tool without a source.
- **A deep-dive** follows a new showcase or a major feature when it ships.

The calendar's header repeats this policy; `references/post-kinds.md` has each kind's shape.

## Hard rules

1. **Facts only from sources a reviewer can open.** The app repository at a named commit, its release
   notes, issues and their comments, the release lane's record of the build, and numbers
   measured and posted on an issue. Nothing from memory, from a brief or from another post. Every number
   gets a line in the post's facts ledger, `content/sources/<slug>.md`.
2. **Never public.** The list is in `references/sources.md` ("Never public"), and `scripts/check-content.mjs`
   enforces part of it on every build: read both before writing. The app repository and its issues are
   private: link them nowhere in a post.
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
`idea` whose target date has come and whose notes name no open blocker. A new app release with something
materially new, a new showcase or a major feature without an entry gets one first. Comparison ideas may
also arrive from the sister skill `manualyst-landscape`, as `comparison` rows. Note
the entry's kind and load its section of `references/post-kinds.md`.

### 2. Gather the sources and write the ledger

Follow `references/sources.md`. Read the app repository at a named commit (the release commit for a
release post) with `gh api` or a fresh clone in a temporary folder, never a checkout someone is working in.
Read the issues and comments the entry names. Write `content/sources/<slug>.md` before the post: one line
per fact, with the source and how to open it. A fact without a line does not go into the post.

### 3. Write the post

Work on the branch the coordinator names, or else create `blog/<slug>` from an up-to-date main, in a clone
or worktree of the site repository of your own (not a checkout someone else works in). Copy the skeleton in
`references/post-template.md` into `src/content/blog/<slug>.md`, and in the same change set the entry's
calendar row to `drafted` with the branch name: `test/static/calendar.test.mjs` fails an `idea` that has a
post file. Write the post to the kind's shape in `references/post-kinds.md` and the rules of
`references/voice.md` (the opening, headings that state findings, the limits section, no summary and no
call to action of its own). Link the site's own pages (for a release, `/download/mac`: no release is on GitHub from 0.1.11) and
published posts only: linking a draft post makes the production build fail, by design.

Release posts never write the app's name or the word "version" right before a version number ("Manualyst
0.1.4", "version 0.1.4"): `test/lib/version.mjs` fails any page that does so for anything but the current
release, so the post would break the build on the next release. Write the bare number ("0.1.4", "the 0.1.4
release", "on 0.1.2 or 0.1.3"). A source-only feature (see `test/static/claims.test.mjs`) says "source" in
the same paragraph or list item.

### 4. Media and the Open Graph image

Load the `ui-ux-pro-max:ui-ux-pro-max` skill for anything visual, if it is installed. Every image or clip has a light and a
dark poster in WebP, alt text that carries the numbers shown, and a caption that states the finding.
Screens come only from projects cleared for publication (public-domain or openly licensed documents,
invented documents); never from the owner's library. A post with no image of its own is fine; say so in the
handover.

Every post has an Open Graph image, `public/og/<slug>.png`, from the site's template (the first tag becomes
its eyebrow). Render only this post's with `node .claude/skills/manualyst-blog/scripts/og.mjs <slug>`, and
look at it. The site's `node scripts/make-og.mjs` renders every page again through agent-browser; after it,
`git restore` each changed path that is not this post's.

### 5. Check

Run, in this order (what each covers is in `references/post-template.md`, "Checks"):

1. Mechanical: `rg -n '\x{2014}|\x{2013}'` (or `grep -nP` where grep has `-P`) over the post, the ledger
   and the calendar finds nothing; the title is at most 90 characters and the description 50 to 220
   (the schema's limits).
2. Facts: every number and claim in the post has a ledger line; re-read each source once more.
3. `npm test`.
4. `node .claude/skills/manualyst-blog/scripts/rehearse.mjs <slug>`, the publish rehearsal. Its summary
   gives the body's word count (check it against the kind's range in `references/voice.md`); look at every
   screenshot it writes.
5. `npm run test:all`, last.

Check the machine's load (`uptime`) before the browser runs and Lighthouse, and wait while it is high.
Stop any server by its PID, never by name.

### 6. Preview and hand over

Commit on the branch (commit messages without em dashes, with the session's attribution lines). Deploy a
preview from that clone or worktree, never production:

```bash
vercel deploy --cwd <absolute path of the clone or worktree> --scope ringzero
```

A new clone or worktree needs the Vercel link first, in its git-ignored `.vercel/`: copy
`.vercel/project.json` and `.vercel/README.txt` from a checkout already linked to the project (the
coordinator says which), or run `vercel link --cwd <path> --scope ringzero --project manualyst-site`. The
preview build has `VERCEL_ENV=preview`, so it shows drafts with a Draft banner and `noindex`. Previews sit
behind Vercel's login; the owner sees them signed in. No push is needed: Vercel deploys from the CLI.

Put the preview URL in the calendar row and commit that on its own. The coordinator sets `in review` when
it sends the link to the owner. Report to the coordinator: the preview URL, the post's title and word count, the ledger's
path, the test results with Lighthouse numbers, the screenshot paths, and anything left open. The
coordinator reviews the draft against the ledger and asks the owner.

### 7. Publish, only after the owner's yes

When the coordinator relays the owner's yes for this post:

1. Commit the owner's notes, if any, with the calendar status `approved`.
2. In one commit (the calendar test needs the two together): `draft: false` and `pubDate` set to the day
   it goes live in the frontmatter; in the row, status `published`, the target date equal to `pubDate`,
   the post cell `https://manualyst.com/blog/<slug>`, and the branch and preview cells back to `-`.
3. If this post is now the newest one, the browser and Lighthouse checks that name the newest post
   (`test/browser/motion.test.mjs` `PAGES`, `scripts/lighthouse.mjs` `PAGES`) still point at the older one;
   ask the coordinator whether to move them, since those files are not the post's own.
4. `npm run test:all` green, then merge to main and deploy production at once, as the coordinator directs:
   `vercel deploy --cwd <checkout> --scope ringzero --prod`. If the deploy fails, revert the commit of
   step 2, so the calendar never says published for a post that is not live.

If the owner sends the post back, keep `draft: true`, apply the notes on the same branch, deploy a new
preview and update the calendar row.

## When reviewing a draft

Open `content/sources/<slug>.md` beside the post. For every number and named claim in the post, find its
ledger line and open the source. Check the voice rules in `references/voice.md`, the never-public rules,
the version wording above, and that the limits section exists. Report each problem with the sentence it is
in and the source that contradicts it.
