// drafts.ts: the one switch that decides whether draft blog posts are built.
//
// Drafts are shown only when the build is a Vercel preview (VERCEL_ENV=preview) or a local build that
// asks for them (SITE_DRAFTS=1). Everything else, Vercel production above all, leaves them out of every
// page, list, tag, RSS feed, sitemap, llms.txt and JSON-LD. To publish a post, the owner sets
// `draft: false` in its front matter after approving it. scripts/check-content.mjs fails a production
// build that still contains a draft.
import { getCollection, type CollectionEntry } from "astro:content";
import { comparePosts } from "./post-order.js";

const vercelEnv = process.env.VERCEL_ENV ?? "";
export const SHOW_DRAFTS = vercelEnv === "preview" || (vercelEnv === "" && process.env.SITE_DRAFTS === "1");

export type Post = CollectionEntry<"blog">;

/** Posts that this build may show, newest first; posts of one day in post-order.js's order (the later release first). */
export async function posts(): Promise<Post[]> {
  const all = await getCollection("blog", (p) => SHOW_DRAFTS || !p.data.draft);
  return all.sort(comparePosts);
}

/** Posts that are approved for production, whatever this build shows (for the sitemap, RSS, llms.txt). */
export async function publicPosts(): Promise<Post[]> {
  return (await posts()).filter((p) => !p.data.draft);
}

export function readingMinutes(body: string | undefined): number {
  const words = (body ?? "").replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

export const tagSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
