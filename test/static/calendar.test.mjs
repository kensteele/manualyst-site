// calendar.test.mjs: the content calendar (content/calendar.md, app issue #93) that the coordinator's loop reads.
// It must parse (one entry per table row, the fixed columns), use only the five statuses and four kinds, hold no
// preview address (the preview cell is "yes" or "-", since the repository is public), and
// agree with the posts in both directions: a published entry has a post with `draft: false` and its pubDate,
// an entry being drafted or reviewed has a post with `draft: true` that is not in the production build, an
// idea has no post yet, and every post has an entry. The floor (no gap of more than 14 days from the newest
// published post on) is checked too. Negatives on mutated copies of the text must each be caught.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { files } from "../lib/site.mjs";

export const COLUMNS = ["slug", "kind", "trigger", "sources", "target", "status", "branch", "preview", "post", "notes"];
export const STATUSES = ["idea", "drafted", "in review", "approved", "published"];
export const KINDS = ["release", "deep-dive", "showcase", "series", "novel-use", "comparison"];
const FLOOR_DAYS = 14;
const CALENDAR = join(ROOT, "content", "calendar.md");
const BLOG = join(ROOT, "src", "content", "blog");
const DIST = join(ROOT, "dist");

/** The entries of the calendar's "## Entries" table, one per row; throws when the table cannot be read. */
export function parseCalendar(text) {
  const section = text.split(/^## Entries\s*$/m)[1];
  if (section === undefined) throw new Error('no "## Entries" section');
  const rows = section.split("\n").filter((l) => l.trim().startsWith("|"));
  const cells = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  if (rows.length < 2) throw new Error("no table under Entries");
  const head = cells(rows[0]);
  if (head.join(",") !== COLUMNS.join(",")) throw new Error(`the columns are ${head.join(", ")}, not ${COLUMNS.join(", ")}`);
  if (!cells(rows[1]).every((c) => /^:?-{3,}:?$/.test(c))) throw new Error("the second row is not the table's separator");
  return rows.slice(2).map((l, i) => {
    const c = cells(l);
    if (c.length !== COLUMNS.length) throw new Error(`row ${i + 1} has ${c.length} cells, not ${COLUMNS.length}: ${l}`);
    if (c.some((x) => x === "")) throw new Error(`row ${i + 1} has an empty cell (write "-"): ${l}`);
    const e = Object.fromEntries(COLUMNS.map((k, j) => [k, c[j]]));
    return { ...e, target: dayOf(e.slug, e.target) };
  });
}

const validDate = (s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === s;
};
const days = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;

// The current release's day is one line, APP_RELEASED in src/config.ts: its post and its calendar row say "release" and
// mean that day. Once a newer release is out, an older post must have its own date.
const CONFIG = readFileSync(join(ROOT, "src", "config.ts"), "utf8");
const constant = (name) => new RegExp(`export const ${name} = "([^"]+)";`).exec(CONFIG)[1];
const CURRENT = `release-${constant("APP_VERSION").replaceAll(".", "-")}`;
const dayOf = (slug, day) => (day === "release" && slug === CURRENT ? constant("APP_RELEASED") : day);

/** The site's posts: slug -> { draft, pubDate } from each file's front matter. */
export function readPosts(dir = BLOG) {
  const posts = new Map();
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".md"))) {
    const fm = readFileSync(join(dir, f), "utf8").split(/^---\s*$/m)[1] ?? "";
    const draft = /^draft:\s*false\s*$/m.test(fm) ? false : /^draft:\s*true\s*$/m.test(fm) ? true : null;
    posts.set(f.replace(/\.md$/, ""), { draft, pubDate: dayOf(f.replace(/\.md$/, ""), (fm.match(/^pubDate:\s*"?(\d{4}-\d{2}-\d{2}|release\b)/m) ?? [])[1] ?? null) });
  }
  return posts;
}

/** Everything wrong with the calendar text against the posts. */
export function calendarProblems(text, posts) {
  let entries;
  try {
    entries = parseCalendar(text);
  } catch (e) {
    return [`the calendar does not parse: ${e.message}`];
  }
  const problems = [];
  const seen = new Set();
  let last = "";
  for (const e of entries) {
    const at = `${e.slug}:`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug)) problems.push(`${at} not a slug`);
    if (seen.has(e.slug)) problems.push(`${at} listed twice`);
    seen.add(e.slug);
    if (!KINDS.includes(e.kind)) problems.push(`${at} kind "${e.kind}" is not one of ${KINDS.join(", ")}`);
    if (!STATUSES.includes(e.status)) problems.push(`${at} status "${e.status}" is not one of ${STATUSES.join(", ")}`);
    if (!validDate(e.target)) problems.push(`${at} target "${e.target}" is not a date (YYYY-MM-DD)`);
    else if (e.target < last) problems.push(`${at} out of order: ${e.target} after ${last}`);
    else last = e.target;
    // The repository is public: a preview's address goes to the coordinator, and the cell only says one exists.
    if (e.preview !== "-" && e.preview !== "yes") problems.push(`${at} preview "${e.preview}" is not "yes" or "-" (a preview's address never goes in this public file)`);
    const post = posts.get(e.slug);
    const live = `https://manualyst.com/blog/${e.slug}`;
    if (e.status === "published") {
      if (!post) problems.push(`${at} published, but src/content/blog/${e.slug}.md does not exist`);
      else {
        if (post.draft !== false) problems.push(`${at} published, but the post is not "draft: false"`);
        if (post.pubDate !== e.target) problems.push(`${at} published on ${post.pubDate}, but the target is ${e.target}`);
      }
      if (e.post !== live) problems.push(`${at} published, but its post cell is not ${live}`);
    } else if (e.status === "idea") {
      if (post) problems.push(`${at} an idea, but the post file exists (its status is drafted or later)`);
    } else {
      if (!post) problems.push(`${at} ${e.status}, but src/content/blog/${e.slug}.md does not exist`);
      else if (post.draft !== true) problems.push(`${at} ${e.status} and not published, but the post is not "draft: true"`);
      if (e.branch === "-") problems.push(`${at} ${e.status}, but no branch is named`);
    }
    if (e.status !== "published" && e.post !== "-") problems.push(`${at} not published, but its post cell is "${e.post}"`);
  }
  for (const slug of posts.keys()) if (!seen.has(slug)) problems.push(`${slug}: a post with no calendar entry`);
  // The floor: from the newest published post on, no gap between consecutive target dates over FLOOR_DAYS.
  const dated = entries.filter((e) => validDate(e.target)).sort((a, b) => a.target.localeCompare(b.target));
  const from = dated.map((e) => e.status).lastIndexOf("published");
  for (let i = Math.max(0, from) + 1; i < dated.length; i++) {
    const gap = days(dated[i - 1].target, dated[i].target);
    if (gap > FLOOR_DAYS) problems.push(`${dated[i].slug}: ${gap} days after ${dated[i - 1].slug}, over the floor of ${FLOOR_DAYS}`);
  }
  return problems;
}

const TEXT = readFileSync(CALENDAR, "utf8");

test("the calendar parses, uses the fixed statuses and kinds, agrees with the posts and keeps the floor", () => {
  const problems = calendarProblems(TEXT, readPosts());
  assert.deepEqual(problems, [], "\n" + problems.join("\n"));
  assert.ok(parseCalendar(TEXT).length > 0, "the calendar has no entries");
});

test("the day of the current release is one line: its post and its row say release, and another post may not", () => {
  assert.equal(readPosts().get(CURRENT).pubDate, constant("APP_RELEASED"));
  const built = existsSync(join(DIST, "blog", CURRENT, "index.html")) && readFileSync(join(DIST, "blog", CURRENT, "index.html"), "utf8");
  if (built) assert.equal(/<time datetime="([^"]+)"/.exec(built)[1], constant("APP_RELEASED"), "the built post has another day");
  const older = TEXT.split("\n").find((l) => l.startsWith("| release-0-1-16 "));
  const moved = TEXT.replace(older, older.replace("| 2026-12-16 | published", "| release | published"));
  assert.notEqual(moved, TEXT);
  assert.ok(calendarProblems(moved, readPosts()).some((p) => p.includes('release-0-1-16: target "release" is not a date')));
});

test("every entry marked published has a post file, and every post has an entry", () => {
  const posts = readPosts();
  const entries = parseCalendar(TEXT);
  for (const e of entries.filter((x) => x.status === "published")) assert.ok(existsSync(join(BLOG, `${e.slug}.md`)), `${e.slug} is published but has no post file`);
  for (const slug of posts.keys()) assert.ok(entries.some((e) => e.slug === slug), `${slug} has no calendar entry`);
});

test("no calendar entry that is not published is in the production build", () => {
  assert.ok(existsSync(join(DIST, "index.html")), "no production build in dist/ (npm test builds it)");
  const html = files(DIST).filter((f) => /\.(html|xml|txt|json)$/.test(f)).map((f) => [f, readFileSync(join(DIST, f), "utf8")]);
  for (const e of parseCalendar(TEXT).filter((x) => x.status !== "published")) {
    assert.equal(existsSync(join(DIST, "blog", e.slug)), false, `${e.slug} (${e.status}) was built for production`);
    const linked = html.filter(([, t]) => t.includes(`/blog/${e.slug}`)).map(([f]) => f);
    assert.deepEqual(linked, [], `${e.slug} (${e.status}) is linked in the production build`);
  }
});

test("negatives: each broken rule is caught", () => {
  const posts = readPosts();
  const row = (slug) => TEXT.split("\n").find((l) => l.startsWith(`| ${slug} |`));
  const has = (text, re, p = posts) => {
    const problems = calendarProblems(text, p);
    assert.ok(problems.some((x) => re.test(x)), `expected ${re} in:\n${problems.join("\n")}`);
  };
  const published = parseCalendar(TEXT).find((e) => e.status === "published");
  const draft = parseCalendar(TEXT).find((e) => ["drafted", "in review", "approved"].includes(e.status));
  // An unknown status, a kind off the list, a bad date, a missing column.
  has(TEXT.replace(row(published.slug), row(published.slug).replace("| published |", "| live |")), /status "live" is not one of/);
  has(TEXT.replace(row(published.slug), row(published.slug).replace(`| ${published.kind} |`, "| essay |")), /kind "essay" is not one of/);
  has(TEXT.replace(row(published.slug), row(published.slug).replace(`| ${published.target} |`, "| 2026-13-40 |")), /is not a date/);
  has(TEXT.replace(/\| notes \|/, "|"), /does not parse: the columns are/);
  // A preview's address in its cell.
  has(TEXT.replace(row(published.slug), row(published.slug).replace(/\| - \| https:\/\/manualyst\.com\/blog\//, "| https://example-abc123.vercel.app | https://manualyst.com/blog/")), /preview "https:\/\/example-abc123\.vercel\.app" is not "yes" or "-"/);
  // A published entry whose post is missing, or is still a draft.
  const gone = new Map(posts);
  gone.delete(published.slug);
  has(TEXT, new RegExp(`${published.slug}: published, but src/content/blog/${published.slug}\\.md does not exist`), gone);
  has(TEXT, new RegExp(`${published.slug}: published, but the post is not "draft: false"`), new Map(posts).set(published.slug, { ...posts.get(published.slug), draft: true }));
  // A post with no entry.
  has(TEXT.replace(row(published.slug) + "\n", ""), new RegExp(`${published.slug}: a post with no calendar entry`));
  if (draft) {
    // A drafted entry whose post went out of draft, or that names no branch.
    has(TEXT, new RegExp(`${draft.slug}: ${draft.status} and not published, but the post is not "draft: true"`), new Map(posts).set(draft.slug, { ...posts.get(draft.slug), draft: false }));
    has(TEXT.replace(row(draft.slug), row(draft.slug).replace(`| ${draft.branch} |`, "| - |")), new RegExp(`${draft.slug}: ${draft.status}, but no branch is named`));
  }
  // A gap over the floor after the newest published post.
  const late = parseCalendar(TEXT).filter((e) => e.status !== "published").at(-1);
  has(TEXT.replace(row(late.slug), row(late.slug).replace(`| ${late.target} |`, "| 2027-12-31 |")), /over the floor of 14/);
});
