// ci-scope.mjs: decides whether a CI run (.github/workflows/ci.yml) needs the browser checks and
// Lighthouse, which take about 24 of a run's 25 minutes, or only the build and the static checks
// (under a minute). The repository is private, so Actions minutes count. A push whose changed files
// are all content-only (the writing calendar, post sources, Claude's skills and their logs, such as
// the landscape skill's run log under .claude/, and Markdown outside src/ and public/) skips them;
// any other change (src/, public/, the Astro config, package files, scripts/, test/, the workflows,
// vercel.json) runs everything, and so does every pull request and a manual run (workflow_dispatch).
// On main the changes are counted since the head of the last successful run, so a cancelled or failed
// run's changes are tested by the next push. When the changed files cannot be worked out, everything
// runs. test/static/ci.test.mjs pins it.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

/** True for a path whose change cannot alter the built site or the browser and Lighthouse results. */
export function contentOnly(file) {
  if (file.startsWith("content/sources/")) return true;
  if (file.startsWith(".claude/")) return true;
  // Markdown outside the site's sources (content/calendar.md among it): src/ is built and public/ is
  // served as it is.
  return file.endsWith(".md") && !file.startsWith("src/") && !file.startsWith("public/");
}

/** The scope of one run: `full` runs the browser checks and Lighthouse. `changed` is null when unknown. */
export function scope({ event, changed = null }) {
  if (event !== "push") return { full: true, why: `a ${event} run tests everything` };
  if (changed === null) return { full: true, why: "the changed files are unknown" };
  if (changed.length === 0) return { full: true, why: "no changed files" };
  const other = changed.filter((f) => !contentOnly(f));
  if (other.length) return { full: true, why: `${other.length} of ${changed.length} changed files are not content-only (${other.slice(0, 3).join(", ")}${other.length > 3 ? ", ..." : ""})` };
  return { full: false, why: `${changed.length} changed file${changed.length === 1 ? "" : "s"}, all content-only` };
}

const ZERO = /^0+$/;
const SHA = /^[0-9a-f]{40}$/;
export const MAIN = "refs/heads/main";
export const WORKFLOW = "ci.yml";

function git(args, cwd) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

// -z: paths as they are, NUL-separated (without it git quotes a name outside ASCII).
// --no-renames: a moved file counts at its old path too.
function diffNames(from, to, cwd) {
  try {
    git(["cat-file", "-e", `${from}^{commit}`], cwd);
    const out = execFileSync("git", ["diff", "-z", "--name-only", "--no-renames", from, to], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return out.split("\0").filter(Boolean);
  } catch {
    return null;
  }
}

/**
 * The head commit of this workflow's last successful push run on main (GitHub's API through gh,
 * with the run's own token and `actions: read`), or null when there is none or the lookup fails.
 * Main never compares with the push's previous head: a run cancelled, failed or never started
 * would leave its changes untested by a content-only push after it.
 */
export function lastGoodSha({ repo, token, run = execFileSync } = {}) {
  if (!repo) return null;
  try {
    const out = run("gh", ["api", `repos/${repo}/actions/workflows/${WORKFLOW}/runs?branch=main&event=push&status=success&per_page=1`, "--jq", ".workflow_runs[0].head_sha // empty"], {
      encoding: "utf8", env: { ...process.env, GH_TOKEN: token || "" }, stdio: ["ignore", "pipe", "ignore"], timeout: 30_000,
    });
    const sha = String(out).trim();
    return SHA.test(sha) ? sha : null;
  } catch {
    return null;
  }
}

/**
 * The files a push changed: on main, everything since the last successful run's head (`lastGood`);
 * on another branch, the pushed range, or for a new branch everything since it left main. Null
 * when it cannot be worked out (no successful run, a head no longer in the history, no main).
 */
export function changedFiles({ ref = "", before = "", sha = "HEAD", lastGood = null, cwd = process.cwd() }) {
  if (ref === MAIN) return lastGood ? diffNames(lastGood, sha, cwd) : null;
  if (before && !ZERO.test(before)) return diffNames(before, sha, cwd);
  let from;
  try { from = git(["merge-base", "origin/main", sha], cwd); } catch { return null; }
  return diffNames(from, sha, cwd);
}

/** The workflow step: reads the run from the environment, writes `full` and a summary line. */
export function main(env = process.env, cwd = process.cwd(), { lookup = lastGoodSha } = {}) {
  const push = env.EVENT === "push";
  const lastGood = push && env.REF === MAIN ? lookup({ repo: env.GITHUB_REPOSITORY, token: env.GH_TOKEN }) : null;
  const changed = push ? changedFiles({ ref: env.REF, before: env.BEFORE, sha: env.SHA || "HEAD", lastGood, cwd }) : null;
  const s = scope({ event: env.EVENT, changed });
  if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, `full=${s.full}\n`);
  const since = push && env.REF === MAIN ? (lastGood ? ` (since the last successful run's ${lastGood.slice(0, 7)})` : " (no successful run on main found)") : "";
  const line = `CI scope: ${s.full ? "everything" : "build and static checks only (no browser checks, no Lighthouse)"}: ${s.why}${since}`;
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, line + "\n");
  console.log(line);
  return s;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
