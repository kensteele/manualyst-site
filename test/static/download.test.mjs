// download.test.mjs: the static side of the download page. dist/ is built with PUBLIC_DOWNLOADS=open, as the
// live site is (test/lib/build.mjs): the page is two plain links to the service's stable addresses, with no
// account, no form, no Turnstile and no need of a script; it has the places its script fills, names no GitHub
// address and no file, stays indexed, and passes the site's link, metadata and sitemap checks. A build without
// the switch (a throwaway copy) offers no download and has nothing of the open page, nor of the page that read
// a GitHub release up to 0.1.10; any other value of the switch, "signin" as it was up to 0.1.15 included, stops
// a production build and is the same as none elsewhere. vercel.json: the page's policy allows exactly the inline
// scripts the page carries, by hash, and no host of Turnstile's. The module public/share/download.js is still
// the sign-in page's (#192), tested here in Node against the shared fixture
// (test/fixtures/download-contract-v1.json): it finds nothing to do on the open page until it is rewritten for
// it. The browser side is test/browser/download.test.mjs.
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT, buildWith, runNode } from "../lib/build.mjs";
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
const off = () => (offBuild ??= buildWith({ PUBLIC_DOWNLOADS: "" }));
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
  test("offers no download and says so, with nothing of the open page and nothing of the old GitHub page", () => {
    const dist = off().dist;
    const html = downloadPage(dist);
    const root = parse(html);
    assert.equal(root.querySelector('section[data-downloads="off"] h1').text, "This build offers no download");
    for (const gone of ['data-downloads="open"', "data-dl-", "data-signin", "/share/download.js", "/share/download.css", "site-download", "api.manualyst.com", "challenges.cloudflare.com"]) assert.ok(!html.includes(gone), gone);
    // The live page asks nobody to sign in, so this one does not say that it does.
    assert.doesNotMatch(root.querySelector('section[data-downloads="off"]').text, /sign|account/i);
    // The page that read a public GitHub release (up to 0.1.10) is gone from the code, whatever the shell sets.
    for (const gone of ["data-release", "github", ".dmg\"", "nostart"]) assert.ok(!html.toLowerCase().includes(gone), gone);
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
    // Turnstile's host is such a host now: the page has no form, so a script of it here would be a mistake.
    for (const src of ["https://static.example.net/beacon.min.js", "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"]) {
      const outside = policyCheck(page.replace("</body>", `<script defer src="${src}"></script></body>`));
      assert.notEqual(outside.status, 0, src);
      assert.ok(outside.out.includes(new URL(src).origin), outside.out);
    }
    // The site's own files and a data block pass.
    const fine = policyCheck(page.replace("</body>", '<script type="module" src="/share/x.js"></script><script type="application/ld+json">{"a":1}</script></body>'));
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

describe("the build with PUBLIC_DOWNLOADS=open (dist/, as the live site is built)", () => {
  // dist/ itself: test/lib/build.mjs builds it with the switch, so every other suite reads this page too.
  const html = downloadPage(DIST);
  const page = parse(html);
  const section = page.querySelector('section[data-downloads="open"]');
  const clean = (s) => s.replace(/\s+/g, " ").trim();

  test("the page is two plain links and needs no script", () => {
    const s = page.querySelector('section[data-downloads="open"]');
    const links = s.querySelectorAll("a[data-dl-link]").map((a) => [a.getAttribute("href"), a.text.trim(), a.getAttribute("rel")]);
    assert.deepEqual(links, [
      ["https://api.manualyst.com/v1/public/download/arm64", "Download for Mac (Apple silicon)", "nofollow"],
      ["https://api.manualyst.com/v1/public/download/x64", "Download for Mac (Intel)", "nofollow"],
    ]);
    assert.ok(!/turnstile|data-signin|<form/i.test(s.toString()));
    assert.ok(!html.includes("challenges.cloudflare.com"));
    assert.match(s.text, /No account needed\./);
    // Plain means seen without a script: each link is named by its chip, and nothing around it is hidden or closed.
    assert.deepEqual(s.querySelectorAll("a[data-dl-link]").map((a) => a.getAttribute("data-dl-link")), ["arm64", "x64"]);
    for (const a of s.querySelectorAll("a[data-dl-link]")) {
      for (const sel of ["[hidden]", "details", "noscript"]) assert.equal(a.closest(sel), null, `${a.text.trim()} is inside ${sel}`);
    }
  });

  test("the places the script fills are there, and say nothing until it does", () => {
    assert.ok(section, "no open section");
    const status = section.querySelector("[data-dl-status]");
    assert.equal(status.getAttribute("role"), "status");
    assert.equal(status.innerHTML, "");
    const phone = section.querySelector("[data-dl-phone]");
    assert.equal(phone.getAttribute("hidden"), "");
    assert.equal(phone.querySelector("button[data-dl-send]").getAttribute("type"), "button");
    const anyway = section.querySelector("details[data-dl-anyway]");
    assert.equal(anyway.getAttribute("hidden"), "");
    assert.equal(anyway.getAttribute("open"), undefined);
    assert.equal(clean(anyway.querySelector("summary").text), "Download it here anyway");
    // The checksums are the script's to fill, so without it the part says where they come from.
    const sums = section.querySelector("details[data-dl-sums]");
    assert.equal(sums.getAttribute("open"), undefined);
    assert.equal(sums.getAttribute("hidden"), undefined);
    assert.equal(clean(sums.querySelector("summary").text), "Checksums");
    assert.equal(clean(sums.querySelector("p").text), "The checksums of both files appear here once the page has read the newest release.");
    // The page's script and styles are fingerprinted copies in /_astro/ (scripts/fingerprint-assets.mjs).
    assert.equal(section.querySelectorAll(`script[type="module"][src="${fingerprinted(DIST, "site-download", ".js")}"]`).length, 1);
    assert.equal(page.querySelectorAll(`head link[rel="stylesheet"][href="${fingerprinted(DIST, "site-download", ".css")}"]`).length, 1);
  });

  test("under the links: what it takes, then what a copy already installed does; and which Mac this is", () => {
    const config = readFileSync(join(ROOT, "src", "config.ts"), "utf8");
    const REQUIREMENTS = /export const REQUIREMENTS =\s*"([^"]+)";/.exec(config)[1];
    const needs = section.querySelector("[data-dl-needs]");
    assert.equal(clean(needs.text), `${REQUIREMENTS} No account needed.`);
    // What an installed copy does is true of the released versions only: none of them updates without an
    // account yet. 0.1.16's wording comes with 0.1.16.
    const older = needs.nextElementSibling;
    assert.equal(older.getAttribute("data-dl-older"), "");
    assert.equal(clean(older.text), "Already have Manualyst? A copy at 0.1.11 or later updates through a Manualyst account, or download the newest one here once and replace the app in Applications. A copy at 0.1.10 or earlier cannot find a newer version: download it here once. Your library and chats are kept.");
    const which = section.querySelector("details.which");
    assert.equal(clean(which.querySelector("summary").text), "Which Mac do I have?");
    assert.match(clean(which.text), /Apple M1 or later\), you have Apple silicon\. .* take the Intel build\.$/);
    assert.match(clean(section.querySelector("[data-dl-facts]").text), /^Manualyst \d+\.\d+\.\d+ for Mac, released .*: free, for macOS 13 or later on Apple silicon and Intel/);
  });

  test("names no GitHub address, and no file or signed link of the service: only the two stable addresses", () => {
    assert.ok(!/github/i.test(html), html.match(/.{60}github.{60}/is)?.[0]);
    assert.ok(!html.includes("data-release"));
    for (const re of [/Manualyst-\d/, /\/v1\/dl\//, /\.zip\b/, /href="[^"]*\.dmg/]) assert.doesNotMatch(html, re);
    assert.doesNotMatch(section.outerHTML, /\.dmg/);
    assert.equal(section.querySelectorAll("a[href]").length, 2);
    assert.equal(html.split("api.manualyst.com").length - 1, 2);
  });

  test("every script and style it loads is the site's own", () => {
    assert.deepEqual(page.querySelectorAll("script[src]").map((s) => s.getAttribute("src")).filter((s) => !s.startsWith("/")), []);
    assert.deepEqual(page.querySelectorAll('link[rel="stylesheet"]').map((l) => l.getAttribute("href")).filter((h) => !h.startsWith("/")), []);
    const r = policyCheck(html);
    assert.equal(r.status, 0, r.out);
  });

  test("stays indexed, and the build passes the link, metadata and sitemap checks", () => {
    assert.equal(page.querySelector('meta[name="robots"]'), null);
    assert.equal(page.querySelector('link[rel="canonical"]').getAttribute("href"), "https://manualyst.com/download/mac");
    assert.ok(readFileSync(join(DIST, "sitemap.xml"), "utf8").includes("<loc>https://manualyst.com/download/mac</loc>"));
    const problems = [...checkLinks(DIST).problems, ...checkMeta(DIST), ...checkSitemap(DIST)];
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
  });

  test("Privacy counts two uses of the service, /signin does not speak of downloads, and Turnstile is on the three pages Privacy names", () => {
    const text = clean(parse(readFileSync(join(DIST, "privacy", "index.html"), "utf8")).querySelector("main").text);
    // Whole sentences: a reworded claim has to be checked again.
    for (const s of [
      "Short version: this website keeps nothing about you unless you sign in to share a page, and the app keeps your library on your own computer.",
      "Two things use a service of ours: the app's check for updates, and sharing a page the assistant wrote through a private link. Both need an account, so that a link can be traced to someone when it is abused.",
      "Cloudflare Turnstile checks that the sign-in and Report forms are used by a person; it runs only on the pages that have one: sign-in, Report and the site owner's own page.",
      "Once a day at launch, and when you choose Check for Updates..., the Mac app asks our service whether a newer release is out. The request carries your Manualyst account's sign-in and nothing about your library; signed out of that account, the app asks nothing.",
      "Older versions of the app ask GitHub instead, with nothing about you.",
    ]) assert.ok(text.includes(s), `the privacy page does not say: ${s}`);
    assert.ok(!text.includes("Downloading the app needs an account"));
    assert.doesNotMatch(text, /asks GitHub's public API|the Mac app asks GitHub|the download itself comes from GitHub/);
    assert.deepEqual(pages(DIST).filter((p) => p.html.includes("challenges.cloudflare.com/turnstile")).map((p) => p.path).sort(), ["/admin", "/report", "/signin"]);
    const signin = parse(readFileSync(join(DIST, "signin", "index.html"), "utf8"));
    assert.equal(signin.querySelector("[data-signin-downloads]"), null);
    assert.doesNotMatch(signin.querySelector("main").text, /download/i);
    // The download page counts its visits as every page of the layout does, and its build passed the content
    // check, which holds the loader's two hosts to the page's policy (test/static/analytics.test.mjs).
    assert.equal(html.split(`<script type="module" src="${fingerprinted(DIST, "site-analytics", ".js")}"></script>`).length - 1, 1);
  });

  test("the policy in vercel.json allows exactly the inline scripts the page carries, by hash", () => {
    const wanted = new Set(inlineScriptHashes(html));
    const csp = directives(header("/download/mac", "Content-Security-Policy"));
    const hashes = csp["script-src"].filter((s) => s.startsWith("'sha256-"));
    const list = (xs) => [...xs].sort().join(" ");
    // A missing hash stops a script of the page (the theme, the menu, the reveal on scroll); an unused one
    // allows a script the site no longer has. After a change to an inline script, put this list in vercel.json.
    assert.equal(list(hashes), list(wanted), `script-src must carry exactly: ${list(wanted)}`);
    // The layout's three and none of the page's own, so a build without the switch carries the same three.
    assert.equal(hashes.length, 3);
    assert.equal(list(inlineScriptHashes(downloadPage(off().dist))), list(wanted));
  });
});

describe("the switch's other values", () => {
  test("a production build stops on any of them, the old signin included, and says what to set", () => {
    // A typo, or the setting as it was up to now, would quietly take the download off the live site.
    for (const value of ["signin", "yes", "Open"]) {
      assert.throws(
        () => buildWith({ PUBLIC_DOWNLOADS: value }).remove(),
        (e) => e.message.includes(`PUBLIC_DOWNLOADS="${value}" is not "open": a production build stops here. Set it to open or remove it.`),
        value,
      );
    }
  });

  test("anywhere else they are the same as unset, and the old release repository setting brings nothing back", () => {
    // A preview, or a developer's machine: it warns and builds the page without the switch. The variable that
    // once named the GitHub releases is still set in this build, as it may be in Vercel for a while: no page
    // reads it, so no GitHub page comes back.
    const old = buildWith({ PUBLIC_DOWNLOADS: "signin", VERCEL_ENV: "preview", PUBLIC_RELEASE_REPO: "kensteele/manualyst-releases" });
    try {
      const html = downloadPage(old.dist);
      assert.ok(html.includes('data-downloads="off"'), "an unknown value, or the old setting, changed the page");
      assert.ok(!html.includes('data-downloads="open"') && !html.includes("data-release"));
      for (const p of pages(old.dist)) assert.ok(!/manualyst-releases|api\.github\.com/.test(p.html), p.path);
    } finally {
      old.remove();
    }
  });

  test("with the source repository linked too, the footer offers no Releases on GitHub while the service has the downloads", () => {
    const REPO = "example/manualyst-source";
    const footerLinks = (dist) => parse(readFileSync(join(dist, "index.html"), "utf8")).querySelectorAll("footer.site-footer a[href^='https://github.com/']").map((a) => a.getAttribute("href"));
    const both = buildWith({ PUBLIC_GITHUB_REPO: REPO });
    try {
      assert.deepEqual(footerLinks(both.dist), [`https://github.com/${REPO}`, `https://github.com/${REPO}/issues`]);
      // No page of that build links the source repository's releases.
      for (const p of pages(both.dist)) assert.ok(!p.html.includes(`github.com/${REPO}/releases`), p.path);
      assert.doesNotMatch(downloadPage(both.dist), /github\.com\/[^"' <]*\/releases|api\.github\.com/);
      assert.ok(downloadPage(both.dist).includes('data-downloads="open"'));
    } finally {
      both.remove();
    }
    // Without the switch the link is there as before.
    const linked = buildWith({ PUBLIC_DOWNLOADS: "", PUBLIC_GITHUB_REPO: REPO });
    try {
      assert.deepEqual(footerLinks(linked.dist), [`https://github.com/${REPO}`, `https://github.com/${REPO}/releases`, `https://github.com/${REPO}/issues`]);
    } finally {
      linked.remove();
    }
  });
});

describe("vercel.json for the download page", () => {
  const PATHS = ["/download/mac", "/download/mac/index.html"];

  test("its policy: own scripts, inline scripts by hash only, the service, no frame, and neither Turnstile nor GitHub", () => {
    for (const path of PATHS) {
      const policy = header(path, "Content-Security-Policy");
      assert.ok(!policy.includes("challenges.cloudflare.com"), path);
      const csp = directives(policy);
      const scripts = csp["script-src"];
      // The last one is Cloudflare Web Analytics' beacon (#203), which public/analytics.js adds on the live site.
      assert.deepEqual(scripts.filter((s) => !s.startsWith("'sha256-")), ["'self'", "https://static.cloudflareinsights.com"], path);
      assert.ok(!scripts.includes("'unsafe-inline'") && !scripts.includes("'unsafe-eval'"));
      delete csp["script-src"];
      // No frame-src: the page frames nothing, and default-src 'none' says so.
      assert.deepEqual(csp, {
        "default-src": ["'none'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "font-src": ["'self'"],
        "connect-src": ["https://api.manualyst.com", "https://cloudflareinsights.com"],
        "form-action": ["'none'"],
        "base-uri": ["'none'"],
        "object-src": ["'none'"],
        "frame-ancestors": ["'none'"],
      }, path);
      // Another host is told the origin alone.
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
