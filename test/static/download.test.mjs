// download.test.mjs: the static side of sign in to download (#192) against the shared fixture
// (test/fixtures/download-contract-v1.json). The page's module (public/share/download.js) in Node with a
// stand-in fetch: the patterns are the contract's, the pick, the link it will go to, the wording, and the
// read of the newest release with the session's rules. The switch: dist/ is built with PUBLIC_DOWNLOADS=signin,
// as the live site is from 0.1.11 (test/lib/build.mjs): it has the sign-in page, names no GitHub address, holds
// no link to a file, stays indexed, and passes the site's link, metadata and sitemap checks; a build without
// the switch (a throwaway copy) offers no download and has nothing of the sign-in page, nor of the page that
// read a GitHub release up to 0.1.10; an unknown value is the same as none. vercel.json:
// the page's policy allows exactly the inline scripts the two builds carry, by hash. And Privacy says what
// downloading keeps. The browser side is test/browser/download.test.mjs.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT, buildSignin, runNode } from "../lib/build.mjs";
import { checkLinks, checkMeta, checkSitemap, fingerprinted, pages } from "../lib/site.mjs";
import { headersFor, sourceToRegExp } from "../lib/vercel-serve.mjs";
import { directives, DOWNLOAD_FIXTURE as FIXTURE, DOWNLOAD_FIXTURE_PATH, DOWNLOAD_FIXTURE_SHA256, downloadPage, inlineScriptHashes, LATEST, refusal } from "../lib/download.mjs";
import { ApiError } from "../../public/share/api.js";
import { SESSION_KEY, sessionStore } from "../../public/share/session.js";
import { checkedRelease, dmgFor, downloadDetail, failure, FILE_RE, latestRelease, linkFor, mayDownload, mb, releaseLine, SIGNED_URL_RE, TEXT } from "../../public/share/download.js";

const DIST = join(ROOT, "dist");
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const header = (path, key) => headersFor(VERCEL, path).find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;
const API = FIXTURE.api.base;
const clone = (o) => JSON.parse(JSON.stringify(o));
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const refused = (name) => json(refusal(name).status, refusal(name).response, refusal(name).responseHeaders ?? {});

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), m };
}
/** A fetch stand-in over a map of "METHOD /path" to a Response, a list of them, or a function of init. */
function routes(map) {
  const calls = [];
  const f = async (url, init = {}) => {
    const key = `${init.method} ${url.slice(API.length)}`;
    calls.push({ key, init });
    const next = Array.isArray(map[key]) ? map[key].shift() : map[key];
    if (!next) throw new Error(`unexpected call ${key}`);
    return typeof next === "function" ? next(init) : next.clone();
  };
  return Object.assign(f, { calls });
}
const SESSION = { accessToken: "a1", refreshToken: "r1", expiresAt: 2_000_000_000 };
const NOW = 2_000_000_000 - 3000;
const signedIn = () => {
  const store = sessionStore(fakeStorage());
  store.save(SESSION);
  return store;
};
const ACCOUNT = FIXTURE.accounts.mayDownload.account;

// A build without the switch, made once for the tests that look at what such a build holds.
let offBuild;
const off = () => (offBuild ??= buildSignin({ PUBLIC_DOWNLOADS: "" }));
after(() => offBuild?.remove());

describe("the shared fixture", () => {
  test("is byte for byte the coordinator's file", () => {
    assert.equal(createHash("sha256").update(readFileSync(DOWNLOAD_FIXTURE_PATH)).digest("hex"), DOWNLOAD_FIXTURE_SHA256);
    assert.equal(FIXTURE.contract, "download-contract-v1");
  });
});

describe("download.js", () => {
  test("its patterns are the contract's, and it names the contract's host", () => {
    assert.equal(FILE_RE.source, new RegExp(FIXTURE.patterns.file).source);
    assert.equal(SIGNED_URL_RE.source, new RegExp(FIXTURE.patterns.signedUrl).source);
    for (const v of FIXTURE.signature.vectors) assert.ok(SIGNED_URL_RE.test(v.url), v.name);
    assert.ok(FIXTURE.signature.urlTemplate.startsWith(`${API}/dl/`));
  });

  test("picks the .dmg of each chip by the contract's file names", () => {
    const release = checkedRelease(LATEST);
    for (const arch of ["arm64", "x64"]) assert.equal(dmgFor(release, arch).name, `Manualyst-${LATEST.version}-${arch}.dmg`);
    // A .zip is the app's update, never offered here; a release without the .dmg offers nothing for that chip.
    const zips = checkedRelease({ ...LATEST, files: LATEST.files.filter((f) => f.name.endsWith(".zip")) });
    assert.equal(dmgFor(zips, "arm64"), undefined);
  });

  test("keeps only an answer of the contract's shape", () => {
    assert.deepEqual(checkedRelease(LATEST), { version: LATEST.version, date: LATEST.date, files: LATEST.files });
    for (const bad of [null, {}, { version: "1.2", files: [] }, { version: "0.1.12" }, { version: "0.1.12", files: "x" }]) assert.equal(checkedRelease(bad), null);
    const odd = clone(LATEST);
    odd.files[0].name = "Manualyst-0.1.11-arm64.dmg"; // another version's file
    odd.files[1].sha256 = "nope";
    odd.files[2].size = 0;
    odd.files.push({ name: "evil.dmg", size: 1, sha256: "a".repeat(64) }, null);
    assert.deepEqual(checkedRelease(odd).files.map((f) => f.name), [LATEST.files[3].name]);
  });

  test("goes only to a signed link of the service for the very file it offers", () => {
    const release = checkedRelease(LATEST);
    const arm = dmgFor(release, "arm64");
    assert.equal(linkFor(release, arm), LATEST.files[0].url);
    assert.equal(linkFor(release, arm), FIXTURE.signature.vectors[0].url);
    const withUrl = (url) => linkFor(release, { ...arm, url });
    const good = arm.url;
    for (const [why, url] of [
      ["another host", good.replace("api.manualyst.com", "api.manualyst.com.example.net")],
      ["http", good.replace("https://", "http://")],
      ["another file's link", LATEST.files[1].url],
      ["the .zip's link", LATEST.files[2].url],
      ["an extra parameter", `${good}&x=1`],
      ["another order", good.replace(/\?e=(\d+)&a=([^&]+)&s=(.+)$/, "?a=$2&e=$1&s=$3")],
      ["no signature", good.replace(/&s=.*$/, "")],
      ["unsigned", refusal("dl.unsigned").path.replace("/v1", API)],
      ["a script address", "javascript:alert(1)"],
      ["nothing", undefined],
    ]) assert.equal(withUrl(url), null, why);
    assert.equal(linkFor(release, undefined), null);
  });

  test("a confirmed email is enough: pending, approved and paused accounts may download, a banned one may not", () => {
    for (const [status, { download }] of Object.entries(FIXTURE.statuses)) {
      const account = { ...ACCOUNT, status, canDownload: download };
      assert.equal(mayDownload(account), download, status);
      assert.equal(downloadDetail(account), download ? "This account can download Manualyst." : FIXTURE.messages.banned, status);
    }
    assert.equal(ACCOUNT.status, "pending");
    assert.equal(mayDownload(ACCOUNT), true);
    assert.equal(mayDownload(FIXTURE.accounts.banned.account), false);
    assert.equal(mayDownload(null), false);
  });

  test("says the contract's sentence for a banned account, No release yet for none, and the service's words otherwise", () => {
    const err = (name) => new ApiError(refusal(name).response.error, { status: refusal(name).status, message: refusal(name).response.message, retryAfter: refusal(name).response.retryAfter ?? null });
    assert.deepEqual(failure(err("latest.banned")), { state: "banned", text: FIXTURE.messages.banned });
    assert.equal(TEXT.banned, FIXTURE.messages.banned);
    assert.deepEqual(failure(err("latest.unknownRelease")), { state: "none", text: "No release yet." });
    assert.deepEqual(failure(err("latest.rateLimited")), { state: "error", text: "Too many tries. Try again in 30 minutes." });
    assert.deepEqual(failure(err("latest.badManifest")), { state: "error", text: "Something went wrong." });
    assert.deepEqual(failure(new ApiError("unreachable")), { state: "error", text: "The service could not be reached. Check your connection and try again." });
  });

  test("writes the version, the date and the size", () => {
    assert.equal(releaseLine(checkedRelease(LATEST), "en-US"), "Version 0.1.12, released December 20, 2026.");
    assert.equal(releaseLine({ version: "0.1.12", date: "" }, "en-US"), "Version 0.1.12.");
    assert.equal(mb(121402184), "116 MB");
  });

  describe("reading the newest release", () => {
    test("signed out it asks the service nothing", async () => {
      const f = routes({});
      assert.deepEqual(await latestRelease({ store: sessionStore(fakeStorage()), fetchImpl: f, now: NOW }), { signedOut: true });
      assert.deepEqual(f.calls, []);
    });

    test("signed in it reads the account, then the release with the same token", async () => {
      const f = routes({ "GET /account": json(200, ACCOUNT), "GET /releases/latest": json(200, LATEST) });
      const r = await latestRelease({ store: signedIn(), fetchImpl: f, now: NOW });
      assert.deepEqual(r, { release: checkedRelease(LATEST) });
      assert.deepEqual(f.calls.map((c) => [c.key, c.init.headers.authorization]), [["GET /account", "Bearer a1"], ["GET /releases/latest", "Bearer a1"]]);
    });

    test("a token that is nearly over is renewed first, so a page left open still gets its link", async () => {
      const fresh = { session: { accessToken: "a2", refreshToken: "r2", expiresAt: 2_000_003_600 } };
      const f = routes({ "POST /auth/refresh": json(200, fresh), "GET /account": json(200, ACCOUNT), "GET /releases/latest": json(200, LATEST) });
      const store = signedIn();
      const r = await latestRelease({ store, fetchImpl: f, now: 2_000_000_000 - 10 });
      assert.ok(r.release);
      assert.deepEqual(f.calls.map((c) => c.key), ["POST /auth/refresh", "GET /account", "GET /releases/latest"]);
      assert.equal(f.calls[2].init.headers.authorization, "Bearer a2");
      assert.equal(store.load().accessToken, "a2");
    });

    test("a 401 on the release ends the session here", async () => {
      const f = routes({ "GET /account": json(200, ACCOUNT), "GET /releases/latest": refused("latest.signedOut") });
      const store = signedIn();
      assert.deepEqual(await latestRelease({ store, fetchImpl: f, now: NOW }), { signedOut: true });
      assert.equal(store.load(), null);
    });

    test("a session the service no longer takes is signed out without asking for the release", async () => {
      const f = routes({ "GET /account": refused("latest.signedOut"), "POST /auth/refresh": refused("latest.signedOut") });
      const store = signedIn();
      assert.deepEqual(await latestRelease({ store, fetchImpl: f, now: NOW }), { signedOut: true });
      assert.ok(!f.calls.some((c) => c.key === "GET /releases/latest"));
      assert.equal(store.load(), null);
    });

    test("a refusal, a limit and an answer of another shape are errors, and the session is kept", async () => {
      for (const [name, code] of [["latest.banned", "banned"], ["latest.unknownRelease", "gone"], ["latest.rateLimited", "rate_limited"], ["latest.badManifest", "server_error"]]) {
        const store = signedIn();
        const f = routes({ "GET /account": json(200, ACCOUNT), "GET /releases/latest": refused(name) });
        await assert.rejects(latestRelease({ store, fetchImpl: f, now: NOW }), (e) => e instanceof ApiError && e.code === code, name);
        assert.deepEqual(store.load(), SESSION, name);
      }
      const f = routes({ "GET /account": json(200, ACCOUNT), "GET /releases/latest": json(200, { hello: 1 }) });
      await assert.rejects(latestRelease({ store: signedIn(), fetchImpl: f, now: NOW }), (e) => e.code === "server_error");
    });
  });
});

describe("a build without the switch", () => {
  test("offers no download and says so, with nothing of the sign-in page and nothing of the old GitHub page", () => {
    const dist = off().dist;
    const html = downloadPage(dist);
    const root = parse(html);
    assert.equal(root.querySelector('section[data-downloads="off"] h1').text, "This build offers no download");
    for (const gone of ['data-downloads="signin"', "data-signin", "/share/download.js", "/share/download.css", "challenges.cloudflare.com", "dl-signin"]) assert.ok(!html.includes(gone), gone);
    // The page that read a public GitHub release (up to 0.1.10) is gone from the code, whatever the shell sets.
    for (const gone of ["data-release", "github", ".dmg\"", "nostart"]) assert.ok(!html.toLowerCase().includes(gone), gone);
    const privacy = readFileSync(join(dist, "privacy", "index.html"), "utf8");
    assert.match(privacy, /This build of the site offers no download\./);
    // The app's update check is the app's own matter: the same sentence as in the live site's build.
    assert.match(privacy, /the Mac app asks our service whether a newer release is out/);
    assert.doesNotMatch(privacy, /asks GitHub's public API|the Mac app asks GitHub/);
    assert.ok(!privacy.includes("Downloads.</strong>"));
    // Turnstile is on three pages in this build (the owner's page has the sign-in parts, #203), and Privacy names the three.
    const said = parse(privacy).querySelector("main").text.replace(/\s+/g, " ");
    assert.ok(said.includes("Cloudflare Turnstile checks that the sign-in and Report forms are used by a person; it runs only on the pages that have one: sign-in, Report and the site owner's own page."));
    const withTurnstile = pages(dist).filter((p) => p.html.includes("challenges.cloudflare.com/turnstile")).map((p) => p.path).sort();
    assert.deepEqual(withTurnstile, ["/admin", "/report", "/signin"]);
    // /signin says nothing of downloads while they need no account.
    assert.equal(parse(readFileSync(join(dist, "signin", "index.html"), "utf8")).querySelector("[data-signin-downloads]"), null);
  });
});

/** Runs scripts/check-content.mjs over a throwaway dist/ holding only a /download/mac page, beside `vercel` (or none). */
function policyCheck(pageHtml, vercel = readFileSync(join(ROOT, "vercel.json"), "utf8")) {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-site-policy-"));
  try {
    mkdirSync(join(dir, "dist", "download", "mac"), { recursive: true });
    writeFileSync(join(dir, "dist", "download", "mac", "index.html"), pageHtml);
    // The page carries the analytics loader (#203), and the check reads the loader for the two hosts the
    // page's policy must allow for it: the loader goes in beside the page, as in a build.
    writeFileSync(join(dir, "dist", "analytics.js"), readFileSync(join(ROOT, "public", "analytics.js"), "utf8"));
    if (vercel !== null) writeFileSync(join(dir, "vercel.json"), vercel);
    const env = { ...process.env };
    delete env.VERCEL_ENV;
    return runNode(dir, [join(ROOT, "scripts", "check-content.mjs")], env);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("the build's own check of the download page against its policy", () => {
  const page = downloadPage(DIST);
  const sha = (text) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

  test("passes the page as built, and reads the same hashes as the tests do", () => {
    const r = policyCheck(page);
    assert.equal(r.status, 0, r.out);
  });

  test("a changed inline script fails the build and names the hash to add", () => {
    const marker = 'localStorage.getItem("manualyst-theme")';
    assert.ok(page.includes(marker), "the layout's theme script is not where this test looks");
    const changed = page.replace(marker, 'localStorage.getItem("manualyst-theme-2")');
    const r = policyCheck(changed);
    assert.notEqual(r.status, 0, "a page whose inline script the policy refuses passed the build");
    const added = inlineScriptHashes(changed).filter((h) => !inlineScriptHashes(page).includes(h));
    assert.equal(added.length, 1);
    assert.match(r.out, /script\(s\) the page's policy in vercel\.json refuses/);
    assert.ok(r.out.includes(added[0]), `the output does not name ${added[0]}:\n${r.out}`);
  });

  test("a new inline script, or one from a host the policy does not name, fails it too", () => {
    const beacon = 'navigator.sendBeacon("/x")';
    const inline = policyCheck(page.replace("</body>", `<script>${beacon}</script></body>`));
    assert.notEqual(inline.status, 0);
    assert.ok(inline.out.includes(sha(beacon)), inline.out);
    const outside = policyCheck(page.replace("</body>", '<script defer src="https://static.example.net/beacon.min.js"></script></body>'));
    assert.notEqual(outside.status, 0);
    assert.ok(outside.out.includes("https://static.example.net"), outside.out);
    // The site's own files, Turnstile's host (which the policy names) and a data block pass.
    const fine = policyCheck(page.replace("</body>", '<script type="module" src="/share/x.js"></script><script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" defer></script><script type="application/ld+json">{"a":1}</script></body>'));
    assert.equal(fine.status, 0, fine.out);
  });

  test("a page with no policy beside it fails: nothing was checked", () => {
    const none = policyCheck(page, null);
    assert.notEqual(none.status, 0);
    assert.match(none.out, /no vercel\.json with a Content-Security-Policy for \/download\/mac/);
    const other = policyCheck(page, JSON.stringify({ headers: [{ source: "/(.*)", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }] }] }));
    assert.notEqual(other.status, 0);
  });
});

describe("the build with PUBLIC_DOWNLOADS=signin (dist/, as the live site is built)", () => {
  // dist/ itself: test/lib/build.mjs builds it with the switch, so every other suite reads this page too.
  const build = { dist: DIST };
  let html;
  let root;
  before(() => {
    html = downloadPage(build.dist);
    root = parse(html);
  });

  test("is the sign-in page: its section, the sign-in parts, its script and Turnstile's", () => {
    const section = root.querySelector('section[data-downloads="signin"]');
    assert.ok(section, "no sign-in section");
    assert.equal(section.getAttribute("data-dl-state"), "loading");
    assert.equal(section.querySelector("[data-dl-status]").text, "Checking your sign-in.");
    assert.equal(TEXT.checking, "Checking your sign-in.");
    assert.ok(section.querySelector("[data-signin]"));
    // The page mounts the parts itself, with its own wording: they must not mount themselves as on /signin.
    assert.equal(section.querySelector("[data-signin]").getAttribute("data-auto"), undefined);
    // The page's script and styles are fingerprinted copies in /_astro/ (scripts/fingerprint-assets.mjs).
    assert.equal(section.querySelectorAll(`script[type="module"][src="${fingerprinted(build.dist, "site-download", ".js")}"]`).length, 1);
    assert.equal(root.querySelectorAll('head script[src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"]').length, 1);
    assert.equal(root.querySelectorAll(`head link[rel="stylesheet"][href="${fingerprinted(build.dist, "site-download", ".css")}"]`).length, 1);
    assert.match(section.querySelector("noscript").text, /Downloading needs JavaScript, to sign in\./);
    // The download buttons are buttons, hidden until the script has an answer; no link stands in for them.
    assert.equal(section.querySelector("[data-dl-ready]").getAttribute("hidden"), "");
    for (const sel of ["[data-dl-primary]", "[data-dl-other]", "[data-dl-retry]"]) assert.equal(section.querySelector(sel).tagName, "BUTTON", sel);
  });

  test("names no GitHub address and holds no link to any file", () => {
    assert.ok(!/github/i.test(html), html.match(/.{60}github.{60}/is)?.[0]);
    assert.ok(!html.includes("data-release"));
    for (const re of [/Manualyst-\d/, /\/v1\/dl\//, /\.zip\b/, /href="[^"]*\.dmg/, /api\.manualyst\.com/]) assert.doesNotMatch(html, re);
    const section = root.querySelector('section[data-downloads="signin"]');
    assert.doesNotMatch(section.outerHTML, /\.dmg/);
    assert.deepEqual(section.querySelectorAll("a[href]").map((a) => a.getAttribute("href")), []);
  });

  test("every script and style it loads is the site's own or Turnstile's", () => {
    const srcs = root.querySelectorAll("script[src]").map((s) => s.getAttribute("src"));
    assert.deepEqual(srcs.filter((s) => !s.startsWith("/")), ["https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"]);
    assert.deepEqual(root.querySelectorAll('link[rel="stylesheet"]').map((l) => l.getAttribute("href")).filter((h) => !h.startsWith("/")), []);
  });

  test("the build's own check passes its page too, and /signin says that a download needs no approval", () => {
    const r = policyCheck(html);
    assert.equal(r.status, 0, r.out);
    const line = parse(readFileSync(join(build.dist, "signin", "index.html"), "utf8")).querySelector("[data-signin-downloads]");
    assert.ok(line, "no line about downloads on /signin");
    assert.equal(line.text.replace(/\s+/g, " ").trim(), "Downloading the app needs only this: an account that is waiting for approval can already download Manualyst.");
    assert.equal(line.querySelector("a").getAttribute("href"), "/download/mac");
  });

  test("stays indexed, and the build passes the link, metadata and sitemap checks", () => {
    assert.equal(root.querySelector('meta[name="robots"]'), null);
    assert.equal(root.querySelector('link[rel="canonical"]').getAttribute("href"), "https://manualyst.com/download/mac");
    assert.ok(readFileSync(join(build.dist, "sitemap.xml"), "utf8").includes("<loc>https://manualyst.com/download/mac</loc>"));
    const problems = [...checkLinks(build.dist).problems, ...checkMeta(build.dist), ...checkSitemap(build.dist)];
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
  });

  test("Privacy says what downloading keeps, and no longer that the download comes from GitHub", () => {
    const page = parse(readFileSync(join(build.dist, "privacy", "index.html"), "utf8"));
    const text = page.querySelector("main").text.replace(/\s+/g, " ");
    // Whole sentences, checked against the plan for #192 (sections 2.4 to 2.6) and the fixture: a reworded
    // claim has to be checked again.
    for (const s of [
      "Short version: this website keeps nothing about you unless you sign in, to download the app or to share a page, and the app keeps your library on your own computer.",
      "The Mac download page asks you to sign in, and the download comes from our own service, not from anyone else.",
      "Three things use a service of ours: downloading the app, the app's check for updates, and sharing a page the assistant wrote through a private link.",
      "Downloading the app needs an account with a confirmed email address; it does not wait for approval. A download link is made for your account, is good for ten minutes, and holds a random value of the account, never your email address. Each link that is used is counted once: the account, the version, the file, the time, and which client fetched it (this website's download page, the app's updater, or neither). We keep this to see how many people download and update Manualyst. A count is deleted after 12 months, and sooner when the account is deleted.",
      "Once a day at launch, and when you choose Check for Updates..., the Mac app asks our service whether a newer release is out. The request carries your Manualyst account's sign-in and nothing about your library; signed out of that account, the app asks nothing.",
      "Older versions of the app ask GitHub instead, with nothing about you.",
    ]) assert.ok(text.includes(s), `the privacy page does not say: ${s}`);
    assert.equal(FIXTURE.limits.linkSeconds, 600, "ten minutes");
    // Turnstile is on four pages in this build, and Privacy names the four.
    assert.ok(text.includes("Cloudflare Turnstile checks that the sign-in and Report forms are used by a person; it runs only on the pages that have one: sign-in, Report, the Mac download page and the site owner's own page."));
    assert.deepEqual(pages(build.dist).filter((p) => p.html.includes("challenges.cloudflare.com/turnstile")).map((p) => p.path).sort(), ["/admin", "/download/mac", "/report", "/signin"]);
    // The page with the switch counts its visits as every page of the layout does, and its build passed the
    // content check, which holds the loader's two hosts to the page's policy (test/static/analytics.test.mjs).
    assert.equal(html.split(`<script type="module" src="${fingerprinted(build.dist, "site-analytics", ".js")}"></script>`).length - 1, 1);
    assert.ok(!text.includes("The Mac download page asks GitHub's public API"));
    assert.ok(!text.includes("the download itself comes from GitHub"));
  });

  test("the policy in vercel.json allows exactly the inline scripts of the two builds, by hash", () => {
    // A build without the switch carries the same layout and no script of the page's own.
    const without = downloadPage(off().dist);
    const wanted = new Set([...inlineScriptHashes(without), ...inlineScriptHashes(html)]);
    assert.ok(wanted.size >= 3, "the pages have inline scripts (the layout's)");
    const csp = directives(header("/download/mac", "Content-Security-Policy"));
    const hashes = csp["script-src"].filter((s) => s.startsWith("'sha256-"));
    const list = (xs) => [...xs].sort().join(" ");
    // A missing hash stops a script of the page (the theme, the menu, the old page's download); an unused one
    // allows a script the site no longer has. After a change to an inline script, put this list in vercel.json.
    assert.equal(list(hashes), list(wanted), `script-src must carry exactly: ${list(wanted)}`);
    // The three of the layout, and the sign-in section's own: the mark of the tab's session, set before the first
    // paint so the parts the page will show keep their place (src/components/DownloadSignin.astro). The old GitHub
    // page's own script went with that page.
    assert.equal(hashes.length, 4);
    const own = inlineScriptHashes(html).filter((h) => !inlineScriptHashes(without).includes(h));
    assert.equal(own.length, 1);
    assert.match(html, /<section[^>]*id="dl-signin"[^>]*>\s*<script>[^<]*data-dl-session[^<]*<\/script>/);
    assert.deepEqual(inlineScriptHashes(without).sort(), inlineScriptHashes(html).filter((h) => !own.includes(h)).sort());
  });
});

describe("the switch's other values", () => {
  test("anything but signin is the same as unset, and the old release repository setting brings nothing back", () => {
    // A typo in production would quietly take the download off the live site: that build stops.
    assert.throws(() => buildSignin({ PUBLIC_DOWNLOADS: "yes" }).remove(), /PUBLIC_DOWNLOADS="yes" is not "signin": a production build stops here/);
    assert.throws(() => buildSignin({ PUBLIC_DOWNLOADS: "Signin" }).remove(), /a production build stops here/);
    // Anywhere else (a preview, a developer's machine) it warns and builds the page without the switch. The
    // variable that once named the GitHub releases is still set in this build, as it may be in Vercel for a
    // while: no page reads it, so no GitHub page comes back.
    const typo = buildSignin({ PUBLIC_DOWNLOADS: "yes", VERCEL_ENV: "preview", PUBLIC_RELEASE_REPO: "kensteele/manualyst-releases" });
    try {
      const html = downloadPage(typo.dist);
      assert.ok(html.includes('data-downloads="off"'), "an unknown value, or the old setting, changed the page");
      assert.ok(!html.includes('data-downloads="signin"') && !html.includes("data-release"));
      for (const p of pages(typo.dist)) assert.ok(!/manualyst-releases|api\.github\.com/.test(p.html), p.path);
    } finally {
      typo.remove();
    }
  });

  test("with the source repository linked too, the footer offers no Releases on GitHub once downloads need an account", () => {
    const REPO = "example/manualyst-source";
    const footerLinks = (dist) => parse(readFileSync(join(dist, "index.html"), "utf8")).querySelectorAll("footer.site-footer a[href^='https://github.com/']").map((a) => a.getAttribute("href"));
    const both = buildSignin({ PUBLIC_GITHUB_REPO: REPO });
    try {
      assert.deepEqual(footerLinks(both.dist), [`https://github.com/${REPO}`, `https://github.com/${REPO}/issues`]);
      // No page of that build links the source repository's releases.
      for (const p of pages(both.dist)) assert.ok(!p.html.includes(`github.com/${REPO}/releases`), p.path);
      assert.doesNotMatch(downloadPage(both.dist), /github\.com\/[^"' <]*\/releases|api\.github\.com/);
      assert.ok(downloadPage(both.dist).includes('data-downloads="signin"'));
    } finally {
      both.remove();
    }
    // Without the switch the link is there as before.
    const linked = buildSignin({ PUBLIC_DOWNLOADS: "", PUBLIC_GITHUB_REPO: REPO });
    try {
      assert.deepEqual(footerLinks(linked.dist), [`https://github.com/${REPO}`, `https://github.com/${REPO}/releases`, `https://github.com/${REPO}/issues`]);
    } finally {
      linked.remove();
    }
  });
});

describe("vercel.json for the download page", () => {
  const PATHS = ["/download/mac", "/download/mac/index.html"];

  test("its policy: own scripts and Turnstile's, inline scripts by hash only, the service, and no GitHub host", () => {
    for (const path of PATHS) {
      const csp = directives(header(path, "Content-Security-Policy"));
      const scripts = csp["script-src"];
      // The last one is Cloudflare Web Analytics' beacon (#203), which public/analytics.js adds on the live site.
      assert.deepEqual(scripts.filter((s) => !s.startsWith("'sha256-")), ["'self'", "https://challenges.cloudflare.com", "https://static.cloudflareinsights.com"], path);
      assert.ok(!scripts.includes("'unsafe-inline'") && !scripts.includes("'unsafe-eval'"));
      delete csp["script-src"];
      assert.deepEqual(csp, {
        "default-src": ["'none'"],
        "frame-src": ["https://challenges.cloudflare.com"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "font-src": ["'self'"],
        "connect-src": ["https://api.manualyst.com", "https://cloudflareinsights.com"],
        "form-action": ["'none'"],
        "base-uri": ["'none'"],
        "object-src": ["'none'"],
        "frame-ancestors": ["'none'"],
      }, path);
      // The origin alone, as /signin: Turnstile's frame may need to know the site that embeds it.
      assert.equal(header(path, "Referrer-Policy"), "strict-origin", path);
      assert.equal(header(path, "Cross-Origin-Opener-Policy"), "same-origin", path);
      assert.equal(header(path, "X-Content-Type-Options"), "nosniff", path);
      // Unlike /signin, the page is for search engines too.
      assert.equal(header(path, "X-Robots-Tag"), undefined, path);
    }
  });

  test("no header of the page is set twice with different values, and its neighbours keep theirs", () => {
    for (const path of [...PATHS, "/download/windows", "/download", "/download/mac/x", "/download/macos"]) {
      const seen = new Map();
      for (const entry of VERCEL.headers) {
        if (!sourceToRegExp(entry.source).test(path)) continue;
        for (const { key, value } of entry.headers) {
          const k = key.toLowerCase();
          if (seen.has(k)) assert.equal(value, seen.get(k), `${path}: ${key} is set twice with different values`);
          seen.set(k, value);
        }
      }
    }
    for (const path of ["/download/windows", "/download", "/download/mac/x", "/download/macos", "/share/download.js"]) {
      assert.equal(header(path, "Content-Security-Policy"), undefined, path);
      assert.equal(header(path, "Referrer-Policy"), "strict-origin-when-cross-origin", path);
    }
  });
});

describe("the sign-in parts on another page", () => {
  test("signin.js takes the page's own detail line and hands back a way to end the session's display", () => {
    const src = readFileSync(join(ROOT, "public", "share", "signin.js"), "utf8");
    assert.match(src, /detail = \(account\) => accountText\(account\)\.detail/, "the default is still the sharing wording");
    assert.match(src, /return \{ signedOut: showSignedOut \};/);
    assert.equal(SESSION_KEY, "manualyst-session");
  });
});
