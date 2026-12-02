// ci-scope.mjs: decides whether a CI run (.github/workflows/ci.yml) needs the browser checks and
// Lighthouse, which take about 24 of a run's 25 minutes, or only the build and the static checks
// (under a minute). The repository is private, so Actions minutes count. A push whose changed files
// are all content-only (the writing calendar, post sources, Claude's skills and their logs, such as
// the landscape skill's run log under .claude/, and Markdown outside src/ and public/) skips them;
// any other change (src/, public/, the Astro config, package files, scripts/, test/, the workflows,
// vercel.json) runs everything, and so does every pull request and a manual run (workflow_dispatch).
// When the changed files cannot be worked out, everything runs. test/static/ci.test.mjs pins it.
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

function git(args, cwd) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

function diffNames(from, to, cwd) {
  try {
    git(["cat-file", "-e", `${from}^{commit}`], cwd);
    return git(["diff", "--name-only", "--no-renames", from, to], cwd).split("\n").filter(Boolean);
  } catch {
    return null;
  }
}

/**
 * The files a push changed: the pushed range, or for a new branch everything since it left main.
 * Null when neither can be worked out (a force push's old head is gone, no main to compare).
 */
export function changedFiles({ before = "", sha = "HEAD", cwd = process.cwd() }) {
  if (before && !ZERO.test(before)) return diffNames(before, sha, cwd);
  let from;
  try { from = git(["merge-base", "origin/main", sha], cwd); } catch { return null; }
  return diffNames(from, sha, cwd);
}

/** The workflow step: reads the run from the environment, writes `full` and a summary line. */
export function main(env = process.env, cwd = process.cwd()) {
  const changed = env.EVENT === "push" ? changedFiles({ before: env.BEFORE, sha: env.SHA || "HEAD", cwd }) : null;
  const s = scope({ event: env.EVENT, changed });
  if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, `full=${s.full}\n`);
  const line = `CI scope: ${s.full ? "everything" : "build and static checks only (no browser checks, no Lighthouse)"}: ${s.why}`;
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, line + "\n");
  console.log(line);
  return s;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
