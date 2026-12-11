// share.test.mjs: the viewer of a private link (/s/<id>#k=<key>) in real browsers, served the way vercel.json
// says (test/lib/vercel-serve.mjs: the policy header and the rewrite are the point, and `astro preview` has
// neither) with a stand-in for the service inside the browser (test/lib/share.mjs). Chromium (the installed
// Chrome), Firefox and WebKit each run the same checks; an engine whose Playwright build is not installed is
// skipped by name (CI has only Chrome). Per engine: the fixture's vectors open and show; every failing vector
// and every other state says what the contract says; a link that cannot open makes no request; the frame has
// the five sandbox tokens and no way to this site's origin, storage or cookies; the frame inherits the
// viewer's policy (a script, an image and a request to a host outside it are refused, and the frame cannot
// navigate itself or the tab away); and pages of the kinds the assistant writes work inside it: the real
// artifact kit, a library from a CDN the policy names, a form that stays on the page, confirm(), and a canvas
// recording offered as a download.
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { startSite } from "../lib/vercel-serve.mjs";
import { API, b64, CDN_LIBRARY_URL, engines, errorAnswer, FIXTURE, SAMPLE_ID, seal, sharedFrame, sharesApi, standIn, VIEWER_CSP } from "../lib/share.mjs";
import { cdnPage, confirmPage, formPage, kitPage, probePage, recorderPage } from "../fixtures/share-pages.mjs";

// Every test has a deadline: with the policy or the sandbox gone a frame can wander off and a check on it
// would wait for ever (seen in a revert check), and a hang must read as a failure.
const test = (name, a, b) => nodeTest(name, { timeout: 90_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const id = (n) => `test${String(n).padStart(18, "0")}`;
const PAGES = { kit: kitPage(), cdn: cdnPage(CDN_LIBRARY_URL), form: formPage(), confirm: confirmPage(), recorder: recorderPage(), probe: probePage(API) };
const small = FIXTURE.envelope.vectors[0];
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let site;
const links = {};
const shares = {};
before(async () => {
  site = await startSite();
  let n = 0;
  for (const v of FIXTURE.envelope.vectors) {
    links[v.name] = { id: id(n++), key: v.key };
    shares[links[v.name].id] = { envelope: b64(v.envelopeBase64), expires: "2026-12-17T12:00:00Z" };
  }
  for (const v of FIXTURE.envelope.failing) {
    links[v.name] = { id: id(n++), key: v.key };
    shares[links[v.name].id] = { envelope: b64(v.envelopeBase64) };
  }
  for (const [name, html] of Object.entries(PAGES)) {
    const s = await seal(html, `${name}.html`);
    links[name] = { id: id(n++), key: s.key };
    shares[links[name].id] = { envelope: s.envelope };
  }
  links.once = { id: id(n++), key: small.key };
  shares[links.once.id] = { envelope: b64(small.envelopeBase64), once: true };
  links.never = { id: id(n++), key: small.key };
  shares[links.never.id] = { envelope: b64(small.envelopeBase64), expires: "never" };
  links.onceWrongKey = { id: id(n++), key: FIXTURE.envelope.failing.find((v) => v.name === "wrong-key").key };
  shares[links.onceWrongKey.id] = { envelope: b64(small.envelopeBase64), once: true };
});
after(() => site?.stop());

const url = (name) => `${site.url}/s/${links[name].id}#k=${links[name].key}`;
const statusOf = (page) =>
  page.evaluate(() => ({
    state: document.body.dataset.state,
    title: document.getElementById("status-title").textContent,
    text: document.getElementById("status-text").hidden ? "" : document.getElementById("status-text").textContent,
    once: document.getElementById("status-once").hidden ? "" : document.getElementById("status-once").textContent,
    statusShown: !document.getElementById("status").hidden,
    frameShown: !document.getElementById("page").hidden,
    bannerShown: !document.getElementById("banner").hidden,
    srcdoc: document.getElementById("page").hasAttribute("srcdoc"),
  }));

for (const engine of engines()) {
  describe(`the viewer in ${engine.name}`, { skip: engine.missing ?? false }, () => {
    let browser;
    let context;
    let net;
    let reads;
    before(async () => {
      browser = await engine.launch();
      context = await browser.newContext({ acceptDownloads: true, timezoneId: "UTC", locale: "en-US" });
      const served = sharesApi(shares);
      reads = served.reads;
      net = await standIn(context, site.url, {
        api: (call) => {
          if (call.path === `/shares/${id(900)}`) return { abort: true };
          if (call.path === `/shares/${id(901)}`) return errorAnswer("server_error");
          if (call.path === `/shares/${id(902)}`) return errorAnswer("rate_limited", { retryAfter: 180 });
          return served.api(call);
        },
      });
    });
    after(() => browser?.close());

    /** Opens a link and waits until the viewer has left the loading state. Console errors are collected. */
    async function open(address) {
      const page = await context.newPage();
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
      const res = await page.goto(address, { waitUntil: "load" });
      await page.waitForFunction(() => document.body.dataset.state && document.body.dataset.state !== "loading", null, { timeout: 15000 });
      return { page, res, errors };
    }
    const openShared = async (name) => {
      const v = await open(url(name));
      return { ...v, frame: await sharedFrame(v.page) };
    };

    test("the page arrives with the contract's headers, through the rewrite", async () => {
      const { page, res } = await open(url("small"));
      assert.equal(res.status(), 200);
      const h = res.headers();
      assert.equal(h["content-security-policy"], VIEWER_CSP);
      assert.equal(h["referrer-policy"], "no-referrer");
      assert.equal(h["x-robots-tag"], "noindex, nofollow, noarchive");
      assert.equal(h["x-content-type-options"], "nosniff");
      assert.equal(h["cross-origin-opener-policy"], "same-origin");
      await page.close();
    });

    for (const v of FIXTURE.envelope.vectors)
      test(`the "${v.name}" vector is decrypted and shown in the frame, under the banner`, async () => {
        const before = net.calls.length;
        const { page, frame, errors } = await openShared(v.name);
        const want = JSON.parse(v.plaintextJson).html;
        assert.equal(await frame.evaluate(() => document.title), /<title>(.*?)<\/title>/.exec(want)[1]);
        assert.equal(await frame.evaluate(() => document.querySelector("p").textContent), /<p>(.*?)<\/p>/.exec(want)[1]);
        const s = await statusOf(page);
        assert.deepEqual([s.state, s.statusShown, s.frameShown, s.bannerShown], ["ok", false, true, true]);
        assert.equal(await page.textContent("#banner-text"), "Shared from Manualyst. Made by AI from the owner's documents; check the cited pages.");
        assert.equal(await page.textContent("#banner-expiry"), "This link expires on December 17, 2026.");
        assert.equal(await page.isVisible("#banner-once"), false);
        assert.equal(await page.getAttribute("#report-link", "href"), `/report#${links[v.name].id}`);
        assert.ok(await page.isVisible("#report-link"));
        // One read, from the site's origin, with no credentials; the key went nowhere.
        const mine = net.calls.slice(before);
        assert.deepEqual(mine.map((c) => [c.method, c.path, c.origin]), [["GET", `/shares/${links[v.name].id}`, site.url]]);
        assert.equal(mine[0].headers.cookie, undefined);
        assert.equal(mine[0].headers.referer, undefined);
        assert.ok(!site.requests.some((p) => p.includes(v.key)), "the key was sent to the site");
        assert.ok(!net.calls.some((c) => (c.path + c.query + JSON.stringify(c.headers)).includes(v.key)), "the key was sent to the service");
        assert.deepEqual(errors, []);
        await page.close();
      });

    test("the shared page is only ever in the frame: the viewer's own document holds none of its markup", async () => {
      const { page, frame } = await openShared("probe");
      assert.equal(await frame.evaluate(() => document.getElementById("probe-heading")?.textContent), "Probe");
      const top = await page.evaluate(() => ({
        probe: document.getElementById("probe-heading"),
        scripts: [...document.scripts].filter((s) => s.type !== "application/ld+json").map((s) => s.getAttribute("src")),
        frames: document.querySelectorAll("iframe").length,
        results: typeof window.results,
        title: document.title,
        storage: [localStorage.length, sessionStorage.length, document.cookie],
      }));
      assert.deepEqual(top, { probe: null, scripts: ["/share/viewer.js"], frames: 1, results: "undefined", title: "Shared page | Manualyst", storage: [0, 0, ""] });
      await page.close();
    });

    test("the frame has the five sandbox tokens and no way to this site's origin, storage or cookies", async () => {
      const { page, frame } = await openShared("probe");
      assert.equal(await page.getAttribute("#page", "sandbox"), FIXTURE.sandbox);
      assert.ok(!(await page.getAttribute("#page", "sandbox")).includes("allow-same-origin"));
      const r = await frame.evaluate(() => window.results);
      assert.equal(r.inline, "ran");
      assert.equal(r.origin, "null");
      assert.equal(r.domain, "threw SecurityError", "document.domain can be set");
      assert.equal(r.domainValue, "");
      assert.equal(r.localStorage, "threw SecurityError");
      assert.equal(r.sessionStorage, "threw SecurityError");
      assert.equal(r.indexedDB, "threw SecurityError");
      // Cookies: Chromium and Firefox throw; WebKit answers an empty string and drops the write. Either way
      // the frame reads none of the site's cookies and leaves none behind.
      assert.ok(r.cookieRead === "threw SecurityError" || r.cookieRead === 'read ""', r.cookieRead);
      assert.ok(r.cookieWrite === "threw SecurityError" || r.cookieWrite === "ok", r.cookieWrite);
      assert.ok(["threw SecurityError", 'read ""'].includes(await frame.evaluate(() => { try { return "read " + JSON.stringify(document.cookie); } catch (e) { return "threw " + e.name; } })));
      assert.equal(await page.evaluate(() => document.cookie), "");
      assert.equal(r.parentHref, "threw SecurityError");
      assert.equal(r.parentDocument, "threw SecurityError");
      assert.equal(r.topNavigate, "threw SecurityError");
      assert.equal(r.frameElement, "null");
      assert.equal(r.href, "about:srcdoc");
      assert.equal(r.referrer, 'referrer ""');
      assert.equal(new URL(page.url()).pathname, `/s/${links.probe.id}`, "the frame moved the tab");
      await page.close();
    });

    test("the frame inherits the viewer's policy: hosts outside it are refused, and the frame cannot leave", async () => {
      const { page, frame } = await openShared("probe");
      const run = (name) => frame.evaluate((k) => window.attempt[k](), name);
      const externalBefore = net.external.length;
      assert.equal(await run("script"), "blocked");
      assert.equal(await run("image"), "blocked");
      assert.equal(await run("fetchOther"), "rejected TypeError");
      // connect-src has no 'self': the shared page cannot read this site either.
      assert.equal(await run("fetchSite"), "rejected TypeError");
      assert.equal(await run("worker"), "worker said hi");
      await page.waitForTimeout(300);
      const violations = await frame.evaluate(() => window.results.violations);
      for (const want of ["script-src-elem https://evil.example/x.js", "img-src https://evil.example/pixel.png", "connect-src https://evil.example/data"]) assert.ok(violations.includes(want), `no violation "${want}" in ${JSON.stringify(violations)}`);
      assert.ok(violations.some((v) => v.startsWith("connect-src ") && v.endsWith("/robots.txt")), JSON.stringify(violations));
      // Refused by the policy in the browser: none of them ever became a request.
      assert.deepEqual(net.external.slice(externalBefore), []);
      // The service is in connect-src, so the request is made; it carries the sandbox's origin, "null", which
      // the Worker refuses (its tests are the Worker's own).
      const callsBefore = net.calls.length;
      await run("fetchApi");
      assert.deepEqual(net.calls.slice(callsBefore).map((c) => [c.method, c.origin]), [["GET", "null"]]);
      // The frame navigating itself: frame-src falls back to child-src (blob: only), so neither another site
      // nor a page of this one loads in the frame under the banner. Firefox and WebKit keep the shared page;
      // Chromium replaces it with its error page.
      for (const target of ["navigateSelf", "navigateSite"]) {
        const sitePaths = site.requests.length;
        await frame.evaluate((k) => window.attempt[k](), target).catch(() => {});
        await page.waitForTimeout(700);
        assert.ok(!net.external.some((u) => u.startsWith("https://evil.example/self")), "the frame loaded another site");
        assert.ok(!site.requests.slice(sitePaths).includes("/privacy"), "the frame loaded a page of this site");
        const now = await (await page.$("#page")).contentFrame();
        const where = await now.evaluate(() => location.href).catch(() => "gone");
        assert.ok(where === "about:srcdoc" || where.startsWith("chrome-error://"), where);
      }
      assert.equal(new URL(page.url()).pathname, `/s/${links.probe.id}`);
      await page.close();
    });

    for (const v of FIXTURE.envelope.failing)
      test(`the "${v.name}" vector shows the ${v.expect} state and no frame`, async () => {
        const { page } = await open(url(v.name));
        const s = await statusOf(page);
        const want = v.expect === "newer" ? ["newer", "This link was made by a newer Manualyst.", ""] : ["incomplete", "This link is incomplete.", "Ask for the whole link."];
        assert.deepEqual([s.state, s.title, s.text], want);
        assert.deepEqual([s.statusShown, s.frameShown, s.bannerShown, s.srcdoc], [true, false, false, false]);
        await page.close();
      });

    test("gone: an unknown id, /s, /s/ and an address that is not an id, the last three without a request", async () => {
      const unknown = await open(`${site.url}/s/${id(999)}#k=${small.key}`);
      assert.deepEqual([(await statusOf(unknown.page)).state, (await statusOf(unknown.page)).title], ["gone", "This link has expired or was removed."]);
      await unknown.page.close();
      const before = net.calls.length;
      for (const path of ["/s", "/s/", "/s/not-an-id", `/s/${SAMPLE_ID}/more`]) {
        const v = await open(`${site.url}${path}#k=${small.key}`);
        const s = await statusOf(v.page);
        assert.deepEqual([s.state, s.title, s.frameShown, s.bannerShown], ["gone", "This link has expired or was removed.", false, false], path);
        assert.equal(v.res.status(), 200, path);
        await v.page.close();
      }
      assert.equal(net.calls.length, before);
    });

    test("incomplete: no key or half a key makes no request, so it cannot spend a one-view share", async () => {
      const before = net.calls.length;
      for (const hash of ["", "#", `#k=${links.once.key.slice(0, 20)}`, `#${links.once.key}`, "#k="]) {
        const v = await open(`${site.url}/s/${links.once.id}${hash}`);
        const s = await statusOf(v.page);
        assert.deepEqual([s.state, s.title, s.text], ["incomplete", "This link is incomplete.", "Ask for the whole link."], hash);
        await v.page.close();
      }
      assert.equal(net.calls.length, before);
      assert.equal(reads[links.once.id], undefined);
    });

    test("one view: the banner says the page is gone once the tab closes, and the same link is then gone", async () => {
      const first = await openShared("once");
      assert.equal(await first.frame.evaluate(() => document.querySelector("h1").textContent), "Hello");
      assert.ok(await first.page.isVisible("#banner-once"));
      assert.equal(await first.page.textContent("#banner-once"), "This link allowed one view. The page is gone once this tab closes.");
      assert.equal(reads[links.once.id], 1, "the viewer read a one-view share more than once");
      const again = await open(url("once"));
      assert.equal((await statusOf(again.page)).state, "gone");
      await first.page.close();
      await again.page.close();
      const wrong = await open(url("onceWrongKey"));
      const s = await statusOf(wrong.page);
      assert.deepEqual([s.state, s.once], ["incomplete", "This link allowed one view, and this was it."]);
      await wrong.page.close();
    });

    test("a link that never expires says so", async () => {
      const { page } = await openShared("never");
      assert.equal(await page.textContent("#banner-expiry"), "This link does not expire.");
      await page.close();
    });

    test("no answer, a server error and a limit show the error state, with one request each", async () => {
      for (const [n, detail] of [[900, "The service could not be reached. Check your connection and try again."], [901, "Something went wrong."], [902, "Too many tries. Try again in 3 minutes."]]) {
        const before = net.calls.length;
        const v = await open(`${site.url}/s/${id(n)}#k=${small.key}`);
        const s = await statusOf(v.page);
        assert.deepEqual([s.state, s.title, s.text, s.frameShown], ["error", "The page could not be opened.", detail, false]);
        await v.page.waitForTimeout(300);
        assert.equal(net.calls.length - before, 1);
        await v.page.close();
      }
    });

    test("a page with the app's artifact kit works: its inline style and script, eval and an inline handler", async () => {
      const { page, frame, errors } = await openShared("kit");
      const d = await frame.evaluate(() => ({ ...document.body.dataset, tabs: document.querySelectorAll("[role=tab]").length, bg: getComputedStyle(document.body).backgroundColor }));
      assert.deepEqual([d.ran, d.kit, d.evaled, d.tabs], ["1", "object", "42", 2]);
      assert.notEqual(d.bg, "rgba(0, 0, 0, 0)", "the kit's stylesheet did not apply");
      // Each click is followed by a wait for what it does, never an immediate read: the frame is in a process
      // of its own in Chrome, and a read straight after the click once came back before the click had landed.
      await frame.click("[role=tab]:nth-of-type(2)");
      await frame.waitForSelector("#rear", { state: "visible", timeout: 10000 });
      assert.equal(await frame.isVisible("#front"), false);
      await frame.click("#inline-handler");
      await frame.waitForFunction(() => document.body.dataset.clicked === "1", null, { timeout: 10000 });
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("a page that loads a library from cdn.jsdelivr.net works (the library is a local stand-in)", async (t) => {
      if (engine.name === "chromium") {
        // Chrome puts a sandboxed frame in a process of its own, and with Playwright answering requests the
        // first script the parser asks for there is dropped before it is requested (a real cross-origin script
        // loads: checked by hand against a second local server; on the deployed site it is a live check
        // still to do, see the README). So here the policy is shown with
        // a script added after load, and the page as written runs in the Chromium test below.
        const { page, frame } = await openShared("probe");
        const loaded = await frame.evaluate((u) => new Promise((done) => { const s = document.createElement("script"); s.src = u; s.onload = () => done("loaded " + window.StandInLib.version); s.onerror = () => done("blocked"); document.head.append(s); }), CDN_LIBRARY_URL);
        assert.equal(loaded, "loaded 1.2.3");
        await page.close();
        return t.diagnostic("the page as written: see the test with frame isolation off");
      }
      const before = net.count.cdn;
      const { page, frame, errors } = await openShared("cdn");
      assert.deepEqual(await frame.evaluate(() => [document.body.dataset.lib, document.getElementById("out").textContent]), ["1.2.3", "42"]);
      assert.equal(net.count.cdn - before, 1);
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("a form whose submit handler stays on the page works, and a form that posts elsewhere goes nowhere", async () => {
      const { page, frame } = await openShared("form");
      await frame.fill('input[name="miles"]', "150");
      await frame.click("#go");
      await frame.waitForFunction(() => document.body.dataset.submitted === "1");
      assert.equal(await frame.textContent("#answer"), "300");
      assert.equal(await frame.evaluate(() => location.href), "about:srcdoc");
      await frame.click("#leave");
      await page.waitForTimeout(700);
      assert.ok(!net.external.some((u) => u.startsWith("https://evil.example/collect")), "the form posted to another site");
      assert.equal(new URL(page.url()).pathname, `/s/${links.form.id}`);
      await page.close();
    });

    test("a page that asks with confirm() gets its answer", async () => {
      const { page, frame } = await openShared("confirm");
      const asked = [];
      page.on("dialog", (d) => {
        asked.push([d.type(), d.message()]);
        d.accept();
      });
      await frame.click("#clear");
      await frame.waitForFunction(() => document.body.dataset.answer !== undefined);
      assert.equal(await frame.evaluate(() => document.body.dataset.answer), "true");
      assert.deepEqual(asked, [["confirm", "Clear the list?"]]);
      await page.close();
    });

    test("a page offers a file, and a MediaRecorder clip of its canvas, as downloads", async () => {
      const { page, frame } = await openShared("recorder");
      const [csv] = await Promise.all([page.waitForEvent("download", { timeout: 10000 }), frame.click("#save")]);
      assert.equal(csv.suggestedFilename(), "numbers.csv");
      const [clip] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), frame.click("#record")]);
      assert.match(clip.suggestedFilename(), /^clip\.(webm|mp4)$/);
      assert.match(await frame.evaluate(() => document.body.dataset.state), /^recorded bytes/);
      await page.close();
    });

    test("the banner fits a phone and axe finds nothing in the viewer's own document", { skip: engine.name !== "chromium" && "axe runs once, in Chrome" }, async () => {
      const page = await context.newPage();
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(url("small"));
      await sharedFrame(page);
      const fit = await page.evaluate(() => ({ extra: document.documentElement.scrollWidth - document.documentElement.clientWidth, frame: Math.round(document.getElementById("page").getBoundingClientRect().height), report: document.getElementById("report-link").getBoundingClientRect().height }));
      assert.equal(fit.extra, 0, "the viewer scrolls sideways at 320 px");
      assert.ok(fit.frame > 400, `the frame is only ${fit.frame} px tall at 320 x 640`);
      assert.ok(fit.report >= 24);
      await page.addScriptTag({ content: AXE });
      // The frame's content is the sharer's page, not the viewer's: axe stays in the top document.
      const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"], iframes: false })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`));
      assert.deepEqual(found, []);
      await page.close();
    });

    test("the viewer asked no other host for anything", () => {
      // What the tests themselves sent to evil.example from inside the frame is the only traffic refused;
      // the popup is the one the sandbox allows (allow-popups), recorded in the README as a known way out.
      const others = net.external.filter((u) => !u.startsWith("https://evil.example/popup"));
      assert.deepEqual(others, []);
      assert.equal(net.count.turnstile, 0, "the viewer loaded Turnstile");
    });
  });
}

describe("the viewer in chromium with frame isolation off", () => {
  let browser;
  after(() => browser?.close());

  test("the page that loads a library from cdn.jsdelivr.net runs as written", async () => {
    const opts = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" };
    browser = await chromium.launch({ ...opts, headless: true, args: ["--disable-features=IsolateSandboxedIframes"] });
    const context = await browser.newContext();
    const net = await standIn(context, site.url, { api: sharesApi(shares).api });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url("cdn"));
    const frame = await sharedFrame(page);
    await frame.waitForFunction(() => document.body.dataset.lib !== undefined, null, { timeout: 10000 });
    assert.deepEqual(await frame.evaluate(() => [document.body.dataset.lib, document.getElementById("out").textContent]), ["1.2.3", "42"]);
    assert.equal(net.count.cdn, 1);
    assert.deepEqual(errors, []);
  });
});
