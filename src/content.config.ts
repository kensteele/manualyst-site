// content.config.ts: the blog collection. Posts are Markdown files in src/content/blog/. A post with
// `draft: true` is built only where drafts are shown (src/lib/drafts.ts): Vercel previews, or a local
// build with SITE_DRAFTS=1. Production never builds a draft.
import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const blog = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string().max(90),
    // A shorter title for the page's <title> and link cards only, where `title` would run past about 60 characters
    // with " | Manualyst" (Semrush's site audit, 13 December 2026); the heading and the JSON-LD keep `title`.
    metaTitle: z.string().max(48).optional(),
    description: z.string().min(50).max(220),
    // "release", in the post of the current release, is the day in src/config.ts. src/lib/drafts.ts puts it in, not this
    // schema: Astro keeps a post's parsed data between builds, and would keep the old day after a change of that line.
    pubDate: z.union([z.literal("release"), z.coerce.date()]),
    updated: z.coerce.date().optional(),
    // A comparison post: the day its vendors' pages were read, for its closing note (src/components/AuthorNote.astro).
    checked: z.string().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(true),
    author: z.string().default("Ken Steele"),
    // Pre-rendered by scripts/make-og.mjs into public/og/<slug>.png (Vercel's build has no browser).
    ogImage: z.string().optional(),
    ogAlt: z.string().optional(),
  }),
});

export const collections = { blog };
