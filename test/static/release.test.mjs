// release.test.mjs: the release check (scripts/check-release.mjs) and the site's .dmg matching
// (src/lib/pick-dmg.js), on fixtures and a stand-in fetch, never the network. The live check runs in
// .github/workflows/release-check.yml and with `npm run check:release`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pickDmg } from "../../src/lib/pick-dmg.js";
import { checkRelease, parseSums, REPO, SITE_DOWNLOAD } from "../../scripts/check-release.mjs";
import { release, sums } from "../fixtures/release.mjs";
import { ROOT } from "../lib/build.mjs";

const clone = (o) => JSON.parse(JSON.stringify(o));
const page = `<section data-release="${REPO}" id="dl">`;

/** A stand-in fetch: the API answer, the sums file, optional download bodies, and the site page. */
function fakeFetch({ rel = release, sumsText = sums, bodies = {}, siteStatus = 200, siteHtml = page, apiStatus = 200 } = {}) {
  const seen = [];
  const reply = (status, body) => new Response(body, { status });
  const f = async (url) => {
    seen.push(url);
    if (url === `https://api.github.com/repos/${REPO}/releases/latest`) return reply(apiStatus, JSON.stringify(rel));
    if (url.endsWith("/SHA256SUMS.txt")) return reply(200, sumsText);
    if (url === SITE_DOWNLOAD) return reply(siteStatus, siteHtml);
    const name = url.split("/").pop();
    if (name in bodies) return reply(200, bodies[name]);
    return reply(404, "not found");
  };
  f.seen = seen;
  return f;
}
const failed = (results) => results.filter((r) => r.ok === false).map((r) => r.name);

test("the site's matching picks arm64.dmg and x64.dmg from the release", () => {
  assert.equal(pickDmg(release.assets, "arm64").name, "Manualyst-0.1.0-arm64.dmg");
  assert.equal(pickDmg(release.assets, "x64").name, "Manualyst-0.1.0-x64.dmg");
});

test("the matching reads other spellings, a universal build and a lone .dmg, and ignores other files", () => {
  const a = (...names) => names.map((name) => ({ name }));
  assert.equal(pickDmg(a("M-aarch64.dmg", "M-x86_64.dmg"), "arm64").name, "M-aarch64.dmg");
  assert.equal(pickDmg(a("M-apple-silicon.dmg", "M-intel.dmg"), "x64").name, "M-intel.dmg");
  assert.equal(pickDmg(a("M-universal.dmg", "M-arm64.zip"), "arm64").name, "M-universal.dmg");
  assert.equal(pickDmg(a("Manualyst.dmg", "SHA256SUMS.txt"), "x64").name, "Manualyst.dmg");
  // A lone .dmg is taken as universal (README); with two Apple silicon ones and no Intel one, Intel gets none.
  assert.equal(pickDmg(a("M-arm64.dmg", "M-x64.zip"), "x64").name, "M-arm64.dmg");
  assert.equal(pickDmg(a("M-arm64.dmg", "M-arm64-debug.dmg", "M-x64.zip"), "x64"), undefined);
});

test("the download page uses the shared matching, not a copy of it", () => {
  const src = readFileSync(join(ROOT, "src", "pages", "download", "mac.astro"), "utf8");
  assert.match(src, /import \{ pickDmg \} from "\.\.\/\.\.\/lib\/pick-dmg\.js"/);
  assert.doesNotMatch(src, /arm64\|aarch64/, "mac.astro has its own copy of the matching");
});

test("SHA256SUMS.txt lines are read with and without the binary marker", () => {
  const h = "a".repeat(64);
  const m = parseSums(`${h}  one.dmg\r\n${h.toUpperCase()} *two.dmg\n\nnot a line\n`);
  assert.deepEqual([...m], [["one.dmg", h], ["two.dmg", h]]);
});

test("the current release passes every check", async () => {
  const results = await checkRelease({ fetch: fakeFetch(), ci: true });
  assert.deepEqual(failed(results), []);
  assert.equal(results.length, 11);
});

test("a draft or prerelease fails", async () => {
  for (const k of ["draft", "prerelease"]) {
    const rel = { ...clone(release), [k]: true };
    assert.deepEqual(failed(await checkRelease({ fetch: fakeFetch({ rel }), ci: true })), ["not a draft or prerelease"]);
  }
});

test("a missing x64 .dmg fails, and the site's pick for Intel with it", async () => {
  const rel = clone(release);
  rel.assets = rel.assets.filter((a) => !a.name.endsWith("x64.dmg"));
  const f = failed(await checkRelease({ fetch: fakeFetch({ rel }), ci: true }));
  assert.ok(f.includes("x64 .dmg attached"), f.join(", "));
  assert.ok(f.includes("the site picks x64.dmg for Intel"), f.join(", "));
});

test("a sum that differs from GitHub's digest, or a .dmg missing from the sums, fails", async () => {
  const wrong = sums.replace(/^[0-9a-f]{4}/, "0000");
  assert.deepEqual(failed(await checkRelease({ fetch: fakeFetch({ sumsText: wrong }), ci: true })), ["SHA256SUMS.txt matches Manualyst-0.1.0-arm64.dmg"]);
  const short = sums.split("\n")[0];
  assert.deepEqual(failed(await checkRelease({ fetch: fakeFetch({ sumsText: short }), ci: true })), ["SHA256SUMS.txt matches Manualyst-0.1.0-x64.dmg"]);
});

test("without GitHub's digests the .dmg files are downloaded and hashed, or skipped in CI when too big", async () => {
  const bodies = { "Manualyst-0.1.0-arm64.dmg": "arm bytes", "Manualyst-0.1.0-x64.dmg": "intel bytes" };
  const sha = (s) => createHash("sha256").update(s).digest("hex");
  const small = clone(release);
  for (const a of small.assets) {
    delete a.digest;
    a.size = 10;
  }
  const sumsText = Object.entries(bodies).map(([n, b]) => `${sha(b)}  ${n}`).join("\n");
  const fetch = fakeFetch({ rel: small, sumsText, bodies });
  assert.deepEqual(failed(await checkRelease({ fetch, ci: true })), []);
  assert.ok(fetch.seen.some((u) => u.endsWith("arm64.dmg")), "the .dmg was not downloaded");
  // A download that does not match its sum fails.
  const bad = fakeFetch({ rel: small, sumsText, bodies: { ...bodies, "Manualyst-0.1.0-x64.dmg": "tampered" } });
  assert.deepEqual(failed(await checkRelease({ fetch: bad, ci: true })), ["SHA256SUMS.txt matches Manualyst-0.1.0-x64.dmg"]);
  // The real sizes (241 MB) are under the CI limit; 2 x 200 MB is over it: skipped in CI, downloaded locally.
  const big = clone(small);
  for (const a of big.assets) a.size = 200 * 1024 * 1024;
  const ciRun = fakeFetch({ rel: big, sumsText, bodies });
  const results = await checkRelease({ fetch: ciRun, ci: true });
  assert.deepEqual(failed(results), []);
  assert.equal(results.filter((r) => r.ok === "skip").length, 2);
  assert.ok(!ciRun.seen.some((u) => u.endsWith(".dmg")), "downloaded in CI over the limit");
  assert.deepEqual(failed(await checkRelease({ fetch: fakeFetch({ rel: big, sumsText, bodies }), ci: false })), []);
});

test("the site's download page failing, or built without the release repository, fails", async () => {
  assert.deepEqual(failed(await checkRelease({ fetch: fakeFetch({ siteStatus: 404 }), ci: true })), [`${SITE_DOWNLOAD} answers 200`]);
  assert.deepEqual(failed(await checkRelease({ fetch: fakeFetch({ siteHtml: "<h1>Coming soon</h1>" }), ci: true })), [`${SITE_DOWNLOAD} is built for ${REPO}`]);
});

test("an API error fails at once", async () => {
  assert.deepEqual(failed(await checkRelease({ fetch: fakeFetch({ apiStatus: 403 }), ci: true })), ["latest release found"]);
});
