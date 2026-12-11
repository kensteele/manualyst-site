// download.test.mjs: the static side of sign in to download (#192) against the shared fixture
// (test/fixtures/download-contract-v1.json). The page's module (public/share/download.js) in Node with a
// stand-in fetch: the patterns are the contract's, the pick, the link it will go to, the wording, and the
// read of the newest release with the session's rules. The switch: the build without PUBLIC_DOWNLOADS still
// has the GitHub page and nothing of the new one; builds with PUBLIC_DOWNLOADS=signin (in throwaway copies,
// test/lib/build.mjs) have the sign-in page, name no GitHub address, hold no link to a file, stay indexed,
// and pass the site's link, metadata and sitemap checks; an unknown value is the same as none. vercel.json:
// the page's policy allows exactly the inline scripts the two builds carry, by hash. And Privacy says what
// downloading keeps. The browser side is test/browser/download.test.mjs.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT, buildSignin } from "../lib/build.mjs";
import { checkLinks, checkMeta, checkSitemap } from "../lib/site.mjs";
import { headersFor, sourceToRegExp } from "../lib/vercel-serve.mjs";
import { directives, DOWNLOAD_FIXTURE as FIXTURE, DOWNLOAD_FIXTURE_PATH, DOWNLOAD_FIXTURE_SHA256, downloadPage, inlineScriptHashes, LATEST, refusal } from "../lib/download.mjs";
import { ApiError } from "../../public/share/api.js";
import { SESSION_KEY, sessionStore } from "../../public/share/session.js";
import { checkedRelease, dmgFor, downloadDetail, failure, FILE_RE, latestRelease, linkFor, mayDownload, mb, releaseLine, SIGNED_URL_RE, TEXT } from "../../public/share/download.js";
import { pickDmg } from "../../src/lib/pick-dmg.js";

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

  test("picks the .dmg of each chip, the same file the site's shared matching picks", () => {
    const release = checkedRelease(LATEST);
    for (const arch of ["arm64", "x64"]) {
      assert.equal(dmgFor(release, arch).name, `Manualyst-${LATEST.version}-${arch}.dmg`);
      assert.equal(dmgFor(release, arch).name, pickDmg(LATEST.files, arch).name, arch);
    }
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

describe("the build without the switch", () => {
  test("still has the GitHub page, and nothing of the sign-in one", () => {
    const html = downloadPage(DIST);
    const root = parse(html);
    assert.ok(root.querySelector('#dl[data-release="kensteele/manualyst-releases"]'));
    assert.match(html, /api\.github\.com\/repos\//);
    for (const gone of ["data-downloads", "data-signin", "/share/download.js", "/share/download.css", "challenges.cloudflare.com", "dl-signin"]) assert.ok(!html.includes(gone), gone);
    const privacy = readFileSync(join(DIST, "privacy", "index.html"), "utf8");
    assert.match(privacy, /The Mac download page asks GitHub's public API/);
    assert.match(privacy, /the Mac app asks GitHub whether a newer release is out/);
    assert.ok(!privacy.includes("Downloads.</strong>"));
  });
});

describe("the build with PUBLIC_DOWNLOADS=signin", () => {
  let build;
  let html;
  let root;
  before(() => {
    build = buildSignin();
    html = downloadPage(build.dist);
    root = parse(html);
  });
  after(() => build?.remove());

  test("is the sign-in page: its section, the sign-in parts, its script and Turnstile's", () => {
    const section = root.querySelector('section[data-downloads="signin"]');
    assert.ok(section, "no sign-in section");
    assert.equal(section.getAttribute("data-dl-state"), "loading");
    assert.equal(section.querySelector("[data-dl-status]").text, "Checking your sign-in.");
    assert.equal(TEXT.checking, "Checking your sign-in.");
    assert.ok(section.querySelector("[data-signin]"));
    // The page mounts the parts itself, with its own wording: they must not mount themselves as on /signin.
    assert.equal(section.querySelector("[data-signin]").getAttribute("data-auto"), undefined);
    assert.equal(section.querySelectorAll('script[type="module"][src="/share/download.js"]').length, 1);
    assert.equal(root.querySelectorAll('head script[src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"]').length, 1);
    assert.equal(root.querySelectorAll('head link[rel="stylesheet"][href="/share/download.css"]').length, 1);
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
      "Two things use a service of ours: downloading the app, and sharing a page the assistant wrote through a private link.",
      "Downloading the app needs an account with a confirmed email address; it does not wait for approval. A download link is made for your account, is good for ten minutes, and holds a random value of the account, never your email address. Each link that is used is counted once: the account, the version, the file and the time. The counts are deleted with the account.",
      "Once a day at launch, and when you choose Check for Updates..., the Mac app asks our service whether a newer release is out. The request carries your Manualyst account's sign-in and nothing about your library; signed out of that account, the app asks nothing.",
      "Older versions of the app ask GitHub instead, with nothing about you.",
    ]) assert.ok(text.includes(s), `the privacy page does not say: ${s}`);
    assert.equal(FIXTURE.limits.linkSeconds, 600, "ten minutes");
    assert.ok(!text.includes("The Mac download page asks GitHub's public API"));
    assert.ok(!text.includes("the download itself comes from GitHub"));
  });

  test("the policy in vercel.json allows exactly the inline scripts of the two builds, by hash", () => {
    const wanted = new Set([...inlineScriptHashes(downloadPage(DIST)), ...inlineScriptHashes(html)]);
    assert.ok(wanted.size >= 3, "the pages have inline scripts (the layout's)");
    const csp = directives(header("/download/mac", "Content-Security-Policy"));
    const hashes = csp["script-src"].filter((s) => s.startsWith("'sha256-"));
    const list = (xs) => [...xs].sort().join(" ");
    // A missing hash stops a script of the page (the theme, the menu, the old page's download); an unused one
    // allows a script the site no longer has. After a change to an inline script, put this list in vercel.json.
    assert.equal(list(hashes), list(wanted), `script-src must carry exactly: ${list(wanted)}`);
    assert.ok(inlineScriptHashes(html).length < inlineScriptHashes(downloadPage(DIST)).length, "the GitHub page's own script is not in the sign-in build");
  });
});

describe("the switch's other values", () => {
  test("signin with no release repository is still the sign-in page, and anything else is the same as unset", () => {
    const alone = buildSignin({ PUBLIC_RELEASE_REPO: "" });
    try {
      const html = downloadPage(alone.dist);
      assert.ok(html.includes('data-downloads="signin"'));
      assert.ok(!html.includes("Coming soon"));
      assert.ok(!/github/i.test(html));
    } finally {
      alone.remove();
    }
    const typo = buildSignin({ PUBLIC_DOWNLOADS: "yes" });
    try {
      assert.equal(downloadPage(typo.dist), downloadPage(DIST), "an unknown value changed the page");
    } finally {
      typo.remove();
    }
  });
});

describe("vercel.json for the download page", () => {
  const PATHS = ["/download/mac", "/download/mac/index.html"];

  test("its policy: own scripts and Turnstile's, inline scripts by hash only, the service (and GitHub's API until the old page goes)", () => {
    for (const path of PATHS) {
      const csp = directives(header(path, "Content-Security-Policy"));
      const scripts = csp["script-src"];
      assert.deepEqual(scripts.filter((s) => !s.startsWith("'sha256-")), ["'self'", "https://challenges.cloudflare.com"], path);
      assert.ok(!scripts.includes("'unsafe-inline'") && !scripts.includes("'unsafe-eval'"));
      delete csp["script-src"];
      assert.deepEqual(csp, {
        "default-src": ["'none'"],
        "frame-src": ["https://challenges.cloudflare.com"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "font-src": ["'self'"],
        "connect-src": ["https://api.manualyst.com", "https://api.github.com"],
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
