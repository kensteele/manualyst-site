// pick-dmg.js: which .dmg of a GitHub release belongs to which Mac. One copy, used by the download page's
// script (src/pages/download/mac.astro) and by scripts/check-release.mjs, so the release check tests the
// exact matching that visitors get. Plain JavaScript so Node can import it without a build step.

/**
 * The release asset for this architecture: a .dmg whose name says arm64, aarch64 or apple-silicon (Apple
 * silicon) or x64, x86_64 or intel (Intel); otherwise a universal build (named "universal", or the only
 * .dmg in the release).
 * @template {{ name: string }} A
 * @param {A[]} assets
 * @param {"arm64" | "x64"} arch
 * @returns {A | undefined}
 */
export function pickDmg(assets, arch) {
  const dmgs = assets.filter((a) => /\.dmg$/i.test(a.name));
  const arm = dmgs.find((a) => /arm64|aarch64|apple[-_ ]?silicon/i.test(a.name));
  const intel = dmgs.find((a) => /x64|x86[-_]?64|intel/i.test(a.name));
  const universal = dmgs.find((a) => /universal/i.test(a.name)) ?? (dmgs.length === 1 ? dmgs[0] : undefined);
  return (arch === "arm64" ? arm : intel) ?? universal;
}
