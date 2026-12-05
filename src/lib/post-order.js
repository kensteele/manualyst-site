// post-order.js: the one order of blog posts, newest first, for every list that shows them (the blog index,
// the tag pages, "More from the blog", the RSS feed, llms.txt), through src/lib/drafts.ts. A date alone does
// not decide it: two releases can go out on one day, and the later one has to be listed first. Plain
// JavaScript so test/static/post-order.test.mjs can import it without a build step.

const RELEASE = /^release-(\d+)-(\d+)-(\d+)$/;
// Where a release post sorts among the other posts of its day: every release post shares this key, so the
// rule is one total order whatever the other posts are called.
const RELEASE_KEY = "release-";

/**
 * A release post's version as numbers ([0, 1, 8] for "release-0-1-8"), or null for any other post.
 * @param {string} id the post's slug
 * @returns {number[] | null}
 */
export function releaseVersion(id) {
  const m = RELEASE.exec(id);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/**
 * Compares two posts for a list that shows the newest first: the later pubDate comes first. Posts of the
 * same pubDate keep the order of their slugs (ascending), with one exception: among release posts the
 * higher version comes first, compared as numbers (0.1.10 is above 0.1.9), since the higher version is the
 * later release.
 * @param {{ id: string, data: { pubDate: Date } }} a
 * @param {{ id: string, data: { pubDate: Date } }} b
 * @returns {number} negative when a is listed before b
 */
export function comparePosts(a, b) {
  const byDate = b.data.pubDate.valueOf() - a.data.pubDate.valueOf();
  if (byDate !== 0) return byDate;
  const va = releaseVersion(a.id);
  const vb = releaseVersion(b.id);
  if (va && vb) {
    for (let i = 0; i < 3; i++) if (va[i] !== vb[i]) return vb[i] - va[i];
    return 0;
  }
  const ka = va ? RELEASE_KEY : a.id;
  const kb = vb ? RELEASE_KEY : b.id;
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}
