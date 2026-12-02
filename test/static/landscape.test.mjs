// landscape.test.mjs: the manualyst-landscape skill (.claude/skills/manualyst-landscape/), which a site agent or the
// coordinator's loop runs daily to watch Claude Code and the tools Manualyst competes with, and to file issues on the
// app repository. Its files must stay loadable and honest: SKILL.md's frontmatter parses as a strict YAML loader
// would (name equal to the folder, a third-person description with the trigger phrases), SKILL.md stays under 150
// lines, every reference file it names exists, no file holds an em dash, the tracked-tools list parses with a real
// date per row and Claude Code first, and the run log's headings are dates in order. It reads no build output, so it
// runs in well under a second. Negatives on mutated copies of the text must each be caught.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "../lib/build.mjs";

export const SKILL_DIR = join(ROOT, ".claude", "skills", "manualyst-landscape");
const SKILL = join(SKILL_DIR, "SKILL.md");
const TRACKED = join(SKILL_DIR, "references", "tracked-tools.md");
const RUNS = join(SKILL_DIR, "references", "runs.md");
export const REQUIRED_REFS = ["tracked-tools.md", "claude-code-watch.md", "rubric.md", "issue-template.md", "runs.md"];
export const TRIGGERS = ["what's new with competitors", "landscape", "gap check", "research tools", "Claude Code"];
export const MAX_LINES = 150;
export const COLUMNS = ["tool", "category", "what it is", "sources", "last checked", "last notable change"];
export const CATEGORIES = ["claude-code", "hosted", "local", "manuals", "extraction", "transcription", "graph-rag", "citation"];
const EM_DASH = "\u2014";

const read = (f) => readFileSync(f, "utf8");
const validDate = (s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === s;
};
// A day of slack for a run made in another time zone than the test machine's.
const notFuture = (s, now = new Date()) => Date.parse(`${s}T00:00:00Z`) <= now.valueOf() + 86400000;

/** SKILL.md's frontmatter as {key: value}, read as strictly as a YAML loader would; throws on anything it cannot read. */
export function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error("no frontmatter between --- lines at the top");
  const out = {};
  for (const line of m[1].split("\n")) {
    if (line.trim() === "") continue;
    const kv = line.match(/^([a-z][a-z0-9_-]*):(?: (.*))?$/);
    if (!kv) throw new Error(`not a "key: value" line: ${line}`);
    const [, key, raw = ""] = kv;
    if (key in out) throw new Error(`${key} given twice`);
    let value = raw.trim();
    if (/^"/.test(value)) {
      if (!/^"(?:[^"\\]|\\.)*"$/.test(value)) throw new Error(`${key}: an unclosed double-quoted string`);
      value = JSON.parse(value);
    } else if (/^'/.test(value)) {
      if (!/^'(?:[^']|'')*'$/.test(value)) throw new Error(`${key}: an unclosed single-quoted string`);
      value = value.slice(1, -1).replace(/''/g, "'");
    } else {
      // A plain scalar: YAML reads ": " as a mapping and " #" as a comment, and these first characters as syntax.
      if (/^[[\]{}>|*&!%@`,?-]/.test(value)) throw new Error(`${key}: a plain value cannot start with "${value[0]}"`);
      if (/: /.test(value) || /:$/.test(value)) throw new Error(`${key}: a plain value holds ": " (quote it)`);
      if (/\s#/.test(value)) throw new Error(`${key}: a plain value holds " #", which YAML reads as a comment`);
    }
    out[key] = value;
  }
  return out;
}

/** Everything wrong with SKILL.md's text: frontmatter, triggers, length, and the reference files it names. */
export function skillProblems(text, { folder = "manualyst-landscape", refsDir = join(SKILL_DIR, "references") } = {}) {
  const problems = [];
  let fm;
  try {
    fm = parseFrontmatter(text);
  } catch (e) {
    return [`the frontmatter does not parse: ${e.message}`];
  }
  if (fm.name !== folder) problems.push(`name "${fm.name}" is not the folder's name "${folder}"`);
  if (!fm.description) problems.push("no description");
  else {
    if (!/^This skill should be used when/.test(fm.description)) problems.push('the description does not start "This skill should be used when"');
    if (fm.description.length > 1024) problems.push(`the description is ${fm.description.length} characters, over 1,024`);
    for (const t of TRIGGERS) if (!fm.description.includes(t)) problems.push(`the description lacks the trigger "${t}"`);
  }
  if (!/^\d+\.\d+\.\d+$/.test(fm.version ?? "")) problems.push(`version "${fm.version}" is not X.Y.Z`);
  const lines = text.replace(/\n$/, "").split("\n").length;
  if (lines > MAX_LINES) problems.push(`SKILL.md has ${lines} lines, over ${MAX_LINES}`);
  const named = new Set([...text.matchAll(/references\/([a-z0-9-]+\.md)/g)].map((m) => m[1]));
  for (const r of REQUIRED_REFS) if (!named.has(r)) problems.push(`SKILL.md does not name references/${r}`);
  for (const r of named) if (!existsSync(join(refsDir, r))) problems.push(`references/${r} is named but does not exist`);
  return problems;
}

/** Lines holding an em dash, as "file:line". */
export function emDashProblems(files) {
  const out = [];
  for (const [name, text] of files) text.split("\n").forEach((l, i) => l.includes(EM_DASH) && out.push(`${name}:${i + 1} has an em dash`));
  return out;
}

/** The rows of the tracked-tools table under "## Tools"; throws when the table cannot be read. */
export function parseTracked(text) {
  const section = text.split(/^## Tools\s*$/m)[1];
  if (section === undefined) throw new Error('no "## Tools" section');
  const rows = section.split("\n").filter((l) => l.trim().startsWith("|"));
  const cells = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  if (rows.length < 3) throw new Error("no rows under Tools");
  const head = cells(rows[0]);
  if (head.join(",") !== COLUMNS.join(",")) throw new Error(`the columns are ${head.join(", ")}, not ${COLUMNS.join(", ")}`);
  if (!cells(rows[1]).every((c) => /^:?-{3,}:?$/.test(c))) throw new Error("the second row is not the table's separator");
  return rows.slice(2).map((l, i) => {
    const c = cells(l);
    if (c.length !== COLUMNS.length) throw new Error(`row ${i + 1} has ${c.length} cells, not ${COLUMNS.length}: ${l.slice(0, 80)}`);
    if (c.some((x) => x === "")) throw new Error(`row ${i + 1} has an empty cell: ${l.slice(0, 80)}`);
    return Object.fromEntries(COLUMNS.map((k, j) => [k, c[j]]));
  });
}

/** Everything wrong with the tracked-tools text. */
export function trackedProblems(text, now = new Date()) {
  let rows;
  try {
    rows = parseTracked(text);
  } catch (e) {
    return [`the tracked-tools list does not parse: ${e.message}`];
  }
  const problems = [];
  if (rows[0]?.tool !== "Claude Code" || rows[0]?.category !== "claude-code") problems.push("Claude Code is not the first row");
  const seen = new Set();
  for (const r of rows) {
    const at = `${r.tool}:`;
    if (seen.has(r.tool.toLowerCase())) problems.push(`${at} listed twice`);
    seen.add(r.tool.toLowerCase());
    if (!CATEGORIES.includes(r.category)) problems.push(`${at} category "${r.category}" is not one of ${CATEGORIES.join(", ")}`);
    const sources = r.sources.split(" ; ").map((s) => s.trim());
    for (const s of sources) if (!/^https:\/\/[^\s]+$/.test(s)) problems.push(`${at} source "${s}" is not an https URL`);
    if (!validDate(r["last checked"])) problems.push(`${at} last checked "${r["last checked"]}" is not a date (YYYY-MM-DD)`);
    else if (!notFuture(r["last checked"], now)) problems.push(`${at} last checked ${r["last checked"]} is in the future`);
    const change = r["last notable change"];
    const lead = change.match(/^(\d{4}-\d{2}-\d{2}):/);
    if (lead) {
      if (!validDate(lead[1])) problems.push(`${at} the last change's date "${lead[1]}" is not a real date`);
    } else if (!/^none seen\b/.test(change)) problems.push(`${at} the last notable change does not start with "YYYY-MM-DD:" or "none seen"`);
  }
  return problems;
}

/** Everything wrong with the run log's headings: each a real date (optionally " (n)"), in order. */
export function runsProblems(text) {
  const problems = [];
  let last = "";
  for (const m of text.matchAll(/^## (.+)$/gm)) {
    const h = m[1].trim();
    const d = h.match(/^(\d{4}-\d{2}-\d{2})(?: \(\d+\))?$/);
    if (!d || !validDate(d[1])) {
      problems.push(`run heading "${h}" is not a date (YYYY-MM-DD)`);
      continue;
    }
    if (d[1] < last) problems.push(`run ${h} is out of order after ${last}`);
    last = d[1];
  }
  return problems;
}

const skillFiles = () => {
  const out = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else out.push([relative(ROOT, p), read(p)]);
    }
  };
  walk(SKILL_DIR);
  return out;
};

test("SKILL.md's frontmatter parses, names the folder, carries the triggers, and every reference it names exists", () => {
  assert.deepEqual(skillProblems(read(SKILL)), []);
  for (const r of REQUIRED_REFS) assert.ok(existsSync(join(SKILL_DIR, "references", r)), `references/${r} is missing`);
});

test("no file of the skill, and not this test, holds an em dash", () => {
  const files = [...skillFiles(), [relative(ROOT, new URL(import.meta.url).pathname), read(new URL(import.meta.url))]];
  assert.ok(files.length >= REQUIRED_REFS.length + 2, "the skill's files were not found");
  assert.deepEqual(emDashProblems(files), []);
});

test("the tracked-tools list parses, with a real date per row and Claude Code first", () => {
  const rows = parseTracked(read(TRACKED));
  assert.ok(rows.length >= 20, `only ${rows.length} tracked tools`);
  assert.deepEqual(trackedProblems(read(TRACKED)), []);
});

test("the run log's headings are dates in order", () => {
  assert.deepEqual(runsProblems(read(RUNS)), []);
});

test("negatives: each defect in a mutated copy is caught", () => {
  const skill = read(SKILL);
  const tracked = read(TRACKED);
  const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `not caught (${re}): ${JSON.stringify(problems)}`);

  // Frontmatter.
  has(skillProblems(skill.replace(/^---\n/, "")), /does not parse: no frontmatter/);
  has(skillProblems(skill.replace("name: manualyst-landscape", "name: landscape")), /is not the folder's name/);
  has(skillProblems(skill.replace("description: This skill", "description: Note: this skill")), /holds ": "/);
  has(skillProblems(skill.replace("description: This skill", "description: [This skill")), /cannot start with/);
  has(skillProblems(skill.replace("version: 0.1.0", "version: 0.1.0\nversion: 0.2.0")), /given twice/);
  has(skillProblems(skill.replace('"gap check", ', "")), /lacks the trigger "gap check"/);
  has(skillProblems(skill.replace("This skill should be used when", "Use this skill when")), /does not start/);
  // Length and references.
  has(skillProblems(skill + "x\n".repeat(MAX_LINES)), /over 150/);
  has(skillProblems(skill.replace(/references\/rubric\.md/g, "references/rubrik.md")), /rubrik\.md is named but does not exist/);
  has(skillProblems(skill.replace(/references\/runs\.md/g, "the log")), /does not name references\/runs\.md/);
  // Em dashes.
  has(emDashProblems([["SKILL.md", skill.replace("## Ground rules", `## Ground rules ${EM_DASH} always`)]]), /SKILL\.md:\d+ has an em dash/);
  // The tracked-tools table.
  const rows = tracked.split("\n");
  const ccRow = rows.findIndex((l) => l.startsWith("| Claude Code |"));
  const second = ccRow + 1;
  const swapped = [...rows];
  [swapped[ccRow], swapped[second]] = [swapped[second], swapped[ccRow]];
  has(trackedProblems(swapped.join("\n")), /Claude Code is not the first row/);
  has(trackedProblems(tracked.replace("| 2026-12-02 | none seen", "| 2026-13-02 | none seen")), /is not a date/);
  has(trackedProblems(tracked.replace("| 2026-12-02 | none seen", "| soon | none seen")), /is not a date/);
  has(trackedProblems(tracked.replace("| 2026-12-02 | none seen", "| 2099-01-01 | none seen")), /in the future/);
  has(trackedProblems(tracked.replace("| 2026-12-02 | 2026-11-17:", "| 2026-12-02 | recently:")), /does not start with "YYYY-MM-DD:"/);
  has(trackedProblems(tracked.replace("| 2026-12-02 | 2026-11-17:", "| 2026-12-02 | 2026-02-30:")), /not a real date/);
  has(trackedProblems(tracked.replace("| local | Private", "| desktop | Private")), /category "desktop"/);
  has(trackedProblems(tracked.replace("https://pypi.org/project/citefact/", "pypi.org/project/citefact")), /is not an https URL/);
  has(trackedProblems(tracked.replace("| last checked |", "| checked |")), /does not parse: the columns/);
  has(trackedProblems(tracked.replace(/\| PrivateGPT \| local \|/, "| PrivateGPT | local | | |")), /does not parse: row \d+ has/);
  has(trackedProblems(tracked + "| AnythingLLM | local | again | https://example.com | 2026-12-02 | none seen |\n"), /listed twice/);
  // The run log.
  has(runsProblems("## 2026-12-02\n\n## 2026-12-01\n"), /out of order/);
  has(runsProblems("## December 2\n"), /not a date/);
  assert.deepEqual(runsProblems("## 2026-12-02\n\n## 2026-12-02 (2)\n## 2026-12-03\n"), []);
});
