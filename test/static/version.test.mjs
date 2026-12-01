// version.test.mjs: the released version comes from one constant (APP_VERSION in src/config.ts) and the site
// no longer tells anyone to use Open Anyway (test/lib/version.mjs has the rules). Checked on the production build
// in dist/, with negatives on a mutated copy: a stale version in the hero, old wording on another page, a stale
// JSON-LD version and an unreplaced token must each be caught. The pages that show the version read the constant
// (a source check), so a release changes one line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { appReleased, appVersion, checkVersions, versionProblems } from "../lib/version.mjs";

const DIST = join(ROOT, "dist");
const want = appVersion();
const list = (xs) => "\n" + xs.join("\n");

test("every page shows the released version and no unsigned-app wording outside text about 0.1.0", () => {
  const problems = checkVersions(DIST, want);
  assert.deepEqual(problems, [], list(problems));
  const home = readFileSync(join(DIST, "index.html"), "utf8");
  assert.ok(home.includes(`Version ${want}`), `the home page does not say Version ${want}`);
  assert.ok(home.includes(`"softwareVersion":"${want}"`), "the JSON-LD softwareVersion is not the release");
  assert.ok(readFileSync(join(DIST, "download", "mac", "index.html"), "utf8").includes("Still on 0.1.0?"), "the download page lost its note for 0.1.0");
});

test("the pages that name the version take it from APP_VERSION, not a literal", () => {
  const files = ["src/pages/index.astro", "src/pages/blog/[slug].astro", "src/lib/seo.ts", "src/pages/llms.txt.ts", "src/pages/docs/index.md", "src/pages/docs/quick-start.md"];
  const problems = [];
  for (const f of files) {
    const src = readFileSync(join(ROOT, f), "utf8");
    for (const m of src.matchAll(/(?:Manualyst|[Vv]ersion|softwareVersion:?)\s*"?(\d+\.\d+\.\d+)/g)) {
      // "From version 0.1.1 Manualyst is signed" is history, not the current version.
      if (/[Ff]rom\s+$/.test(src.slice(Math.max(0, m.index - 6), m.index))) continue;
      problems.push(`${f}: a literal version: ${m[0]}`);
    }
  }
  assert.deepEqual(problems, [], list(problems));
});

test("negatives: a stale version, old wording, a stale JSON-LD version and a raw token are caught", () => {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-site-version-"));
  try {
    const dist = join(dir, "dist");
    cpSync(DIST, dist, { recursive: true });
    const edit = (f, fn) => writeFileSync(join(dist, f), fn(readFileSync(join(dist, f), "utf8")));
    edit("index.html", (s) => s.replace(`Version ${want}`, "Version 0.1.0").replace(`"softwareVersion":"${want}"`, '"softwareVersion":"0.1.0"'));
    edit("compare/notebooklm/index.html", (s) => s.replace("</main>", "<p>The first time, confirm it with Open Anyway in System Settings.</p></main>"));
    edit("docs/index.html", (s) => s.replace("</main>", "<p>Manualyst %APP_VERSION% is out.</p></main>"));
    edit("how-it-works/index.html", (s) => s.replace("</main>", "<p>Manualyst 0.9.0 is out.</p></main>"));
    const problems = checkVersions(dist, want);
    const has = (re) => assert.ok(problems.some((p) => re.test(p)), `expected ${re} in:${list(problems)}`);
    has(/^\/: shows version 0\.1\.0/);
    has(/^\/: JSON-LD softwareVersion 0\.1\.0/);
    has(/^\/compare\/notebooklm: "Open Anyway" outside text about 0\.1\.0/);
    has(/^\/docs: an unreplaced %APP_VERSION%/);
    has(/^\/how-it-works: (shows version|names) 0\.9\.0/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("What's new opens with the release: its first entry is dated APP_RELEASED and names it", () => {
  const html = readFileSync(join(DIST, "whats-new", "index.html"), "utf8");
  const first = html.match(/<time datetime="([^"]+)"[\s\S]*?<h3[^>]*>([^<]*)<\/h3>/);
  assert.ok(first, "no dated entry on What's new");
  assert.equal(first[1], appReleased(), "the first entry is not dated APP_RELEASED");
  assert.equal(first[2], `Manualyst ${want} for Mac`, "the first entry is not the release");
});

test("negatives: from 0.1.2, 0.1.1's update wording outside history is caught, and text about 0.1.1 is not", () => {
  const page = (body) => `<html><head><title>T</title></head><body><main>${body}</main></body></html>`;
  const old = versionProblems("/", page("<p>It checks for a newer version once a day and tells you; it never installs one by itself.</p><p>A new version is still a new download.</p>"), "0.1.2");
  assert.ok(old.some((p) => /"checks for a newer version once a day and tells you" \(before in-app updates\)/.test(p)), old.join("\n"));
  assert.ok(old.some((p) => /"never installs"/.test(p)), old.join("\n"));
  assert.ok(old.some((p) => /"still a new download"/.test(p)), old.join("\n"));
  assert.deepEqual(versionProblems("/", page("<p>0.1.1 can only tell you about a new version; it never installs one.</p>"), "0.1.2"), []);
  assert.deepEqual(versionProblems("/whats-new", page("<p>Check for Updates never downloads or installs anything by itself.</p>"), "0.1.2"), []);
  // Before 0.1.2 the same sentence is the truth and passes.
  assert.deepEqual(versionProblems("/", page("<p>It checks for a newer version once a day and tells you; it never installs one by itself.</p>"), "0.1.1"), []);
});
