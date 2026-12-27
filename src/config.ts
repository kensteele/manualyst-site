// src/config.ts: the site's build-time settings. Each switch is off unless it is set to a valid value, so a
// preview built without them never links the private repository or offers a download that is not there.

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

/** owner/name of the public source repository, or "" while it is private (#12). */
export const GITHUB_REPO = repoSetting("PUBLIC_GITHUB_REPO", import.meta.env.PUBLIC_GITHUB_REPO);

/**
 * How /download/mac hands out the app. "open", as the live site has it: two plain links to the service, with no
 * account. Unset: the page says "This build offers no download". Any other value never half-switches the page:
 * a production build (VERCEL_ENV=production) stops on it, since there a typo would quietly take the download
 * off the live site; any other build warns and treats it as unset. "signin" is such a value too: it built a
 * page that asked for an account first (#192, from 0.1.11), and that page is gone.
 */
function downloadsSetting(value: string | undefined): "open" | "" {
  const v = (value ?? "").trim();
  if (v === "" || v === "open") return v;
  // Read from the build's own environment: only PUBLIC_ settings reach import.meta.env.
  const production = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VERCEL_ENV === "production";
  if (production) throw new Error(`[site] PUBLIC_DOWNLOADS="${v}" is not "open": a production build stops here. Set it to open.`);
  console.warn(`[site] PUBLIC_DOWNLOADS="${v}" is not "open"; treating it as unset.`);
  return "";
}
export const DOWNLOADS_OPEN: boolean = downloadsSetting(import.meta.env.PUBLIC_DOWNLOADS) === "open";

export const GITHUB_ON = GITHUB_REPO !== "";

export const github = GITHUB_ON
  ? {
      repo: `https://github.com/${GITHUB_REPO}`,
      releases: `https://github.com/${GITHUB_REPO}/releases`,
      issues: `https://github.com/${GITHUB_REPO}/issues`,
      install: `https://github.com/${GITHUB_REPO}#quick-start`,
    }
  : null;

/**
 * What Manualyst costs and what its answers run on: one sentence, word for word the same on every page that
 * says it (the home page, the download page, the comparison, the docs, llms.txt and the JSON-LD;
 * test/static/requirements.test.mjs). Checked against the app's code (lib/claude.mjs runEnv passes an
 * ANTHROPIC_API_KEY through to Claude Code, which uses it in -p mode; every run loads Claude Code's own
 * settings) and against claude.com/pricing (Free has no Claude Code; Pro, Max and Ultra do), read 2026-12-12.
 * From 0.1.18 a model in LM Studio or Ollama can answer too (the app's lib/answerer), so Claude is a choice and the
 * sentence says that first (the owner, 2026-12-26). /guides/lm-studio-ollama-rag has what such a model needs, what is
 * missing with it, and that the answers were measured on real documents with Claude only.
 * /docs/claude-plan says what each setup takes; content/sources/claude-plan.md has the sources.
 */
export const REQUIREMENTS =
  "Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.";

/**
 * What needs a Manualyst account, and that the download needs none: one sentence each, word for word the same on
 * every page that says it (test/static/requirements.test.mjs). ACCOUNT says "from 0.1.16" of updating
 * alone, because the site is read from an installed copy too: one at 0.1.11 to 0.1.15 still updates through the
 * account, and no version needs one to be downloaded or to run.
 */
export const ACCOUNT =
  "Downloading and running the app need no Manualyst account, and from 0.1.16 neither does updating it; sharing a page through a private link does.";
export const FREE_DOWNLOAD = "The app is a free download, with no account.";

/**
 * What Manualyst is, in one sentence: the home page's lede opens with it, and the home page's "What is
 * Manualyst?", the Organization's and the app's JSON-LD descriptions, llms.txt and llms-full.txt say the same
 * words, so a search engine that reads the name finds one definition of the app and not the dictionary word
 * "manualist" (Google, 2026-12-12; test/static/brand.test.mjs).
 */
export const APP_IS =
  "a research app that answers questions from the papers, reports, recordings and other sources you import, cites the page number printed in the document, and can look up an answer's numbers and quotes on the pages they cite";
export const DEFINITION = `Manualyst is ${APP_IS}.`;

export const SITE = {
  name: "Manualyst",
  url: "https://manualyst.com",
  description:
    "Manualyst is a research app that answers questions from the papers, reports and recordings you import and cites the printed page. It is a free download for Mac, and Claude is not required: answers run through a model in LM Studio or Ollama, or through Claude Code with your own paid Claude plan (Pro, Max or Ultra) or an Anthropic API key.",
  owner: "Ken Steele",
  /** The support mailbox: the footer, Privacy and /signin name it. scripts/check-content.mjs lets this one address through. */
  support: "support@manualyst.com",
};

export const YEAR = new Date().getFullYear();

/**
 * The released Mac app: the one line to change for a release. The home page, the blog's closing card, the docs
 * (as %APP_VERSION% in their Markdown, replaced by Doc.astro), What's new, llms.txt, the JSON-LD and the
 * download page read it. The download page's two links name no version, and its script shows the service's
 * newest one in place of this, so that page is right before the site's next build too.
 * test/static/version.test.mjs fails a build that names another version anywhere but the small print about 0.1.0.
 */
export const APP_VERSION = "0.1.19";
// The day of the release, in this one place: the 0.1.19 post and its calendar row say "release" and take it from here.
export const APP_RELEASED = "2026-12-26";
