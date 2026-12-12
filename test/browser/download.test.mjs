// download.test.mjs: the built /download/mac page in real browsers, served the way vercel.json says
// (test/lib/vercel-serve.mjs), so each page runs under the policy the live site gives it. Two pages:
//
// The old page (a throwaway build without PUBLIC_DOWNLOADS, test/lib/build.mjs; it stays in the code until the
// old GitHub releases are deleted), in Chrome, with GitHub's release API answered by the fixture
// (test/fixtures/release.mjs): it offers the arm64 and x64 .dmg files of the release, starts the one for this
// Mac's chip on a Mac, and falls back to the release page when the API fails. The policy added for #192 must
// not stop any of it. Nothing is downloaded: a .dmg request gets an empty 204.
//
// The page built with PUBLIC_DOWNLOADS=signin (dist/ itself, as the live site is from 0.1.11), in Chromium, Firefox
// and WebKit, against a stand-in for the service inside the browser (test/lib/share.mjs) that answers from
// the shared fixture (test/fixtures/download-contract-v1.json): every state of the page; signed out, neither
// the page nor its requests hold a file; a click asks for the release again and goes to exactly that answer's
// link; the sha256 shown is the answer's; a 401 on the click returns to the sign-in step; a banned account
// gets no button; no token and no link is ever in the markup or the address; axe finds nothing. An engine
// whose Playwright build is not installed is skipped by name (and fails in CI).
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { buildGithub } from "../lib/build.mjs";
import { launch, openContext, watch } from "../lib/browser.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { engines, errorAnswer, eventually, example, missingEngine, standIn, STAND_IN_TOKEN } from "../lib/share.mjs";
import { DOWNLOAD_FIXTURE as FIXTURE, LATEST, refusal } from "../lib/download.mjs";
import { release } from "../fixtures/release.mjs";

// A deadline per test, so a page that never reaches its state fails instead of waiting for ever.
const test = (name, a, b) => nodeTest(name, { timeout: 90_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const LINUX_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

describe("the old GitHub page (a build without the switch), under the policy of vercel.json", () => {
  const dmg = (arch) => release.assets.find((a) => a.name.endsWith(`${arch}.dmg`)).browser_download_url;
  const links = (page) => page.evaluate(() => ({ primary: document.querySelector("[data-primary]").href, other: document.querySelector("[data-other]").href, meta: document.querySelector("[data-meta]").textContent, status: document.querySelector("[data-status]").textContent }));
  let old;
  let server;
  let browser;
  before(async () => {
    old = buildGithub();
    server = await startSite({ dist: old.dist });
    browser = await launch();
  });
  after(async () => {
    await browser?.close();
    await server?.stop();
    old?.remove();
  });

  test("on another computer it starts nothing and offers both builds of the latest release", async () => {
    const { context, external, downloads } = await openContext(browser, server.url, { userAgent: LINUX_UA });
    try {
      const page = await context.newPage();
      const errors = watch(page, server.url);
      const res = await page.goto(server.url + "/download/mac", { waitUntil: "load" });
      // The page is served with its policy: what follows happens under it.
      assert.match(res.headers()["content-security-policy"], /^default-src 'none'; script-src 'self' 'sha256-/);
      await page.waitForFunction(() => document.querySelector("[data-meta]").textContent !== "");
      const l = await links(page);
      assert.deepEqual(new Set([l.primary, l.other]), new Set([dmg("arm64"), dmg("x64")]));
      assert.match(l.meta, /^Version 0\.1\.0, \d+ MB, released /);
      assert.match(l.status, /Manualyst is a Mac app/);
      assert.deepEqual(downloads, []);
      // The layout's scripts ran too: the theme toggle has its state, which only its script sets.
      assert.match(await page.getAttribute("[data-theme-toggle]", "data-current"), /^(light|dark)$/);
      assert.deepEqual([...errors, ...external], []);
    } finally {
      await context.close();
    }
  });

  test("on a Mac it starts the download for this Mac's chip and offers the other one", async () => {
    const { context, downloads } = await openContext(browser, server.url, { userAgent: MAC_UA });
    try {
      const page = await context.newPage();
      const errors = watch(page, server.url);
      const started = page.waitForRequest((r) => r.url().endsWith(".dmg"));
      await page.goto(server.url + "/download/mac", { waitUntil: "domcontentloaded" });
      await started;
      await page.waitForFunction(() => document.querySelector("[data-meta]").textContent !== "");
      const l = await links(page);
      assert.equal(downloads.length, 1);
      assert.equal(downloads[0], l.primary, "it started a different build than it names");
      assert.deepEqual(new Set([l.primary, l.other]), new Set([dmg("arm64"), dmg("x64")]));
      assert.match(l.status, /should start in a moment/);
      assert.deepEqual(errors.filter((e) => /Content Security Policy|Refused/i.test(e)), []);
    } finally {
      await context.close();
    }
  });

  test("when GitHub's API fails, both buttons lead to the release page", async () => {
    const { context } = await openContext(browser, server.url, { userAgent: LINUX_UA, api: (route) => route.fulfill({ status: 503, body: "" }) });
    try {
      const page = await context.newPage();
      await page.goto(server.url + "/download/mac", { waitUntil: "load" });
      await page.waitForFunction(() => /release page/.test(document.querySelector("[data-status]").textContent));
      const l = await links(page);
      const latest = "https://github.com/kensteele/manualyst-releases/releases/latest";
      assert.equal(l.primary, latest);
      assert.equal(l.other, latest);
    } finally {
      await context.close();
    }
  });
});

// The page built with PUBLIC_DOWNLOADS=signin.
const EMAIL = example("auth.verify").body.email;
const CODE = example("auth.verify").body.code;
const SESSION = { accessToken: "access-token-for-the-test", refreshToken: "refresh-token-for-the-test", expiresAt: Math.floor(Date.now() / 1000) + 3600 };
const ACCOUNT = { ...FIXTURE.accounts.mayDownload.account, email: EMAIL };
const BANNED = FIXTURE.accounts.banned.account;
const answer = (status, body) => ({ status, contentType: "application/json", body: JSON.stringify(body) });
const refused = (name) => ({ status: refusal(name).status, contentType: "application/json", body: JSON.stringify(refusal(name).response), headers: refusal(name).responseHeaders ?? {} });
// A second answer of the service, a minute later: other links than the first, so a click that reused the
// first answer's link would be seen.
const LATER = { ...LATEST, files: LATEST.files.map((f) => ({ ...f, url: f.url.replace(/e=\d+/, "e=1797846060").replace(/s=.{6}/, "s=LATER_"), expiresAt: "2026-12-21T09:41:00Z" })) };
const urlOf = (rel, arch) => rel.files.find((f) => f.name === `Manualyst-${rel.version}-${arch}.dmg`).url;
const fileOf = (arch) => LATEST.files.find((f) => f.name === `Manualyst-${LATEST.version}-${arch}.dmg`);
const otherOf = (arch) => (arch === "arm64" ? "x64" : "arm64");
// An answer of /releases/latest that takes its time, so a test can change the account while it is on its
// way. `late.sent` counts the ones the stand-in has handed over.
const late = { sent: 0 };
const slow = (a, ms = 1200) => () =>
  new Promise((resolve) =>
    setTimeout(() => {
      late.sent++;
      resolve(a);
    }, ms),
  );
// The header's account link, in the bar and in the phone menu.
const accountLinks = (page) => page.evaluate(() => [...document.querySelectorAll("[data-account-link]")].map((a) => a.textContent));

/**
 * A stand-in for the service: sign-in with one address and code, the account, and the newest release.
 * `latest` is a list of answers for /releases/latest, used in order (the last one repeats); `accountAnswers`
 * the same for /account.
 */
function service({ account = ACCOUNT, latest = [answer(200, LATEST)], accountAnswers = [] } = {}) {
  const api = (c) => {
    const body = c.body ? JSON.parse(c.body) : null;
    if (c.method === "POST" && c.path === "/auth/code") return answer(202, { sent: true });
    if (c.method === "POST" && c.path === "/auth/verify") return body.email === EMAIL && body.code === CODE ? answer(200, { session: SESSION, account }) : errorAnswer("code_invalid");
    if (c.method === "POST" && c.path === "/auth/refresh") return errorAnswer("unauthorized");
    if (c.method === "POST" && c.path === "/auth/logout") return { status: 204, body: "" };
    if (c.method === "GET" && c.path === "/account") {
      if (accountAnswers.length) return accountAnswers.length > 1 ? accountAnswers.shift() : accountAnswers[0];
      return c.headers.authorization === `Bearer ${SESSION.accessToken}` ? answer(200, account) : errorAnswer("unauthorized");
    }
    if (c.method === "GET" && c.path === "/releases/latest") {
      if (c.headers.authorization !== `Bearer ${SESSION.accessToken}`) return refused("latest.signedOut");
      const next = latest.length > 1 ? latest.shift() : latest[0];
      return typeof next === "function" ? next() : next;
    }
    // A file: nothing is downloaded, the request is what the tests look at.
    if (c.method === "GET" && c.path.startsWith("/dl/")) return { status: 204, body: "" };
    return undefined;
  };
  return api;
}

// dist/ is built with the switch (test/lib/build.mjs), as the live site is.
let site;
before(async () => {
  site = await startSite();
});
after(async () => {
  await site?.stop();
});

for (const engine of engines()) {
  const missing = missingEngine(engine);
  describe(`sign in to download in ${engine.name}`, { skip: missing?.skip ?? false }, () => {
    if (missing?.fail) {
      // In CI a missing build fails here, by name, instead of passing as a skip.
      test("its browser build is installed", () => assert.fail(missing.fail));
      return;
    }
    let browser;
    before(async () => {
      browser = await engine.launch();
    });
    after(() => browser?.close());

    /**
     * A context with the stand-ins. `signedIn` puts a session in the tab's sessionStorage before the page's
     * scripts run. Returns { context, net, requests, open }: `requests` is every URL the context asked for.
     */
    async function session({ api = service(), signedIn = false, userAgent, turnstile, javaScriptEnabled = true, width = 1280, colorScheme = "light" } = {}) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "en-US", timezoneId: "UTC", colorScheme, javaScriptEnabled, ...(userAgent ? { userAgent } : {}) });
      if (signedIn) {
        // Once per tab: a session the page deleted must stay deleted when the page starts over.
        await context.addInitScript((s) => {
          if (sessionStorage.getItem("test-seeded")) return;
          sessionStorage.setItem("test-seeded", "1");
          sessionStorage.setItem("manualyst-session", s);
        }, JSON.stringify(SESSION));
      }
      const net = await standIn(context, site.url, { api, turnstile });
      const requests = [];
      context.on("request", (r) => requests.push(r.url()));
      const open = async (path = "/download/mac") => {
        const page = await context.newPage();
        const errors = [];
        page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
        page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
        const res = await page.goto(site.url + path, { waitUntil: "load" });
        return { page, res, errors };
      };
      return { context, net, requests, open };
    }
    const state = (page, want) => page.waitForFunction((w) => document.querySelector("[data-downloads]").dataset.dlState === w, want);
    const text = (page, sel) => page.textContent(sel);
    const calls = (net, path) => net.calls.filter((c) => c.path === path);
    const fileCalls = (net) => net.calls.filter((c) => c.path.startsWith("/dl/"));
    const signIn = async (page) => {
      await page.waitForSelector("[data-stand-in-check]");
      await page.fill("#signin-email", EMAIL);
      await page.click('[data-step="email"] button[type="submit"]');
      await page.waitForSelector('[data-step="code"]:not([hidden])');
      await page.fill("#signin-code", CODE);
      await page.click('[data-step="code"] button[type="submit"]');
      await page.waitForSelector('[data-step="account"]:not([hidden])');
    };
    const archOf = (page) => page.getAttribute("[data-dl-primary]", "data-arch");

    test("signed out: one sentence and the sign-in step, and neither the page nor its requests hold a file", async () => {
      const { context, net, requests, open } = await session();
      try {
        const { page, res, errors } = await open();
        const csp = res.headers()["content-security-policy"];
        assert.match(csp, /^default-src 'none'; script-src 'self' 'sha256-/);
        assert.match(csp, /connect-src https:\/\/api\.manualyst\.com/);
        assert.doesNotMatch(csp, /unsafe-inline'? https|script-src[^;]*'unsafe-inline'/);
        assert.equal(res.headers()["referrer-policy"], "strict-origin");
        assert.equal(res.headers()["x-robots-tag"], undefined);
        await state(page, "signedout");
        assert.equal(await text(page, "[data-dl-status]"), "Downloading Manualyst needs a free account with a confirmed email address. Sign in below.");
        await page.waitForSelector('[data-step="email"]:not([hidden])');
        await page.waitForSelector("[data-stand-in-check]");
        assert.equal(await page.isVisible("[data-dl-ready]"), false);
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.equal(await page.isVisible("[data-dl-retry]"), false);
        // Nobody is signed in, so the service was asked nothing; and nothing anywhere names a file.
        assert.deepEqual(net.calls, []);
        const section = await page.evaluate(() => document.querySelector("[data-downloads]").outerHTML);
        for (const re of [/\.dmg/, /\.zip/, /\/v1\/dl\//, /Manualyst-\d/]) assert.doesNotMatch(section, re);
        const html = await page.content();
        for (const re of [/\.zip/, /\/v1\/dl\//, /Manualyst-\d/, /href="[^"]*\.dmg/, /github/i]) assert.doesNotMatch(html, re);
        for (const u of requests) assert.doesNotMatch(u, /\.dmg|\.zip|\/v1\/dl\/|github/, u);
        // The sign-in widget named its action, as the Worker expects of this form.
        assert.deepEqual((await page.evaluate(() => window.__turnstile)).renders, [{ sitekey: "0x4AAAAAAGqTl2Ku0HISsiyA", action: "signin" }]);
        // The layout's own scripts ran under the policy (the theme toggle's state is set by one of them).
        assert.match(await page.getAttribute("[data-theme-toggle]", "data-current"), /^(light|dark)$/);
        assert.deepEqual(net.external, []);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });

    test("signing in here as an account that waits for approval shows the release, both builds and their sha256", async () => {
      const { context, net, open } = await session();
      try {
        const { page, errors } = await open();
        await state(page, "signedout");
        assert.deepEqual(await accountLinks(page), ["Sign in", "Sign in"]);
        await signIn(page);
        assert.equal(JSON.parse(net.calls.find((c) => c.path === "/auth/code").body).captchaToken, `${STAND_IN_TOKEN}-1`);
        await state(page, "ready");
        // The header's link was drawn before the sign-in; signing in here makes it say so, in both places.
        assert.deepEqual(await accountLinks(page), ["Account", "Account"]);
        // The account is pending on purpose: a confirmed email is enough, and the page says so in its own words.
        assert.equal(ACCOUNT.status, "pending");
        assert.equal(await text(page, "[data-account-line]"), `Signed in as ${EMAIL}.`);
        assert.equal(await text(page, "[data-account-detail]"), "This account can download Manualyst.");
        const arch = await archOf(page);
        const other = otherOf(arch);
        const label = { arm64: "Apple silicon", x64: "Intel" };
        const mb = (n) => `${Math.round(n / 1048576)} MB`;
        assert.equal(await text(page, "[data-dl-primary]"), `Download for ${label[arch]} (${mb(fileOf(arch).size)})`);
        assert.equal(await text(page, "[data-dl-other]"), `Download for ${label[other]} instead (${mb(fileOf(other).size)})`);
        assert.equal(await page.getAttribute("[data-dl-other]", "data-arch"), other);
        assert.equal(await text(page, "[data-dl-meta]"), "Version 0.1.12, released December 20, 2026.");
        // Each build's sha256 is the answer's, beside the command that prints it.
        const sums = await page.evaluate(() => [...document.querySelectorAll("[data-dl-sums] li")].map((li) => ({ file: li.querySelector("[data-sha256]").dataset.sha256, sha256: li.querySelector("[data-sha256]").textContent, text: li.textContent })));
        assert.deepEqual(sums.map((s) => [s.file, s.sha256]), [arch, other].map((a) => [fileOf(a).name, fileOf(a).sha256]));
        for (const s of sums) assert.ok(s.text.includes(`shasum -a 256 ${s.file}`), s.text);
        // Sign out is there, the release was asked for once with the token, and no file was asked for.
        assert.ok(await page.isVisible("[data-signout]"));
        assert.equal(calls(net, "/releases/latest").length, 1);
        assert.equal(calls(net, "/releases/latest")[0].headers.authorization, `Bearer ${SESSION.accessToken}`);
        assert.deepEqual(fileCalls(net), []);
        // No link and no token in the markup, in an attribute, or in the address.
        const html = await page.content();
        for (const secret of ["/v1/dl/", "?e=", "&s=", SESSION.accessToken, SESSION.refreshToken, FIXTURE.accounts.mayDownload.downloadKey]) assert.ok(!html.includes(secret), `the markup holds ${secret}`);
        assert.equal(page.url(), site.url + "/download/mac");
        assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage)), ["manualyst-session"]);
        assert.deepEqual(Object.keys(await page.evaluate(() => JSON.parse(sessionStorage.getItem("manualyst-session")))).sort(), ["accessToken", "expiresAt", "refreshToken"]);
        assert.deepEqual(await page.evaluate(() => [Object.keys(localStorage).filter((k) => k !== "manualyst-theme"), document.cookie]), [[], ""]);
        assert.deepEqual(net.external, []);
        assert.deepEqual(errors, []);
        // Signing out takes the buttons away again.
        await page.click("[data-signout]");
        await state(page, "signedout");
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.equal(await page.evaluate(() => document.querySelector("[data-dl-sums]").closest("[hidden]") !== null), true);
        // And the header's link goes back with it.
        assert.deepEqual(await accountLinks(page), ["Sign in", "Sign in"]);
      } finally {
        await context.close();
      }
    });

    test("a click asks for the release again and goes to exactly that answer's link, for either build", async () => {
      const { context, net, open } = await session({ signedIn: true, api: service({ latest: [answer(200, LATEST), answer(200, LATER)] }) });
      try {
        const { page, errors } = await open();
        await state(page, "ready");
        const arch = await archOf(page);
        assert.deepEqual(fileCalls(net), [], "nothing starts by itself");
        await page.click("[data-dl-primary]");
        await eventually(() => fileCalls(net).length === 1, "the first file request");
        await page.waitForFunction(() => !document.querySelector("[data-dl-primary]").disabled);
        assert.equal(calls(net, "/releases/latest").length, 2, "the click asked for the release again");
        const got = fileCalls(net).map((c) => `${FIXTURE.api.base}${c.path}${c.query}`);
        assert.deepEqual(got, [urlOf(LATER, arch)]);
        assert.notEqual(urlOf(LATER, arch), urlOf(LATEST, arch));
        // The file's request is a plain navigation: no token goes with it, and the referrer is the origin alone.
        const dl = fileCalls(net)[0];
        assert.equal(dl.headers.authorization, undefined);
        assert.ok([undefined, `${site.url}/`].includes(dl.headers.referer), dl.headers.referer);
        assert.equal(await text(page, "[data-dl-status]"), `Your download of ${fileOf(arch).name} should start in a moment.`);
        // The page stays where it is, and the other build goes to its own link.
        assert.equal(page.url(), site.url + "/download/mac");
        await page.click("[data-dl-other]");
        await eventually(() => fileCalls(net).length === 2, "the second file request");
        assert.deepEqual(fileCalls(net).map((c) => `${FIXTURE.api.base}${c.path}${c.query}`), [urlOf(LATER, arch), urlOf(LATER, otherOf(arch))]);
        assert.equal(calls(net, "/releases/latest").length, 3);
        const html = await page.content();
        for (const secret of ["/v1/dl/", "&s=", SESSION.accessToken]) assert.ok(!html.includes(secret), `the markup holds ${secret}`);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });

    test("a 401 on the click returns to the sign-in step and starts nothing", async () => {
      const { context, net, open } = await session({ signedIn: true, api: service({ latest: [answer(200, LATEST), refused("latest.signedOut")] }) });
      try {
        const { page } = await open();
        await state(page, "ready");
        await page.click("[data-dl-primary]");
        await state(page, "signedout");
        await page.waitForSelector('[data-step="email"]:not([hidden])');
        assert.equal(await text(page, "[data-signin-status]"), "Sign in again.");
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.equal(await page.isVisible('[data-step="account"]'), false);
        assert.equal(await page.evaluate(() => sessionStorage.getItem("manualyst-session")), null);
        assert.deepEqual(fileCalls(net), []);
      } finally {
        await context.close();
      }
    });

    test("a banned account is told so and gets no button, and the release is never asked for", async () => {
      const { context, net, open } = await session({ signedIn: true, api: service({ account: BANNED }) });
      try {
        const { page, errors } = await open();
        await state(page, "banned");
        assert.equal(await text(page, "[data-dl-status]"), FIXTURE.messages.banned);
        assert.equal(await text(page, "[data-dl-status]"), "This account cannot download Manualyst.");
        assert.equal(await text(page, "[data-account-detail]"), "This account cannot download Manualyst.");
        for (const sel of ["[data-dl-primary]", "[data-dl-other]", "[data-dl-retry]"]) assert.equal(await page.isVisible(sel), false, sel);
        assert.deepEqual(calls(net, "/releases/latest"), []);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
      // The service's own refusal, for an account banned after the page read it, says the same, and the
      // line under "Signed in as" stops saying that it can download.
      const late = await session({ signedIn: true, api: service({ latest: [refused("latest.banned")] }) });
      try {
        const { page } = await late.open();
        await state(page, "banned");
        assert.equal(await text(page, "[data-dl-status]"), FIXTURE.messages.banned);
        assert.equal(await text(page, "[data-account-detail]"), FIXTURE.messages.banned);
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
      } finally {
        await late.context.close();
      }
      // Banned between the release shown and the click: the same, and nothing starts.
      const mid = await session({ signedIn: true, api: service({ latest: [answer(200, LATEST), refused("latest.banned")] }) });
      try {
        const { page } = await mid.open();
        await state(page, "ready");
        assert.equal(await text(page, "[data-account-detail]"), "This account can download Manualyst.");
        await page.click("[data-dl-primary]");
        await state(page, "banned");
        assert.equal(await text(page, "[data-account-detail]"), FIXTURE.messages.banned);
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.deepEqual(fileCalls(mid.net), []);
      } finally {
        await mid.context.close();
      }
    });

    test("signing out while the release is on its way drops that answer: no buttons, no download", async () => {
      const sentBefore = late.sent;
      // The page's first read of the release, answered late, after the sign-out.
      const first = await session({ signedIn: true, api: service({ latest: [slow(answer(200, LATEST))] }) });
      try {
        const { page, errors } = await first.open();
        await page.waitForSelector('[data-step="account"]:not([hidden])');
        await eventually(() => calls(first.net, "/releases/latest").length === 1, "the release was asked for");
        assert.equal(await page.getAttribute("[data-downloads]", "data-dl-state"), "loading");
        await page.click("[data-signout]");
        await state(page, "signedout");
        await eventually(() => late.sent === sentBefore + 1, "the late answer was sent", { timeout: 5000 });
        await page.waitForTimeout(400);
        assert.equal(await page.getAttribute("[data-downloads]", "data-dl-state"), "signedout");
        assert.equal(await page.isVisible("[data-dl-ready]"), false);
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.equal(await text(page, "[data-dl-status]"), "Downloading Manualyst needs a free account with a confirmed email address. Sign in below.");
        assert.equal(await page.evaluate(() => document.querySelector("[data-dl-sums]").children.length), 0, "the late answer drew the checksums");
        assert.deepEqual(errors, []);
      } finally {
        await first.context.close();
      }
      // A click's read, answered late, after the sign-out: the download never starts.
      const click = await session({ signedIn: true, api: service({ latest: [answer(200, LATEST), slow(answer(200, LATER))] }) });
      try {
        const { page } = await click.open();
        await state(page, "ready");
        await page.click("[data-dl-primary]");
        await eventually(() => calls(click.net, "/releases/latest").length === 2, "the click asked for the release");
        await page.click("[data-signout]");
        await state(page, "signedout");
        await eventually(() => late.sent === sentBefore + 2, "the late answer was sent", { timeout: 5000 });
        await page.waitForTimeout(400);
        assert.deepEqual(fileCalls(click.net), [], "a download started for an account that had signed out");
        assert.equal(await page.getAttribute("[data-downloads]", "data-dl-state"), "signedout");
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.equal(page.url(), site.url + "/download/mac");
      } finally {
        await click.context.close();
      }
    });

    test("no release yet, a limit with Try again, and an answer that holds no signed link", async () => {
      const none = await session({ signedIn: true, api: service({ latest: [refused("latest.unknownRelease")] }) });
      try {
        const { page } = await none.open();
        await state(page, "none");
        assert.equal(await text(page, "[data-dl-status]"), "No release yet.");
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.equal(await page.isVisible("[data-dl-retry]"), false);
      } finally {
        await none.context.close();
      }
      const limited = await session({ signedIn: true, api: service({ latest: [refused("latest.rateLimited"), refused("latest.badManifest"), answer(200, LATEST)] }) });
      try {
        const { page } = await limited.open();
        await state(page, "error");
        assert.equal(await text(page, "[data-dl-status]"), "Too many tries. Try again in 30 minutes.");
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        await page.click("[data-dl-retry]");
        await page.waitForFunction(() => document.querySelector("[data-dl-status]").textContent === "Something went wrong.");
        await page.waitForFunction(() => !document.querySelector("[data-dl-retry]").disabled);
        await page.click("[data-dl-retry]");
        await state(page, "ready");
        assert.equal(await page.isVisible("[data-dl-retry]"), false);
        // The session was kept through both failures.
        assert.notEqual(await page.evaluate(() => sessionStorage.getItem("manualyst-session")), null);
      } finally {
        await limited.context.close();
      }
      // A link that is not the service's signed link for that file is never followed.
      const forged = { ...LATEST, files: LATEST.files.map((f) => ({ ...f, url: `https://downloads.example.net/${f.name}` })) };
      const bad = await session({ signedIn: true, api: service({ latest: [answer(200, forged)] }) });
      try {
        const { page } = await bad.open();
        await state(page, "ready");
        await page.click("[data-dl-primary]");
        await state(page, "error");
        assert.equal(await text(page, "[data-dl-status]"), "Something went wrong.");
        assert.deepEqual(bad.net.external, []);
        assert.deepEqual(fileCalls(bad.net), []);
        assert.equal(page.url(), site.url + "/download/mac");
      } finally {
        await bad.context.close();
      }
    });

    test("when the service cannot be reached the page says so, offers Try again, and keeps the session", async () => {
      const down = { abort: true };
      const { context, open } = await session({ signedIn: true, api: service({ accountAnswers: [down, down, answer(200, ACCOUNT)] }) });
      try {
        const { page } = await open();
        await state(page, "error");
        assert.equal(await text(page, "[data-signin-status]"), "The service could not be reached. Check your connection and try again.");
        assert.ok(await page.isVisible("[data-dl-retry]"));
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.notEqual(await page.evaluate(() => sessionStorage.getItem("manualyst-session")), null);
        // Try again starts the page over; the second try fails the same way, the third reads the account.
        await page.click("[data-dl-retry]");
        await page.waitForLoadState("load");
        await state(page, "error");
        await page.click("[data-dl-retry]");
        await page.waitForLoadState("load");
        await state(page, "ready");
      } finally {
        await context.close();
      }
    });

    test("it starts nothing by itself on a Mac, and says where the app runs on another computer", async () => {
      for (const [userAgent, want] of [[MAC_UA, "Choose your build."], [LINUX_UA, "Manualyst is a Mac app. Open this page on your Mac, or download it here to copy it over."]]) {
        const { context, net, open } = await session({ signedIn: true, userAgent });
        try {
          const { page } = await open();
          await state(page, "ready");
          assert.equal(await text(page, "[data-dl-status]"), want);
          await page.waitForTimeout(300);
          assert.deepEqual(fileCalls(net), [], userAgent);
        } finally {
          await context.close();
        }
      }
    });

    test("without JavaScript it says that downloading needs it, and shows no form and no button", async () => {
      const { context, net, open } = await session({ javaScriptEnabled: false });
      try {
        const { page } = await open();
        assert.ok(await page.isVisible("[data-dl-noscript]"));
        assert.equal(await page.textContent("[data-dl-noscript]"), "Downloading needs JavaScript, to sign in.");
        assert.equal(await page.isVisible("[data-dl-status]"), false);
        assert.equal(await page.isVisible("#signin-email"), false);
        assert.equal(await page.isVisible("[data-dl-primary]"), false);
        assert.equal(await page.isVisible("[data-signin] noscript p"), false);
        assert.deepEqual(net.calls, []);
      } finally {
        await context.close();
      }
    });

    test("when Turnstile's script is blocked the sign-in step says so, and the page still shows its sentence", async () => {
      const { context, net, open } = await session({ turnstile: "blocked" });
      try {
        const { page } = await open();
        await state(page, "signedout");
        await page.waitForFunction(() => /could not load/.test(document.querySelector("[data-signin-status]").textContent), null, { timeout: 20000 });
        assert.match(await text(page, "[data-dl-status]"), /needs a free account/);
        assert.deepEqual(net.calls, []);
      } finally {
        await context.close();
      }
    });

    test("axe finds nothing signed out and with the release shown, at 390 and 1440 px, light and dark", { skip: engine.name !== "chromium" && "axe runs once, in Chrome" }, async () => {
      const problems = [];
      for (const colorScheme of ["light", "dark"])
        for (const width of [390, 1440])
          for (const signedIn of [false, true]) {
            const { context, open } = await session({ signedIn, width, colorScheme });
            try {
              const { page } = await open();
              await state(page, signedIn ? "ready" : "signedout");
              if (!signedIn) await page.waitForSelector("[data-stand-in-check]");
              await page.evaluate(() => document.fonts.ready);
              // Evaluated, not added as a tag: the page's policy refuses an inline script, as it should.
              await page.evaluate(AXE);
              const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`));
              problems.push(...v.map((p) => `${colorScheme} ${width} ${signedIn ? "ready" : "signed out"}: ${p}`));
              // Nothing sticks out sideways on a phone.
              const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
              if (extra > 0) problems.push(`${colorScheme} ${width} ${signedIn ? "ready" : "signed out"}: the page scrolls sideways by ${extra} px`);
            } finally {
              await context.close();
            }
          }
      assert.deepEqual(problems, [], "\n" + problems.join("\n"));
    });
  });
}
