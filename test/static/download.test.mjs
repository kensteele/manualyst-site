// download.test.mjs: the static side of the download page. dist/ is built with PUBLIC_DOWNLOADS=open, as the
// live site is (test/lib/build.mjs): the page is two plain links to the service's stable addresses, with no
// account, no form, no Turnstile and no need of a script; it has the places its script fills, names no GitHub
// address and no file, stays indexed, and passes the site's link, metadata and sitemap checks. A build without
// the switch (a throwaway copy) offers no download and has nothing of the open page, nor of the page that read
// a GitHub release up to 0.1.10; any other value of the switch, "signin" as it was up to 0.1.15 included, stops
// a production build and is the same as none elsewhere. vercel.json: the page's policy allows exactly the inline
// scripts the page carries, by hash, and no host of Turnstile's. The module public/share/download.js is tested
// here in Node against the contract of the routes without an account (test/fixtures/download-contract-v2.json):
// what it takes for the newest release and what it takes for no answer, the one address it asks, and which
// visitor is on a Mac and on which chip. What it does to the page is test/browser/download.test.mjs.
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
import { ARM_ONLY, directives, DOWNLOAD_FIXTURE, DOWNLOAD_FIXTURE_PATH, DOWNLOAD_FIXTURE_SHA256, downloadPage, inlineScriptHashes, LATEST, LATEST_PATH, PUBLIC_FIXTURE, PUBLIC_FIXTURE_PATH, PUBLIC_FIXTURE_SHA256, publicRefusal, UA } from "../lib/download.mjs";
import { SESSION_KEY } from "../../public/share/session.js";
import { checkedRelease, chip, dmgFor, FILE_RE, longDate, mb, newestRelease, onMac, TEXT } from "../../public/share/download.js";

const DIST = join(ROOT, "dist");
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const header = (path, key) => headersFor(VERCEL, path).find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;
const clone = (o) => JSON.parse(JSON.stringify(o));
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });
const htmlPage = (status) => new Response("<!DOCTYPE html><title>Just a moment...</title>", { status, headers: { "content-type": "text/html; charset=utf-8" } });

// A build without the switch, made once for the tests that look at what such a build holds.
let offBuild;
const off = () => (offBuild ??= buildWith({ PUBLIC_DOWNLOADS: "" }));
after(() => offBuild?.remove());

describe("the shared fixtures", () => {
  test("are byte for byte the coordinator's files", () => {
    const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
    assert.equal(sha256(DOWNLOAD_FIXTURE_PATH), DOWNLOAD_FIXTURE_SHA256);
    assert.equal(DOWNLOAD_FIXTURE.contract, "download-contract-v1");
    assert.equal(sha256(PUBLIC_FIXTURE_PATH), PUBLIC_FIXTURE_SHA256);
    assert.equal(PUBLIC_FIXTURE.contract, "download-contract-v2");
    assert.equal(PUBLIC_FIXTURE.examples.find((e) => e.name === "public.latest").path, `/v1${LATEST_PATH}`);
  });
});

describe("download.js", () => {
  // The code without its comments, which name what the code must not.
  const src = readFileSync(join(ROOT, "public", "share", "download.js"), "utf8").replace(/\/\*\*?[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");

  test("imports api.js and nothing else: no session, no sign-in form, no Turnstile", () => {
    assert.deepEqual([...src.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]), ["./api.js"]);
    assert.equal(src.match(/\bimport\b/g).length, 1);
    // The links are the markup's: the script makes no address for them and goes to none.
    assert.doesNotMatch(src, /\.href\b|setAttribute|\.assign\(|\/v1\/|window\.open|sessionStorage|localStorage/);
  });

  test("its words are these, and the markup's are the same", () => {
    assert.deepEqual(TEXT, {
      phone: "Manualyst is a Mac app. Open manualyst.com/download/mac on your Mac.",
      send: "Send this page to my Mac",
      copy: "Copy the link",
      copied: "Copied.",
      anyway: "Download it here anyway",
    });
    const page = parse(downloadPage(DIST));
    assert.equal(page.querySelector("[data-dl-send]").text.trim(), TEXT.send);
    assert.equal(page.querySelector("[data-dl-anyway] summary").text.trim(), TEXT.anyway);
  });

  test("picks the .dmg of each chip by the contract's file names", () => {
    assert.equal(FILE_RE.source, new RegExp(DOWNLOAD_FIXTURE.patterns.file).source);
    const release = checkedRelease(LATEST);
    for (const arch of ["arm64", "x64"]) assert.equal(dmgFor(release, arch).name, `Manualyst-${LATEST.version}-${arch}.dmg`);
    // A .zip is the app's update, never offered here; a release without the .dmg offers nothing for that chip.
    const zips = checkedRelease({ ...LATEST, files: LATEST.files.filter((f) => f.name.endsWith(".zip")) });
    assert.equal(dmgFor(zips, "arm64"), undefined);
  });

  test("keeps only an answer of the contract's shape, and ignores what it does not know", () => {
    assert.deepEqual(checkedRelease(LATEST), { version: LATEST.version, date: LATEST.date, files: LATEST.files });
    for (const bad of [null, {}, "x", { version: "1.2", files: [] }, { version: "0.1.16" }, { version: "0.1.16", files: "x" }]) assert.equal(checkedRelease(bad), null);
    const odd = clone(LATEST);
    odd.files[0].name = "Manualyst-0.1.11-arm64.dmg"; // another version's file
    odd.files[1].sha256 = "nope";
    odd.files[2].size = 0;
    odd.files.push({ name: "Manualyst-0.1.16-universal.dmg", size: 1, sha256: "a".repeat(64) }, null);
    odd.minMacos = "14.0";
    odd.later = { a: 1 };
    assert.deepEqual(checkedRelease(odd), { version: LATEST.version, date: LATEST.date, files: [LATEST.files[3]] });
  });

  test("writes the date as the page does, and the size", () => {
    assert.equal(longDate(LATEST.date), "27 December 2026");
    // The service's day, whatever the visitor's clock says.
    assert.equal(longDate("2026-12-27T23:59:59Z"), "27 December 2026");
    assert.equal(mb(dmgFor(checkedRelease(LATEST), "arm64").size), "117 MB");
  });

  describe("reading the newest release", () => {
    /** The answer to one read, and what was asked for it. */
    async function read(answer) {
      const calls = [];
      const release = await newestRelease({
        fetchImpl: async (url, init) => {
          calls.push({ url, init });
          return answer();
        },
      });
      return { release, calls };
    }

    test("asks one address, with no token, no cookie and no referrer", async () => {
      const { release, calls } = await read(() => json(200, LATEST));
      assert.deepEqual(release, checkedRelease(LATEST));
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, "https://api.manualyst.com/v1/public/releases/latest");
      assert.equal(calls[0].init.method, "GET");
      assert.deepEqual(calls[0].init.headers, {});
      assert.equal(calls[0].init.credentials, "omit");
      assert.equal(calls[0].init.referrerPolicy, "no-referrer");
    });

    test("anything but a whole release is no answer, never an error, and it does not ask again", async () => {
      const none = publicRefusal("public.latest.none");
      for (const [what, answer] of [
        ["no release", () => json(none.status, none.response)],
        ["a server error", () => json(500, { error: "server_error", message: "Something went wrong." })],
        ["a limit", () => json(429, publicRefusal("public.download.limited").response, { "retry-after": "3600" })],
        ["an HTML page with a 200", () => htmlPage(200)],
        ["an HTML page with a 403", () => htmlPage(403)],
        ["an HTML page with a 404", () => htmlPage(404)],
        ["no connection", () => Promise.reject(new TypeError("Failed to fetch"))],
        ["another shape", () => json(200, { hello: 1 })],
        ["one chip's file only", () => json(200, ARM_ONLY)],
        // The page would name the new version beside the old one's date.
        ["no date", () => json(200, { ...LATEST, date: undefined })],
        ["a date that is none", () => json(200, { ...LATEST, date: "soon" })],
        // Date.parse takes both, and the contract has neither.
        ["a number for a date", () => json(200, { ...LATEST, date: "1" })],
        ["a day without its time", () => json(200, { ...LATEST, date: "2026-12-27" })],
        ["the contract's form and no such day", () => json(200, { ...LATEST, date: "2026-13-45T18:00:00Z" })],
      ]) {
        const { release, calls } = await read(answer);
        assert.equal(release, null, what);
        assert.equal(calls.length, 1, what);
      }
    });
  });

  test("a Mac is a Macintosh without a touch screen: an iPad says Macintosh too", () => {
    for (const [userAgent, maxTouchPoints, want] of [
      [UA.mac, 0, true],
      // A Safari too old to say how many touch points it has.
      [UA.mac, undefined, true],
      [UA.iPad, 5, false],
      [UA.iPhone, 5, false],
      [UA.android, 5, false],
      [UA.windows, 0, false],
      [UA.windows, 10, false],
      ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36", 0, false],
    ]) assert.equal(onMac({ userAgent, maxTouchPoints }), want, `${userAgent} ${maxTouchPoints}`);
  });

  test("the chip is the browser's word, else the graphics', else Apple silicon", async () => {
    const win = ({ architecture, renderer }) => ({
      navigator: architecture === undefined ? {} : { userAgentData: { getHighEntropyValues: async () => ({ architecture }) } },
      document: { createElement: () => ({ getContext: () => (renderer ? { getExtension: () => ({}), getParameter: () => renderer } : null) }) },
    });
    for (const [says, want] of [
      [{ architecture: "arm" }, "arm64"],
      [{ architecture: "x86" }, "x64"],
      [{ architecture: "", renderer: "AMD Radeon Pro 5500M" }, "x64"],
      [{ renderer: "Intel Inc. Iris" }, "x64"],
      [{ renderer: "Apple M2 Pro" }, "arm64"],
      [{ renderer: "Apple GPU" }, "arm64"],
      [{}, "arm64"],
    ]) assert.equal(await chip(win(says)), want, JSON.stringify(says));
    const broken = { navigator: { userAgentData: { getHighEntropyValues: () => Promise.reject(new Error("no")) } }, document: { createElement: () => { throw new Error("no"); } } };
    assert.equal(await chip(broken), "arm64");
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
    assert.equal(clean(sums.querySelector("p").text), "No checksums to show yet. The page reads them from our service, which takes JavaScript and an answer from the service.");
    // The page's script and styles are fingerprinted copies in /_astro/ (scripts/fingerprint-assets.mjs).
    // Render-blocking, in the head: what it adds is there at the first paint, so nothing moves after it.
    assert.equal(page.querySelectorAll(`head script[type="module"][blocking="render"][src="${fingerprinted(DIST, "site-download", ".js")}"]`).length, 1);
    assert.equal(page.querySelectorAll(`head link[rel="stylesheet"][href="${fingerprinted(DIST, "site-download", ".css")}"]`).length, 1);
  });

  test("under the links: what it takes, then what a copy already installed does; and which Mac this is", () => {
    const config = readFileSync(join(ROOT, "src", "config.ts"), "utf8");
    const REQUIREMENTS = /export const REQUIREMENTS =\s*"([^"]+)";/.exec(config)[1];
    const needs = section.querySelector("[data-dl-needs]");
    assert.equal(clean(needs.text), `${REQUIREMENTS} No account needed.`);
    // What an installed copy does, for each kind there is: no account from 0.1.16, the account at 0.1.11 to 0.1.15,
    // and no update found at 0.1.10 or earlier.
    const older = needs.nextElementSibling;
    assert.equal(older.getAttribute("data-dl-older"), "");
    assert.equal(clean(older.text), "Already have Manualyst? From 0.1.16 it updates from the app, with no account. A copy at 0.1.11 to 0.1.15 updates through a Manualyst account, or download the newest one here once and replace the app in Applications. A copy at 0.1.10 or earlier cannot find a newer version: download it here once. Your library and chats are kept.");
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

  test("Privacy names the one use of an account from 0.1.16 and the one before it, /signin does not speak of downloads, and Turnstile is on the three pages Privacy names", () => {
    const text = clean(parse(readFileSync(join(DIST, "privacy", "index.html"), "utf8")).querySelector("main").text);
    // Whole sentences: a reworded claim has to be checked again.
    for (const s of [
      "Short version: this website keeps nothing that says who you are unless you type it in, to sign in or to report a page, and the app keeps your library on your own computer.",
      "One thing needs an account with our service: sharing a page the assistant wrote through a private link. With an account, a link can be traced to someone when it is abused. A copy of the app at 0.1.11 to 0.1.15 also asks for updates as that account. The download page, and the app's updates from 0.1.16, use the same service and need no account.",
      "Cloudflare Turnstile checks that the sign-in and Report forms are used by a person; it runs only on the pages that have one: sign-in, Report and the site owner's own page.",
      "Once a day at launch, and when you choose Check for Updates..., the Mac app asks our service whether a newer release is out. From 0.1.16 the request carries no sign-in and nothing about you, your Mac or your library, and the service stores nothing of it. Versions 0.1.11 to 0.1.15 ask as your Manualyst account, and ask nothing while signed out.",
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
        (e) => e.message.includes(`PUBLIC_DOWNLOADS="${value}" is not "open": a production build stops here. Set it to open.`) && !e.message.includes("remove it"),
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
