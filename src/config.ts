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

/**
 * How /download/mac hands out the app (#192). Unset: from the release repository's public GitHub release, as
 * before. "signin": through the service, to a signed-in account, and then the page names no GitHub address.
 * Any other value never half-switches the page: a production build (VERCEL_ENV=production) stops on it, since
 * there a typo would quietly put the GitHub page back on the live site; any other build warns and treats it
 * as unset.
 */
function downloadsSetting(value: string | undefined): "signin" | "" {
  const v = (value ?? "").trim();
  if (v === "" || v === "signin") return v;
  // Read from the build's own environment: only PUBLIC_ settings reach import.meta.env.
  const production = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VERCEL_ENV === "production";
  if (production) throw new Error(`[site] PUBLIC_DOWNLOADS="${v}" is not "signin": a production build stops here. Set it to signin or remove it.`);
  console.warn(`[site] PUBLIC_DOWNLOADS="${v}" is not "signin"; treating it as unset.`);
  return "";
}
export const DOWNLOADS_SIGNIN = downloadsSetting(import.meta.env.PUBLIC_DOWNLOADS) === "signin";

export const DOWNLOADS_ON = RELEASE_REPO !== "" || DOWNLOADS_SIGNIN;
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
  /** The support mailbox: the footer, Privacy and /signin name it. scripts/check-content.mjs lets this one address through. */
  support: "support@manualyst.com",
};

export const YEAR = new Date().getFullYear();

/**
 * The released Mac app: the one line to change for a release. The home page, the blog's closing card, the docs
 * (as %APP_VERSION% in their Markdown, replaced by Doc.astro), What's new, llms.txt and the JSON-LD read it;
 * the download page shows the live version, which the service tells a signed-in account, instead.
 * test/static/version.test.mjs fails a build that names another version anywhere but the small print about 0.1.0.
 */
export const APP_VERSION = "0.1.11";
export const APP_RELEASED = "2026-12-11";
