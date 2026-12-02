# Post template, media and checks

## Frontmatter

The schema is `src/content.config.ts`; the build fails on anything it refuses.

```yaml
---
title: "<at most 90 characters; a concrete result, then what it shows>"
description: "<50 to 220 characters; shown as the lede under the title, in search results and link cards>"
pubDate: <YYYY-MM-DD, the calendar's target date; set again to the real day at publishing>
tags: ["<first tag: the Open Graph eyebrow>", "<existing tags where they fit>"]
draft: true
ogAlt: "<the Open Graph image's alt text, usually the title>"
---
```

- Write `draft: true` exactly so (the tests look for that line). The schema defaults to a draft, but the
  explicit line is what the tests and the calendar check read.
- `author` defaults to the owner; leave it out. Leave `ogImage` out too: the page uses
  `/og/<slug>.png`.
- Tags in use: Docling, PDF, Search, Check sources, Citations, Open source, Apple silicon, Claude Code,
  Artifacts, Comparison, Releases. Reuse them; add a new tag only when none fits, since each tag gets its
  own page.
- The slug is the file name: lowercase words joined by hyphens, a version written with hyphens
  (`release-0-1-4`).

## Body skeleton

```markdown
<What changed or what was built, in one to three sentences. No heading above it.>

<The hard numbers, each with its unit and condition.>

<What the reader takes from it, or who should read on.>

## <A finding, stated as a sentence>

<Two to four short paragraphs.>

## <The next finding>

...

## What it does not do yet

<The limits, as plainly as the results.>
```

Links: site pages by path (`/docs/recordings`, `/showcase/bee-code`, `/blog/check-sources`), published
posts only, and external pages by full https URL. The app repository is private: never link it.

## Images and clips

Every image has a light and a dark version in WebP under `public/media/stills/` (or the folder its kind
already uses), the same pixel size, and the page shows the one matching the theme with the site's global
`th-light` and `th-dark` classes:

```html
<figure>
<img class="th-light" src="/media/stills/<name>-light.webp" alt="<what it shows, with the numbers in it>" width="402" height="874" loading="lazy" style="width:min(100%,320px);height:auto">
<img class="th-dark" src="/media/stills/<name>-dark.webp" alt="<the same alt text>" width="402" height="874" loading="lazy" style="width:min(100%,320px);height:auto">
<figcaption><One sentence that states the finding, not the object.></figcaption>
</figure>
```

- `width` and `height` are the file's real pixel size, so nothing shifts while it loads.
- A clip uses `preload="none"` and a poster in each theme, as the home page's clips do; keep clips out of a
  post unless the owner asks for one.
- Before adding a picture, answer: whose content is on screen; does any pixel show the owner's library, a
  private path, a key or an identifier (if so, capture again); what is the license (write it in the ledger).

## The Open Graph image

`node scripts/make-og.mjs` renders `public/og/<slug>.png` (1200 x 630) for every page from
`scripts/og/page.html`, using the title and the first tag. It re-renders the others too: keep only the new
file (`git status public/og`, then `git restore` every other path). Render again after a title change. The
image is committed, since Vercel's build has no browser.

## Checks

| Check | Command | What it covers for a draft |
| --- | --- | --- |
| Static suite | `npm test` | A production build (the draft is absent), the content rules over `dist/`, the draft locks, the calendar and this skill's own checks, and a second build in a throwaway copy with every post approved: links, metadata, the Open Graph image and JSON-LD of the draft as it will be. |
| Publish rehearsal | `node .claude/skills/manualyst-blog/scripts/rehearse.mjs <slug>` | A throwaway copy with this post approved: the version wording and source-only rules on its page, screenshots at 390 and 1440 px, light and dark, with a sideways-scroll check, and Lighthouse desktop and mobile against the site's budgets. Writes to `test-results/rehearsal/<slug>/`. `--no-lighthouse` skips the slow part while iterating. |
| Browser suite | `npm run test:browser` | The site as it is in production: no regression from the change. |
| Lighthouse | `npm run test:lighthouse` | The production pages' budgets. |

Run the full suites last, since each one builds `dist/` again for production. Look at every rehearsal
screenshot yourself: a check that passes does not prove a page reads well on a phone.

The preview on Vercel is the owner's view, behind Vercel's login, so automated checks run locally.
