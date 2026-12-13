// private-tokens.mjs: words and hosts that must never appear in this public repository or in the built site
// (the owner's username and handle, the tunnel host, the hosting team's name, DNS record values, private
// project names), kept as SHA-256 hashes so that the list does not itself publish them. A hash of a short
// word can be reversed by guessing; the point is that no search or reader finds the value here.
// scripts/check-content.mjs runs the `build` ones over dist/; test/static/aiseo.test.mjs runs all of them over
// every tracked file.
import { createHash } from "node:crypto";

/** [sha256 of the lower-case token, its length, what it is, checked in the build too]. */
export const PRIVATE_TOKENS = [
  ["def949f5a58b598fc3ef525c7ccb4194c999282797df75a7b1a25c5fdf64714c", 4, "a username", true],
  ["766aa8cde55fda7b0430a3ffb59446ea2d824388a07324b08fe569120a16e246", 5, "the owner's handle", true],
  ["efe2d075ddbae5ed65b0fb68c1eb29d0dd6c8c5d8370a475f6272bca105c43a1", 17, "the owner's tunnel host", true],
  ["736cd4f6db3bf4957e82eee92c3f7a9ee0a05e6feb76306d42eb8476ba9a9f58", 8, "the hosting team's name", false],
  ["eb16a6345ddede719273c6a51d0cb0a3898baa8c62634bddadb8290b847aa758", 9, "the old registrar's name", false],
  ["9dfd52451d46ceada13483aeb28a65b7ef3c2dbde9af03cccef399b3114a56f2", 11, "a DNS record value", false],
  ["338a843cb00e968c809d1284720930a00f14ba6d0780ae61321c8c9db4961b49", 12, "a DNS record value", false],
  ["b52592d3c3da9480383fe3680601a4731e093d2ea8e1a72f33f2e342cc96ded1", 13, "a DNS record value", false],
  ["c2a24b5f3f9c7bd87a8feecf7d7579ed4f5869adcece75713a009ff6d38eb395", 16, "a DNS record value", false],
  ["0dabc0c8832b5ef3c1fdaad660ccbbb67611cc8c0fcc2d182ba6ba78f43c6995", 6, "a private project's name", false],
  ["eb3896347afedde00a035aac806a5246fb0817ecfe2b33f76c958a20bd7e709a", 16, "a private folder's name", false],
  ["4fb73074c489256790e1a7261cdce5467027a0c8de51dc48c080ea20ac91ae9d", 8, "a private project's name", false],
];

/**
 * Finds the private tokens in `text`. A token is a run of letters, digits, dots and hyphens; it and every
 * stretch of whole parts in it (between dots and hyphens: "a.b-c" gives a, b, c, a.b, b-c and a.b-c) are
 * compared by their hash, so a host inside a longer host or a word inside a preview address is found too.
 * Only stretches of a listed length are hashed, so a large file stays fast. With `build`, only the ones the
 * build checks. Returns [{ index, what }], at most one per token.
 */
export function findPrivate(text, { build = false } = {}) {
  const list = PRIVATE_TOKENS.filter((t) => !build || t[3]);
  const lengths = new Set(list.map((t) => t[1]));
  const byHash = new Map(list.map((t) => [t[0], t[2]]));
  const longest = Math.max(...lengths);
  const found = [];
  for (const m of text.matchAll(/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?/g)) {
    const token = m[0];
    // Where each part starts and ends inside the token.
    const parts = [...token.matchAll(/[^.-]+/g)].map((p) => [p.index, p.index + p[0].length]);
    search: for (let i = 0; i < parts.length; i++) {
      for (let j = i; j < parts.length; j++) {
        const [from, to] = [parts[i][0], parts[j][1]];
        if (to - from > longest) break;
        if (!lengths.has(to - from)) continue;
        const what = byHash.get(createHash("sha256").update(token.slice(from, to).toLowerCase()).digest("hex"));
        if (what) { found.push({ index: m.index + from, what }); break search; }
      }
    }
  }
  return found;
}
