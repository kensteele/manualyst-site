// src/config.ts: the site's build-time settings. Both switches are off unless a valid owner/name is set,
// so a preview built without them never links the private repository or a release that does not exist.

const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

function repoSetting(name: string, value: string | undefined): string {
  const v = (value ?? "").trim();
  if (v === "") return "";
  if (!REPO_RE.test(v)) {
    console.warn(`[site] ${name}="${v}" is not owner/name; treating it as unset.`);
    return "";
  }
  return v;
}

/** owner/name of the public repository whose latest release holds the Mac .dmg files, or "". */
export const RELEASE_REPO = repoSetting("PUBLIC_RELEASE_REPO", import.meta.env.PUBLIC_RELEASE_REPO);

/** owner/name of the public source repository, or "" while it is private (#12). */
export const GITHUB_REPO = repoSetting("PUBLIC_GITHUB_REPO", import.meta.env.PUBLIC_GITHUB_REPO);

export const DOWNLOADS_ON = RELEASE_REPO !== "";
export const GITHUB_ON = GITHUB_REPO !== "";

export const github = GITHUB_ON
  ? {
      repo: `https://github.com/${GITHUB_REPO}`,
      releases: `https://github.com/${GITHUB_REPO}/releases`,
      issues: `https://github.com/${GITHUB_REPO}/issues`,
      install: `https://github.com/${GITHUB_REPO}#quick-start`,
    }
  : null;

export const SITE = {
  name: "Manualyst",
  url: "https://manualyst.com",
  description:
    "Manualyst answers from the manuals and documents you import and cites the page for every answer. It runs on your Mac with your own Claude subscription.",
  owner: "Ken Steele",
};

export const YEAR = new Date().getFullYear();

/**
 * The released Mac app: the one line to change for a release. The home page, the blog's closing card, the docs
 * (as %APP_VERSION% in their Markdown, replaced by Doc.astro), What's new, llms.txt and the JSON-LD read it;
 * the download page shows the live version from GitHub instead. test/static/version.test.mjs fails a build that
 * names another version anywhere but the small print about 0.1.0.
 */
export const APP_VERSION = "0.1.10";
export const APP_RELEASED = "2026-12-06";
