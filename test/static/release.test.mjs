// release.test.mjs: the release check (scripts/check-release.mjs) on a stand-in fetch, never the network. The
// live check runs in .github/workflows/release-check.yml and with `npm run check:release`. From 0.1.11 the
// app's files come through the service to a signed-in account (#192), so the check is of the gate: the live
// page says sign-in and names no GitHub release, and the service refuses a release without a token and a
// file without a good signature. The half that read a public GitHub release went with those releases; a
// live page that is not the sign-in page fails, and nothing is ever asked of GitHub.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { API, checkRelease, PROBE_FILE, PROBE_QUERY, SITE_DOWNLOAD } from "../../scripts/check-release.mjs";
import { DOWNLOAD_FIXTURE, refusal } from "../lib/download.mjs";
import { ROOT } from "../lib/build.mjs";

const failed = (results) => results.filter((r) => r.ok === false).map((r) => r.name);
const signinPage = `<section aria-labelledby="dl-h" id="dl-signin" data-downloads="signin" data-dl-state="loading">`;
const answerOf = (name) => new Response(JSON.stringify(refusal(name).response), { status: refusal(name).status, headers: { "content-type": "application/json" } });
/** A stand-in for the live site and the service as the contract has them; `over` replaces an answer by URL. */
function gateFetch(over = {}) {
  const seen = [];
  const f = async (url, init = {}) => {
    seen.push({ url, init });
    if (url in over) return over[url]();
    if (url === SITE_DOWNLOAD) return new Response(signinPage, { status: 200 });
    if (url === `${API}/releases/latest`) return answerOf("latest.signedOut");
    if (url.startsWith(`${API}/dl/`)) return answerOf("dl.unsigned");
    return new Response("not found", { status: 404 });
  };
  f.seen = seen;
  return f;
}
const GATE = {
  page: `${SITE_DOWNLOAD} answers 200`,
  signin: `${SITE_DOWNLOAD} hands out downloads through sign-in`,
  noGithub: `${SITE_DOWNLOAD} names no GitHub release address`,
  latest: "the newest release is refused without a token (401 unauthorized)",
  unsigned: "a file is refused without a signature (403 forbidden)",
  madeUp: "a file is refused with a made-up signature (403 forbidden)",
};

test("the gate's probes have the contract's shapes, so the service refuses them for the reason meant", () => {
  assert.equal(API, DOWNLOAD_FIXTURE.api.base);
  assert.match(PROBE_FILE, new RegExp(DOWNLOAD_FIXTURE.patterns.versionAndFile));
  assert.match(`${API}/dl/${PROBE_FILE}${PROBE_QUERY}`, new RegExp(DOWNLOAD_FIXTURE.patterns.signedUrl));
});

test("the gate is checked, GitHub is never asked and no token is ever sent", async () => {
  const fetch = gateFetch();
  const results = await checkRelease({ fetch });
  assert.deepEqual(failed(results), []);
  assert.deepEqual(results.map((r) => r.name), [GATE.page, GATE.signin, GATE.noGithub, GATE.latest, GATE.unsigned, GATE.madeUp]);
  const urls = fetch.seen.map((s) => s.url);
  assert.ok(!urls.some((u) => /github/.test(u)), urls.join(", "));
  assert.deepEqual(urls, [SITE_DOWNLOAD, `${API}/releases/latest`, `${API}/dl/${PROBE_FILE}`, `${API}/dl/${PROBE_FILE}${PROBE_QUERY}`]);
  for (const s of fetch.seen) assert.deepEqual(Object.keys(s.init.headers ?? {}), ["User-Agent"], s.url);
});

test("an open gate fails: a release or a file answered without sign-in, or refused with another code", async () => {
  const run = async (url, answer) => failed(await checkRelease({ fetch: gateFetch({ [url]: answer }) }));
  const ok = (body) => () => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  assert.deepEqual(await run(`${API}/releases/latest`, ok({ version: "0.1.12", files: [] })), [GATE.latest]);
  assert.deepEqual(await run(`${API}/dl/${PROBE_FILE}`, () => new Response("bytes", { status: 200 })), [GATE.unsigned]);
  assert.deepEqual(await run(`${API}/dl/${PROBE_FILE}${PROBE_QUERY}`, () => answerOf("dl.unknownRelease")), [GATE.madeUp]);
  // The right status with another code is not the refusal meant (403 banned is not 401 unauthorized).
  assert.deepEqual(await run(`${API}/releases/latest`, () => answerOf("latest.banned")), [GATE.latest]);
  assert.deepEqual(await run(`${API}/releases/latest`, () => Promise.reject(new Error("no route"))), [GATE.latest]);
});

test("a live page that is down, or is not the sign-in page, fails, and the service is still checked", async () => {
  const withPage = async (answer) => {
    const fetch = gateFetch({ [SITE_DOWNLOAD]: answer });
    const results = await checkRelease({ fetch });
    return { failed: failed(results), results, urls: fetch.seen.map((s) => s.url) };
  };
  const down = await withPage(() => new Response("gone", { status: 404 }));
  assert.deepEqual(down.failed, [GATE.page]);
  // A build without the switch (it says so), and the page as it was up to 0.1.10: neither is the gate.
  const off = await withPage(() => new Response('<section data-downloads="off">', { status: 200 }));
  assert.deepEqual(off.failed, [GATE.signin]);
  assert.equal(off.results.find((r) => r.name === GATE.signin).detail, "it was built without PUBLIC_DOWNLOADS=signin");
  const old = await withPage(() => new Response('<section data-release="example/releases" id="dl"><a href="https://github.com/example/releases/releases/latest">x</a>', { status: 200 }));
  assert.deepEqual(old.failed, [GATE.signin, GATE.noGithub]);
  for (const r of [down, off, old]) {
    assert.ok(!r.urls.some((u) => /github/.test(u)), r.urls.join(", "));
    assert.equal(r.urls.filter((u) => u.startsWith(API)).length, 3);
  }
  assert.deepEqual((await withPage(() => Promise.reject(new Error("no route")))).failed, [GATE.page]);
});

test("a sign-in page that still names a GitHub release fails, and a link to a source repository does not", async () => {
  const run = async (href) => failed(await checkRelease({ fetch: gateFetch({ [SITE_DOWNLOAD]: () => new Response(`${signinPage}<a href="${href}">x</a>`, { status: 200 }) }) }));
  assert.deepEqual(await run("https://github.com/example/app-releases/releases/latest"), [GATE.noGithub]);
  assert.deepEqual(await run("https://api.github.com/repos/x/y"), [GATE.noGithub]);
  assert.deepEqual(await run("https://github.com/example/source"), []);
});

test("nothing of the old GitHub release check is left: its code, its matching, its fixture and its settings", () => {
  const script = readFileSync(join(ROOT, "scripts", "check-release.mjs"), "utf8").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(script, /api\.github\.com\/repos|SHA256SUMS|GITHUB_TOKEN|pick-dmg/);
  for (const gone of [["src", "lib", "pick-dmg.js"], ["test", "fixtures", "release.mjs"]]) assert.ok(!existsSync(join(ROOT, ...gone)), gone.join("/"));
  // No file the site builds from, and no setting, names the deleted releases repository.
  for (const f of [["src", "config.ts"], ["src", "pages", "download", "mac.astro"], ["vercel.json"], [".github", "workflows", "release-check.yml"]]) {
    assert.doesNotMatch(readFileSync(join(ROOT, ...f), "utf8").replace(/^\s*(?:\/\/|#|\*).*$/gm, ""), /manualyst-releases|PUBLIC_RELEASE_REPO|api\.github\.com/, f.join("/"));
  }
  // The list of settings is all comments, so it is read whole: it offers the switch and not the old setting.
  const example = readFileSync(join(ROOT, ".env.example"), "utf8");
  assert.doesNotMatch(example, /PUBLIC_RELEASE_REPO/);
  assert.match(example, /^# PUBLIC_DOWNLOADS=open$/m);
  assert.doesNotMatch(example, /signin/);
});
