// ci.test.mjs: the CI scope (.github/ci-scope.mjs) and its wiring in .github/workflows/ci.yml. A push
// that changes content only skips the browser checks and Lighthouse, never the build and the static
// checks; a change to the site, its config, packages, scripts, tests or workflows runs everything, and
// so does every pull request and a manual run. release-check.yml keeps its weekly schedule. The workflows
// are read with a small YAML reader below (the subset they use).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { contentOnly, scope, changedFiles, lastGoodSha, main, WORKFLOW } from "../../.github/ci-scope.mjs";
import { ROOT } from "../lib/build.mjs";

// ---- a YAML reader for the workflows' subset: block maps and lists, flow lists of scalars, quoted and
// plain scalars, `|` block scalars, comments.
function scalar(raw) {
  const t = raw.trim();
  if (t.startsWith("[") && t.endsWith("]")) {
    const inner = t.slice(1, -1).trim();
    return inner ? inner.match(/"[^"]*"|'[^']*'|[^,]+/g).map((x) => scalar(x)) : [];
  }
  if (/^".*"$/.test(t) || /^'.*'$/.test(t)) return t.slice(1, -1);
  if (t === "true") return true;
  if (t === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t;
}
function uncomment(text) {
  let q = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "#" && (i === 0 || /\s/.test(text[i - 1]))) return text.slice(0, i).trimEnd();
  }
  return text.trimEnd();
}
function readYaml(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n").map((raw) => ({ raw, indent: raw.search(/\S/), body: uncomment(raw.trim()) }));
  let i = 0;
  const next = () => { while (i < lines.length && (lines[i].indent < 0 || !lines[i].body)) i++; return lines[i]; };
  function block(indent) {
    const l = next();
    if (!l || l.indent < indent) return null;
    return l.body.startsWith("- ") || l.body === "-" ? list(l.indent) : map(l.indent);
  }
  function value(rest, indent) {
    if (rest === "|" || rest === "|-" || rest === ">") {
      const out = [];
      while (i < lines.length && (lines[i].indent < 0 || lines[i].indent > indent)) out.push(lines[i++].raw);
      return out.join("\n").trim();
    }
    if (rest) return scalar(rest);
    const l = next();
    if (l && (l.indent > indent || (l.indent === indent && l.body.startsWith("- ")))) return block(l.indent);
    return null;
  }
  function map(indent) {
    const o = {};
    for (let l = next(); l && l.indent === indent && !l.body.startsWith("- "); l = next()) {
      const m = l.body.match(/^([^:]+?):(?:\s+(.*))?$/);
      assert.ok(m, `not a key: ${l.raw}`);
      i++;
      o[m[1].trim()] = value((m[2] || "").trim(), indent);
    }
    return o;
  }
  function list(indent) {
    const a = [];
    for (let l = next(); l && l.indent === indent && (l.body.startsWith("- ") || l.body === "-"); l = next()) {
      const rest = l.body.slice(1).trim();
      if (!rest) { i++; a.push(block(indent + 1)); continue; }
      if (/^[^"'[{][^:]*:(\s|$)/.test(rest)) {
        const at = l.indent + l.raw.slice(l.indent).indexOf(rest);
        lines[i] = { raw: " ".repeat(at) + rest, indent: at, body: rest };
        a.push(map(at));
      } else { i++; a.push(scalar(rest)); }
    }
    return a;
  }
  return block(0);
}
const workflow = (name) => readYaml(fs.readFileSync(path.join(ROOT, ".github", "workflows", name), "utf8"));

test("the YAML reader reads the subset the workflows use", () => {
  const y = readYaml('a: 1 # c\nb:\n  c: "x # y"\n  d: [ "1", 2 ]\n  e: |\n    line 1\n    # kept\nf:\n  - g: h\n    i: j\n  - k\r\n');
  assert.deepEqual(y, { a: 1, b: { c: "x # y", d: ["1", 2], e: "line 1\n    # kept" }, f: [{ g: "h", i: "j" }, "k"] });
});

test("content-only paths: the calendar, post sources, .claude/ (the research run log too), Markdown outside src/ and public/", () => {
  for (const f of ["content/calendar.md", "content/sources/release-0-1-4.md", "content/sources/img/a.png", ".claude/skills/manualyst-blog/SKILL.md", ".claude/skills/manualyst-landscape/references/runs.md", ".claude/skills/manualyst-blog/scripts/og.mjs", "README.md", "notes/research.md"]) assert.equal(contentOnly(f), true, f);
  for (const f of ["src/content/blog/a-post.md", "src/pages/docs/install-mac.md", "public/llms.md", "src/pages/index.astro", "public/og/a.png", "astro.config.mjs", "package.json", "package-lock.json", "scripts/check-content.mjs", "test/static/site.test.mjs", ".github/workflows/ci.yml", ".github/ci-scope.mjs", "vercel.json", "content/other.txt", ".env.example"]) assert.equal(contentOnly(f), false, f);
});

test("a content-only push skips the browser checks and Lighthouse; anything else, a pull request and a manual run do not", () => {
  assert.equal(scope({ event: "push", changed: ["content/calendar.md", "content/sources/x.md", "README.md"] }).full, false);
  assert.equal(scope({ event: "push", changed: ["content/calendar.md", "src/pages/index.astro"] }).full, true);
  for (const f of ["public/favicon.svg", "astro.config.mjs", "package.json", "scripts/lighthouse.mjs", "test/browser/a11y.test.mjs", ".github/workflows/ci.yml", "vercel.json"]) {
    assert.equal(scope({ event: "push", changed: ["README.md", f] }).full, true, f);
  }
  assert.equal(scope({ event: "push", changed: null }).full, true, "unknown changes run everything");
  assert.equal(scope({ event: "push", changed: [] }).full, true, "no changed files run everything");
  assert.equal(scope({ event: "pull_request", changed: ["README.md"] }).full, true);
  assert.equal(scope({ event: "workflow_dispatch", changed: ["README.md"] }).full, true);
});

test("the workflow: every push, pull request and manual run; the build and static checks always; the slow checks behind the scope", () => {
  const y = workflow("ci.yml");
  for (const e of ["push", "pull_request", "workflow_dispatch"]) assert.ok(e in y.on, e);
  assert.equal(y.on.push, null, "no path filter on push: the scope step decides");
  assert.deepEqual(y.concurrency, {
    group: "ci-${{ github.event_name }}-${{ github.ref }}", // a manual run does not cancel a push's run
    "cancel-in-progress": "${{ github.ref != 'refs/heads/main' }}", // a run cancelled on main would leave its push untested
  });
  assert.deepEqual(y.permissions, { contents: "read", actions: "read" }, "actions: read for the last successful run, and nothing more");
  const job = y.jobs.site;
  assert.equal(job.if, undefined, "pull requests from this repository run too");
  assert.equal(job.steps.find((s) => s.uses === "actions/checkout@v7").with["fetch-depth"], 0);
  const at = (name) => job.steps.findIndex((s) => (s.name || "").startsWith(name));
  const scopeStep = job.steps[at("Scope")];
  assert.equal(scopeStep.id, "scope");
  assert.equal(scopeStep.run, "node .github/ci-scope.mjs");
  assert.deepEqual(scopeStep.env, { EVENT: "${{ github.event_name }}", REF: "${{ github.ref }}", BEFORE: "${{ github.event.before }}", SHA: "${{ github.sha }}", GH_TOKEN: "${{ github.token }}" });
  const build = job.steps[at("Build and static checks")];
  assert.equal(build.run, "npm test");
  assert.equal(build.if, undefined, "the build and static checks always run");
  assert.ok(at("Scope") < at("Build and static checks"));
  const gate = "${{ steps.scope.outputs.full == 'true' }}";
  assert.equal(job.steps[at("Browser checks")].if, gate);
  assert.match(job.steps[at("Browser checks")].run, /test:browser/);
  assert.equal(job.steps[at("Lighthouse")].if, gate);
  assert.match(job.steps[at("Lighthouse")].run, /test:lighthouse/);
  for (const n of ["Upload screenshots", "Upload Lighthouse reports"]) assert.equal(job.steps[at(n)].if, "${{ !cancelled() && steps.scope.outputs.full == 'true' }}", n);
});

test("release-check.yml keeps its weekly schedule, manual run and path-filtered push", () => {
  const y = workflow("release-check.yml");
  assert.deepEqual(y.on.schedule, [{ cron: "17 14 * * 1" }]);
  assert.ok("workflow_dispatch" in y.on);
  assert.deepEqual(y.on.push.paths, ["scripts/check-release.mjs", ".github/workflows/release-check.yml"]);
  // The check sends no token since it stopped reading GitHub's API (the old releases are deleted).
  assert.equal(y.jobs.release.steps.at(-1).env, undefined);
});

test("the scope step works out a push's changed files and writes its output", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-ciscope-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  const g = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...a], { cwd: dir, encoding: "utf8", env }).trim();
  const commit = (file) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), file); g("add", "-A"); g("commit", "-q", "-m", file); return g("rev-parse", "HEAD"); };
  g("init", "-q");
  const first = commit("src/pages/index.astro");
  const cal = commit("content/calendar.md");
  g("update-ref", "refs/remotes/origin/main", cal);
  g("checkout", "-q", "-b", "draft");
  const post = commit("content/sources/a.md");
  const page = commit("src/pages/b.astro");
  assert.deepEqual(changedFiles({ before: first, sha: cal, cwd: dir }), ["content/calendar.md"]);
  assert.deepEqual(changedFiles({ before: "0".repeat(40), sha: post, cwd: dir }), ["content/sources/a.md"], "a new branch: since main");
  assert.equal(changedFiles({ before: "f".repeat(40), sha: post, cwd: dir }), null, "a force push's old head");
  g("update-ref", "-d", "refs/remotes/origin/main");
  assert.equal(changedFiles({ before: "", sha: post, cwd: dir }), null, "no main to compare");

  const out = path.join(dir, "out.txt");
  const summary = path.join(dir, "summary.md");
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(main({ EVENT: "push", BEFORE: first, SHA: cal, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: summary }, dir).full, false);
    assert.equal(main({ EVENT: "push", BEFORE: post, SHA: page, GITHUB_OUTPUT: out }, dir).full, true);
    assert.equal(main({ EVENT: "pull_request", GITHUB_OUTPUT: out }, dir).full, true);
  } finally { console.log = log; }
  assert.equal(fs.readFileSync(out, "utf8"), "full=false\nfull=true\nfull=true\n");
  assert.match(fs.readFileSync(summary, "utf8"), /build and static checks only .*1 changed file, all content-only/);
});

test("a file moved out of src/ into content/ is not a content-only push (no rename detection)", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-ciscope-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  const g = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...a], { cwd: dir, encoding: "utf8", env }).trim();
  fs.mkdirSync(path.join(dir, "src/content/blog"), { recursive: true });
  fs.writeFileSync(path.join(dir, "src/content/blog/x.md"), "A post long enough for git to see the move as a rename.\n".repeat(20));
  g("init", "-q"); g("add", "-A"); g("commit", "-q", "-m", "post");
  const before = g("rev-parse", "HEAD");
  fs.mkdirSync(path.join(dir, "content/sources"), { recursive: true });
  g("mv", "src/content/blog/x.md", "content/sources/x.md");
  g("commit", "-q", "-m", "move");
  const changed = changedFiles({ before, sha: g("rev-parse", "HEAD"), cwd: dir });
  assert.deepEqual(changed.sort(), ["content/sources/x.md", "src/content/blog/x.md"]);
  assert.equal(scope({ event: "push", changed }).full, true);
});

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-ciscope-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  const g = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...a], { cwd: dir, encoding: "utf8", env }).trim();
  const commit = (file) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), `${file} ${Math.random()}`); g("add", "-A"); g("commit", "-q", "-m", file); return g("rev-parse", "HEAD"); };
  g("init", "-q");
  return { dir, g, commit };
}

test("main compares with the last successful run, not the push's previous head: a cancelled run's changes are tested next", (t) => {
  const { dir, commit } = scratch(t);
  const good = commit("README.md");
  const before = commit("src/pages/index.astro"); // push A, its run cancelled or failed
  const sha = commit("content/calendar.md"); // push B, content only
  const asked = [];
  const run = (lastGood) => main({ EVENT: "push", REF: "refs/heads/main", BEFORE: before, SHA: sha, GITHUB_REPOSITORY: "o/r", GH_TOKEN: "t" }, dir, { lookup: (a) => { asked.push(a); return lastGood; } }).full;
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(run(good), true, "the wider range has push A's src/ change");
    assert.equal(run(before), false, "only B since a run that passed on A");
    assert.equal(run(null), true, "no successful run: everything");
    assert.equal(run(sha), true, "nothing changed since (a re-run): everything");
    assert.equal(main({ EVENT: "push", REF: "refs/heads/draft", BEFORE: before, SHA: sha }, dir, { lookup: () => { throw new Error("not for a branch"); } }).full, false, "a branch uses its pushed range");
  } finally { console.log = log; }
  assert.deepEqual(asked[0], { repo: "o/r", token: "t" });
});

test("the last successful run is asked of GitHub's API with the run's token, and anything odd is none", () => {
  const calls = [];
  const sha = "b".repeat(40);
  const run = (cmd, args, opts) => { calls.push({ cmd, args, token: opts.env.GH_TOKEN }); return `${sha}\n`; };
  assert.equal(lastGoodSha({ repo: "o/r", token: "tok", run }), sha);
  assert.deepEqual(calls, [{ cmd: "gh", args: ["api", "repos/o/r/actions/workflows/ci.yml/runs?branch=main&event=push&status=success&per_page=1", "--jq", ".workflow_runs[0].head_sha // empty"], token: "tok" }]);
  assert.equal(WORKFLOW, "ci.yml");
  assert.equal(lastGoodSha({ repo: "o/r", run: () => "" }), null, "no successful run");
  assert.equal(lastGoodSha({ repo: "o/r", run: () => "nope" }), null);
  assert.equal(lastGoodSha({ repo: "o/r", run: () => { throw new Error("HTTP 403"); } }), null, "a failed lookup");
  assert.equal(lastGoodSha(), null);
});

test("names outside ASCII are read as they are (git would quote them otherwise)", (t) => {
  const { dir, g, commit } = scratch(t);
  const before = commit("README.md");
  const sha = commit("src/pages/\u00e9t\u00e9.astro");
  assert.deepEqual(changedFiles({ before, sha, cwd: dir }), ["src/pages/\u00e9t\u00e9.astro"]);
  assert.equal(scope({ event: "push", changed: changedFiles({ before, sha, cwd: dir }) }).full, true);
  assert.equal(g("-c", "core.quotePath=true", "diff", "--name-only", before, sha).startsWith('"'), true, "git quotes it without -z (the case this guards)");
});
