// release.test.mjs: the release check (scripts/check-release.mjs) on a stand-in fetch, never the network. The
// live check runs in .github/workflows/release-check.yml and with `npm run check:release`. The app's files come
// through the service with no account (test/fixtures/download-contract-v2.json), so the check is that the way in
// is open and the rest is shut: the live page hands out downloads and names no GitHub release, the newest release
// is public, a link is made; a file without a good signature of either kind is refused, and so are the signed-in
// routes without a token (download-contract-v1.json). Each check fails alone here. No token is sent, no
// redirect of the service is followed, no file's bytes are read, and a signed link is never printed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { API, checkRelease, PROBE_ACCOUNT, PROBE_FILE, PROBE_PUBLIC, SIGNED_URL, SITE_DOWNLOAD } from "../../scripts/check-release.mjs";
import { ARM_ONLY, DOWNLOAD_FIXTURE, LATEST, PUBLIC_FIXTURE, publicRefusal, refusal } from "../lib/download.mjs";
import { ROOT } from "../lib/build.mjs";

const failed = (results) => results.filter((r) => r.ok === false).map((r) => r.name);
const openPage = '<section aria-labelledby="dl-h" data-downloads="open">';
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });
const answerOf = (r) => json(r.status, r.response);
const LINK = PUBLIC_FIXTURE.examples.find((e) => e.name === "public.download").responseHeaders.Location;
const redirect = (location) => new Response(null, { status: 302, headers: location === undefined ? {} : { location } });
const URLS = {
  latest: `${API}/public/releases/latest`,
  link: `${API}/public/download/arm64`,
  unsigned: `${API}/dl/${PROBE_FILE}`,
  account: `${API}/dl/${PROBE_FILE}${PROBE_ACCOUNT}`,
  anyone: `${API}/dl/${PROBE_FILE}${PROBE_PUBLIC}`,
  signedIn: `${API}/releases/latest`,
};
const GATE = {
  page: `${SITE_DOWNLOAD} answers 200`,
  open: `${SITE_DOWNLOAD} hands out downloads without an account`,
  noGithub: `${SITE_DOWNLOAD} names no GitHub release address`,
  latest: "the newest release is public (200, a version, four files)",
  link: "a download link is made without an account (302 to a signed address)",
  unsigned: "a file is refused without a signature (403 forbidden)",
  account: "a file is refused with a made-up signature of an account's link (403 forbidden)",
  anyone: "a file is refused with a made-up signature of a link without an account (403 forbidden)",
  signedIn: "the signed-in newest release is refused without a token (401 unauthorized)",
};

/** A stand-in for the live site and the service as the two contracts have them; `over` replaces an answer by URL. */
function gateFetch(over = {}) {
  const seen = [];
  const f = async (url, init = {}) => {
    seen.push({ url, init });
    if (url in over) return over[url]();
    if (url === SITE_DOWNLOAD) return new Response(openPage, { status: 200 });
    if (url === URLS.latest) return json(200, LATEST);
    if (url === URLS.link) return redirect(LINK);
    if (url === URLS.signedIn) return answerOf(refusal("latest.signedOut"));
    if (url.startsWith(`${API}/dl/`)) return answerOf(refusal("dl.unsigned"));
    return new Response("not found", { status: 404 });
  };
  f.seen = seen;
  return f;
}
/** The checks that fail when one address answers otherwise. */
const run = async (url, answer) => failed(await checkRelease({ fetch: gateFetch({ [url]: answer }) }));

/** A file as the service would send it, which notes whether anyone read of it or let go of it. */
function fileAnswer(status = 200, type = "application/x-apple-diskimage") {
  const seen = { read: 0, cancelled: 0 };
  // No reading ahead: a pull is someone reading.
  const body = new ReadableStream({ pull: (c) => (seen.read++, c.enqueue(new Uint8Array(1024))), cancel: () => void seen.cancelled++ }, { highWaterMark: 0 });
  return { seen, answer: () => new Response(body, { status, headers: { "content-type": type } }) };
}

test("the check's probes and its pattern are the contracts', so the service refuses them for the reason meant", () => {
  assert.equal(API, DOWNLOAD_FIXTURE.api.base);
  assert.match(PROBE_FILE, new RegExp(DOWNLOAD_FIXTURE.patterns.versionAndFile));
  assert.match(URLS.account, new RegExp(DOWNLOAD_FIXTURE.patterns.signedUrl));
  assert.match(URLS.anyone, new RegExp(PUBLIC_FIXTURE.patterns.signedUrl));
  assert.equal(SIGNED_URL.source, new RegExp(PUBLIC_FIXTURE.patterns.signedUrl).source);
  for (const [url, name] of [[URLS.latest, "public.latest"], [URLS.link, "public.download"]]) assert.equal(new URL(url).pathname, PUBLIC_FIXTURE.examples.find((e) => e.name === name).path);
});

test("as the contracts have it every check passes; each address is asked once, with no token, and no redirect is followed", async () => {
  const fetch = gateFetch();
  const results = await checkRelease({ fetch });
  assert.deepEqual(failed(results), []);
  assert.deepEqual(results.map((r) => r.name), Object.values(GATE));
  assert.ok(results.every((r) => r.ok === true));
  // The whole list: GitHub is not in it, and neither is the address the link was made for.
  assert.deepEqual(fetch.seen.map((s) => s.url), [SITE_DOWNLOAD, ...Object.values(URLS)]);
  for (const { url, init } of fetch.seen) {
    assert.deepEqual(Object.keys(init.headers ?? {}), ["User-Agent"], url);
    assert.equal(init.method ?? "GET", "GET", url);
    if (url !== SITE_DOWNLOAD) assert.equal(init.redirect, "manual", url);
  }
});

test("a newest release that is not public, or not whole, fails alone", async () => {
  const none = publicRefusal("public.latest.none");
  for (const [what, answer] of [
    ["no release", () => answerOf(none)],
    ["a sign-in asked for", () => answerOf(refusal("latest.signedOut"))],
    ["a page of Cloudflare's with a 200", () => new Response("<!DOCTYPE html><title>Just a moment...</title>", { status: 200, headers: { "content-type": "text/html" } })],
    ["JSON that is none", () => new Response("{", { status: 200, headers: { "content-type": "application/json" } })],
    ["no version", () => json(200, { ...LATEST, version: undefined })],
    ["no files", () => json(200, { version: LATEST.version })],
    ["one chip's files only", () => json(200, ARM_ONLY)],
    ["another version's files", () => json(200, { ...LATEST, version: "0.1.17" })],
    ["a file without its checksum", () => json(200, { ...LATEST, files: LATEST.files.map((f, i) => (i === 3 ? { ...f, sha256: "" } : f)) })],
    ["no connection", () => Promise.reject(new Error("no route"))],
  ]) assert.deepEqual(await run(URLS.latest, answer), [GATE.latest], what);
  // A file or a field the contract may add later is no failure.
  const more = { ...LATEST, minMacos: "14.0", files: [...LATEST.files, { name: "Manualyst-0.1.16-universal.dmg", size: 1, sha256: "a".repeat(64) }, null] };
  assert.deepEqual(await run(URLS.latest, () => json(200, more)), []);
  const part = await checkRelease({ fetch: gateFetch({ [URLS.latest]: () => json(200, ARM_ONLY) }) });
  assert.equal(part.find((r) => r.name === GATE.latest).detail, "HTTP 200, without Manualyst-0.1.16-x64.dmg, Manualyst-0.1.16-x64.zip");
});

test("a download link that is not made, or leads elsewhere, fails alone, and no address is printed", async () => {
  const account = DOWNLOAD_FIXTURE.signature.vectors.find((v) => v.valid).url;
  const zip = PUBLIC_FIXTURE.signature.vectors.find((v) => v.file.endsWith("arm64.zip")).url;
  for (const [what, answer] of [
    ["the limit", () => answerOf(publicRefusal("public.download.limited"))],
    ["no release", () => answerOf(publicRefusal("public.latest.none"))],
    ["a redirect to nowhere", () => redirect(undefined)],
    ["another host", () => redirect(LINK.replace("api.manualyst.com", "example.com"))],
    ["an account's link", () => redirect(account)],
    ["the update's file", () => redirect(zip)],
    ["the other chip's file", () => redirect(LINK.replace("arm64", "x64"))],
    ["a link with more after it", () => redirect(`${LINK}&x=1`)],
    ["another redirect", () => new Response(null, { status: 301, headers: { location: LINK } })],
    ["no connection", () => Promise.reject(new Error("no route"))],
  ]) {
    const results = await checkRelease({ fetch: gateFetch({ [URLS.link]: answer }) });
    assert.deepEqual(failed(results), [GATE.link], what);
    assert.doesNotMatch(JSON.stringify(results), /[?&]s=/, what);
  }
  // Not when it passes either: the output is a public log, and the address is good for ten minutes.
  assert.doesNotMatch(JSON.stringify(await checkRelease({ fetch: gateFetch() })), /[?&]s=/);
});

test("a shut door that stands open fails alone: a file or the signed-in release answered, or refused with another code", async () => {
  for (const name of ["unsigned", "account", "anyone"]) {
    assert.deepEqual(await run(URLS[name], fileAnswer().answer), [GATE[name]], name);
    assert.deepEqual(await run(URLS[name], () => answerOf(refusal("dl.unknownRelease"))), [GATE[name]], name);
    assert.deepEqual(await run(URLS[name], () => Promise.reject(new Error("no route"))), [GATE[name]], name);
  }
  assert.deepEqual(await run(URLS.signedIn, () => json(200, LATEST)), [GATE.signedIn]);
  // The right status with another code is not the refusal meant, nor is the right code's neighbour.
  assert.deepEqual(await run(URLS.signedIn, () => json(401, { error: "banned", message: "x" })), [GATE.signedIn]);
  assert.deepEqual(await run(URLS.signedIn, () => answerOf(refusal("latest.banned"))), [GATE.signedIn]);
  assert.deepEqual(await run(URLS.signedIn, () => Promise.reject(new Error("no route"))), [GATE.signedIn]);
});

test("a file's bytes are never read, whichever address hands one out and with whatever status", async () => {
  for (const url of Object.values(URLS))
    for (const status of [200, 206, 302, 401, 403]) {
      const { seen, answer } = fileAnswer(status);
      assert.equal((await run(url, answer)).length, 1, `${url} ${status}`);
      assert.deepEqual(seen, { read: 0, cancelled: 1 }, `${url} ${status}`);
    }
});

test("a live page that is down, or is not the open page, fails, and the service is still checked", async () => {
  const withPage = async (answer) => {
    const fetch = gateFetch({ [SITE_DOWNLOAD]: answer });
    const results = await checkRelease({ fetch });
    assert.deepEqual(fetch.seen.map((s) => s.url), [SITE_DOWNLOAD, ...Object.values(URLS)]);
    return { failed: failed(results), detail: results.find((r) => r.name === GATE.open)?.detail };
  };
  const page = (html) => () => new Response(html, { status: 200 });
  assert.deepEqual((await withPage(() => new Response("gone", { status: 404 }))).failed, [GATE.page]);
  assert.deepEqual((await withPage(() => Promise.reject(new Error("no route")))).failed, [GATE.page]);
  // A build without the switch, the page that asked for a sign-in, and the page as it was up to 0.1.10.
  assert.deepEqual(await withPage(page('<section data-downloads="off">')), { failed: [GATE.open], detail: "it was built without PUBLIC_DOWNLOADS=open" });
  assert.deepEqual(await withPage(page('<section data-downloads="signin">')), { failed: [GATE.open], detail: "it asks for a sign-in" });
  assert.deepEqual((await withPage(page('<section data-release="example/releases" id="dl"><a href="https://github.com/example/releases/releases/latest">x</a>'))).failed, [GATE.open, GATE.noGithub]);
});

test("an open page that still names a GitHub release fails alone, and a link to a source repository does not", async () => {
  const naming = (href) => run(SITE_DOWNLOAD, () => new Response(`${openPage}<a href="${href}">x</a>`, { status: 200 }));
  assert.deepEqual(await naming("https://github.com/example/app-releases/releases/latest"), [GATE.noGithub]);
  assert.deepEqual(await naming("https://api.github.com/repos/x/y"), [GATE.noGithub]);
  assert.deepEqual(await naming("https://github.com/example/source"), []);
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
