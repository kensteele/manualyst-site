// docdates.mjs: src/lib/doc-dates.ts read from the test side, and held to git log. A docs page's `published` is the day
// of the first commit that has its file, `modified` the day of the last one; a file the working tree changes (or one not
// committed yet) counts as changed today, so a page edited without its date in doc-dates.ts fails before its commit too.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./build.mjs";

/** {"/docs/x": {published, modified}} as src/lib/doc-dates.ts writes it. */
export function docDates(root = ROOT, text = readFileSync(join(root, "src", "lib", "doc-dates.ts"), "utf8")) {
  const out = {};
  for (const m of text.matchAll(/"(\/docs[^"]*)":\s*\{\s*published:\s*"(\d{4}-\d{2}-\d{2})",\s*modified:\s*"(\d{4}-\d{2}-\d{2})"\s*\}/g)) out[m[1]] = { published: m[2], modified: m[3] };
  return out;
}

/** The docs pages, as paths, from their files. */
export const docPaths = (root = ROOT) =>
  readdirSync(join(root, "src", "pages", "docs")).filter((f) => f.endsWith(".md")).map((f) => (f === "index.md" ? "/docs" : `/docs/${f.replace(/\.md$/, "")}`)).sort();

const git = (root, args) => spawnSync("git", args, { cwd: root, encoding: "utf8", env: { PATH: process.env.PATH, HOME: process.env.HOME } });

/** Whether git can read this checkout's history (not a shallow clone, which would put every first commit on one day). */
export function gitHistory(root = ROOT) {
  const r = git(root, ["rev-parse", "--is-shallow-repository"]);
  return r.status === 0 && r.stdout.trim() === "false";
}

/** Today as YYYY-MM-DD in local time, the way git writes a commit made now (%cs). */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** What git says each page's dates are: {published, modified}. */
export function gitDates(root = ROOT, path) {
  const file = join("src", "pages", path === "/docs" ? "docs/index.md" : `${path}.md`);
  const days = git(root, ["log", "--follow", "--format=%cs", "--", file]).stdout.split("\n").filter(Boolean);
  const dirty = git(root, ["status", "--porcelain", "--", file]).stdout.trim() !== "";
  const now = today();
  return { published: days.at(-1) ?? now, modified: dirty || !days.length ? now : days[0] };
}

/** The pages whose dates in `dates` are not git's, or that have no entry, or entries for no page. */
export function docDateProblems(root = ROOT, dates = docDates(root)) {
  const problems = [];
  const paths = docPaths(root);
  for (const p of paths) {
    const want = gitDates(root, p);
    const have = dates[p];
    if (!have) { problems.push(`${p}: no entry in src/lib/doc-dates.ts`); continue; }
    if (have.published !== want.published) problems.push(`${p}: published ${have.published}, git says ${want.published}`);
    if (have.modified !== want.modified) problems.push(`${p}: modified ${have.modified}, git says ${want.modified}`);
  }
  for (const p of Object.keys(dates)) if (!paths.includes(p)) problems.push(`${p}: in src/lib/doc-dates.ts, but there is no such page`);
  return problems;
}
