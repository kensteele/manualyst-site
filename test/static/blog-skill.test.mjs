// blog-skill.test.mjs: the manualyst-blog skill (.claude/skills/manualyst-blog/, app issue #93) and the files it
// writes beside the posts. The skill is loadable (its name is its folder's, the description says when to use it
// and fits the 1,024-character limit, the body stays under 500 lines), every reference and script it names
// exists and every one it ships is named, references are one level deep, and its script parses. The skill, the
// calendar and the facts ledgers are committed but never built, so check-content never sees them: this runs the
// same rules (scripts/check-content.mjs itself, over a copy of them) so none of them can hold what a page may
// not. Negatives: a planted em dash and a planted forbidden word must each fail the same run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, runNode } from "../lib/build.mjs";

const SKILL = join(ROOT, ".claude", "skills", "manualyst-blog");
const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
// The skill names deployment details, so it is the owner's local, git-ignored file (test/static/aiseo.test.mjs
// fails if it is tracked). A checkout without it (CI) skips the skill's own checks; the calendar and the
// ledgers are checked either way.
const HAS_SKILL = existsSync(join(SKILL, "SKILL.md"));
const ifSkill = { skip: !HAS_SKILL && "the blog skill is a local file, absent here" };

test("the skill loads: name, description and a body of the right size", ifSkill, () => {
  const text = readFileSync(join(SKILL, "SKILL.md"), "utf8");
  const [, fm, body] = text.split(/^---\s*$/m);
  assert.ok(fm && body, "SKILL.md has no front matter");
  const field = (k) => (fm.match(new RegExp(`^${k}:\\s*(.*)$`, "m")) ?? [])[1]?.trim();
  assert.equal(field("name"), basename(SKILL), "the name is not the folder's");
  const description = field("description") ?? "";
  assert.match(description, /^This skill should be used when /, "the description does not say when to use it");
  assert.ok(description.length <= 1024, `the description is ${description.length} characters, over 1,024`);
  assert.ok(body.split("\n").length < 500, "the body is 500 lines or more");
});

test("every reference and script it names exists, every one it ships is named, and references are one level deep", ifSkill, () => {
  const skill = readFileSync(join(SKILL, "SKILL.md"), "utf8");
  // `references/...` is always the skill's own; `scripts/...` may also be the site's (scripts/make-og.mjs).
  const named = new Set([...skill.matchAll(/\b((?:references|scripts)\/[\w.-]+)/g)].map((m) => m[1]));
  for (const n of [...named].filter((x) => x.startsWith("references/"))) assert.ok(existsSync(join(SKILL, n)), `SKILL.md names ${n}, which does not exist`);
  for (const dir of ["references", "scripts"]) {
    for (const f of readdirSync(join(SKILL, dir))) {
      assert.ok(statSync(join(SKILL, dir, f)).isFile(), `${dir}/${f} is a folder: references stay one level deep`);
      assert.ok(named.has(`${dir}/${f}`), `${dir}/${f} is not named in SKILL.md`);
    }
  }
  const r = spawnSync(process.execPath, ["--check", join(SKILL, "scripts", "rehearse.mjs")], { encoding: "utf8" });
  assert.equal(r.status, 0, `scripts/rehearse.mjs does not parse:\n${r.stderr}`);
});

/** Runs scripts/check-content.mjs over copies of `paths` placed in a throwaway dist/ (as .txt, so all are read). */
function contentCheck(paths, plant = {}) {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-site-skill-"));
  try {
    const dist = join(dir, "dist");
    mkdirSync(dist);
    for (const p of paths) cpSync(p, join(dist, relative(ROOT, p).replace(/[\\/]/g, "__") + ".txt"));
    for (const [name, body] of Object.entries(plant)) writeFileSync(join(dist, name), body);
    const env = { ...process.env };
    delete env.VERCEL_ENV;
    return runNode(dir, [join(ROOT, "scripts", "check-content.mjs")], env);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const WRITTEN = () => [...(HAS_SKILL ? walk(SKILL) : []), join(ROOT, "content", "calendar.md"), ...walk(join(ROOT, "content", "sources"))];

test("the skill (where it is), the calendar and the facts ledgers pass the site's content rules", () => {
  const paths = WRITTEN();
  assert.ok(paths.length >= 7, "the skill or the calendar is missing");
  const r = contentCheck(paths);
  assert.equal(r.status, 0, r.out);
});

test("negatives: a planted em dash and a planted forbidden word fail the same run", () => {
  const dash = contentCheck(WRITTEN(), { "planted-dash.txt": "A post \u2014 with a dash." });
  assert.notEqual(dash.status, 0, "an em dash passed");
  assert.match(dash.out, /planted-dash\.txt: an em dash/);
  const word = contentCheck(WRITTEN(), { "planted-word.txt": "Notes about the Bronco manual." });
  assert.notEqual(word.status, 0, "a forbidden word passed");
  assert.match(word.out, /planted-word\.txt: Bronco/);
});
