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
import { API, b64, CDN_LIBRARY_URL, engines, errorAnswer, eventually, FIXTURE, missingEngine, SAMPLE_ID, seal, sharedFrame, sharesApi, standIn, VIEWER_CSP, WIDE_FONT } from "../lib/share.mjs";
import { cdnPage, confirmPage, formPage, kitPage, linksPage, probePage, recorderPage } from "../fixtures/share-pages.mjs";

// Every test has a deadline: with the policy or the sandbox gone a frame can wander off and a check on it
// would wait for ever (seen in a revert check), and a hang must read as a failure.
const test = (name, a, b) => nodeTest(name, { timeout: 90_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const id = (n) => `test${String(n).padStart(18, "0")}`;
const PAGES = { kit: kitPage(), cdn: cdnPage(CDN_LIBRARY_URL), form: formPage(), confirm: confirmPage(), recorder: recorderPage(), probe: probePage(API), links: linksPage() };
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
  links.onceBanner = { id: id(n++), key: small.key };
  shares[links.onceBanner.id] = { envelope: b64(small.envelopeBase64), once: true };
  links.onceClose = { id: id(n++), key: small.key };
  shares[links.onceClose.id] = { envelope: b64(small.envelopeBase64), once: true };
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
  const missing = missingEngine(engine);
  describe(`the viewer in ${engine.name}`, { skip: missing?.skip ?? false }, () => {
    if (missing?.fail) {
      // In CI a missing build fails here, by name, instead of passing as a skip.
      test("its browser build is installed", () => assert.fail(missing.fail));
      return;
    }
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
      await page.waitForFunction(() => !["", "waiting", "loading"].includes(document.body.dataset.state ?? ""), null, { timeout: 15000 });
      return { page, res, errors };
    }
    /** Listens for policy violations in the viewer's own document and in the frame; `count()` is how many so far. */
    async function violations(page, frame) {
      const listen = () => {
        window.__violations = window.__violations ?? [];
        if (!window.__listening) document.addEventListener("securitypolicyviolation", (e) => window.__violations.push(`${e.effectiveDirective} ${e.blockedURI}`));
        window.__listening = true;
      };
      await page.evaluate(listen);
      await frame.evaluate(listen);
      // The frame may by then be the browser's error page (Chromium, after a refused navigation): no list there.
      const read = async () => [...((await page.evaluate(() => window.__violations)) ?? []), ...((await frame.evaluate(() => window.__violations).catch(() => [])) ?? [])];
      return { read };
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
        // The address in this tab no longer opens the page, and the banner says what to send instead.
        assert.equal(await page.textContent("#banner-pass"), "To pass this page on, send the original link: this tab's address no longer holds the key.");
        assert.ok(await page.isVisible("#banner-pass"));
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

    test("the shared page cannot read the link's key: it is out of the address before the frame exists, and a reload still opens", async () => {
      const key = links.probe.key;
      const { page, frame } = await openShared("probe");
      const r = await frame.evaluate(() => window.results);
      // The frame's base URL is the viewer's address: without its fragment, in every engine.
      assert.equal(r.baseURI, `${site.url}/s/${links.probe.id}`);
      assert.ok(!r.readable.includes(key) && !r.readable.includes("#k=") && !r.readable.includes("k="), r.readable);
      assert.ok(r.readable.startsWith(`${site.url}/s/${links.probe.id} | about:srcdoc | `), r.readable);
      // Still so when read later (Firefox follows the parent's address live), and after the frame's load.
      const later = await frame.evaluate(() => [document.baseURI, new URL("x", document.baseURI).href, document.referrer].join(" "));
      assert.ok(!later.includes(key) && !later.includes("#"), later);
      assert.equal(r.parentHistory, "threw SecurityError", "the frame reached the viewer's history entry");
      // The viewer's own address shows no key; the key is in this tab's history entry.
      assert.equal(page.url(), `${site.url}/s/${links.probe.id}`);
      assert.deepEqual(await page.evaluate(() => [location.hash, history.state, history.length > 0]), ["", { k: key }, true]);
      // A reload finds the key in the entry: the page opens again, and the address still has no key.
      const reads = net.calls.length;
      await page.reload({ waitUntil: "load" });
      const again = await sharedFrame(page);
      assert.equal(await again.evaluate(() => document.getElementById("probe-heading").textContent), "Probe");
      assert.equal(net.calls.length - reads, 1);
      assert.equal(page.url(), `${site.url}/s/${links.probe.id}`);
      assert.ok(!(await again.evaluate(() => window.results.readable)).includes(key));
      assert.ok(!site.requests.some((p) => p.includes(key)), "the key was sent to the site");
      await page.close();
    });

    test("the whole link pasted into the tab again does not hand the key to the shared page", async () => {
      const key = links.probe.key;
      const { page, frame } = await openShared("probe");
      await frame.evaluate(() => (window.__same = "this very document"));
      const reads = net.calls.length;
      // What pasting the link over the open page does: only the fragment changes, so no page load.
      await page.evaluate((k) => (location.hash = `#k=${k}`), key);
      await page.waitForFunction(() => location.hash === "", null, { timeout: 10000 });
      // The key is out of the address again, and out of what the frame reads; the frame is the one it was,
      // and nothing was read a second time (a one-view link would not survive that).
      const seen = await frame.evaluate(() => [document.baseURI, new URL("x", document.baseURI).href, window.__same].join(" "));
      assert.ok(!seen.includes(key) && !seen.includes("k="), seen);
      assert.ok(seen.endsWith("this very document"), "the shared page was loaded again");
      assert.equal(page.url(), `${site.url}/s/${links.probe.id}`);
      assert.deepEqual(await page.evaluate(() => history.state), { k: key });
      assert.equal(net.calls.length, reads);
      // Other fragment parameters stay; a "k" that is no key is taken out and changes nothing.
      await page.evaluate(() => (location.hash = "#k=nonsense&v=2"));
      await page.waitForFunction(() => location.hash === "#v=2", null, { timeout: 10000 });
      assert.deepEqual(await page.evaluate(() => history.state), { k: key });
      assert.equal(await frame.evaluate(() => window.__same), "this very document");
      // Another key is another link to open: the tab reloads with it (here it does not fit, so: incomplete).
      const other = FIXTURE.envelope.failing.find((v) => v.name === "wrong-key").key;
      await page.evaluate((k) => (location.hash = `#k=${k}`), other);
      await page.waitForFunction(() => document.body.dataset.state === "incomplete", null, { timeout: 15000 });
      assert.equal(new URL(page.url()).hash.includes("k="), false);
      assert.deepEqual(await page.evaluate(() => history.state), { k: other });
      // And on a page that shows nothing, the right key pasted in opens it.
      await page.evaluate((k) => (location.hash = `#k=${k}`), key);
      const again = await sharedFrame(page);
      assert.equal(await again.evaluate(() => document.getElementById("probe-heading").textContent), "Probe");
      assert.ok(!(await again.evaluate(() => document.baseURI)).includes(key));
      assert.ok(!site.requests.some((p) => p.includes(key) || p.includes(other)), "a key was sent to the site");
      await page.close();
    });

    test("a link in a shared page opens a new tab, and an in-page link scrolls: the page stays", async () => {
      const { page, frame, errors } = await openShared("links");
      const d = await frame.evaluate(() => ({ ...document.body.dataset }));
      // The prelude's base passed base-uri 'none' (no violation), the page is not in quirks mode, and the
      // prelude's own script is gone from the page.
      assert.deepEqual(d, { mode: "CSS1Compat", baseTarget: "_blank", scripts: "1", alive: "1" });
      // To another site: a new tab asks for it, and the frame is as it was.
      const [tab] = await Promise.all([context.waitForEvent("page", { timeout: 15000 }), frame.click("#out")]);
      await eventually(() => net.external.includes("https://evil.example/link"), "the new tab asking for the link");
      await tab.close();
      assert.deepEqual(await frame.evaluate(() => [location.href, document.body.dataset.alive, document.title]), ["about:srcdoc", "1", "Links"]);
      // To a heading further down: no tab, no navigation, the frame scrolls there.
      const tabs = context.pages().length;
      const asked = site.requests.length;
      await frame.click("#jump");
      await frame.waitForFunction(() => scrollY > 2500, null, { timeout: 10000 });
      const at = await frame.evaluate(() => Math.round(document.getElementById("torque").getBoundingClientRect().top));
      assert.ok(Math.abs(at) < 5, `the heading is ${at} px from the top`);
      // As in a tab of its own: the hash is the frame's (never the viewer's), hashchange fires, :target matches.
      await frame.waitForFunction(() => document.body.dataset.hash === "#torque", null, { timeout: 10000 });
      assert.deepEqual(await frame.evaluate(() => [location.href, document.querySelector(":target")?.id]), ["about:srcdoc#torque", "torque"]);
      assert.equal(new URL(page.url()).hash, "");
      // The same link again, after scrolling away: the hash does not change, and it still scrolls there.
      await frame.evaluate(() => document.getElementById("top").click());
      await frame.waitForFunction(() => scrollY === 0, null, { timeout: 10000 });
      await frame.evaluate(() => document.getElementById("jump").click());
      await frame.waitForFunction(() => scrollY > 2500, null, { timeout: 10000 });
      // An anchor named the old way, with an escaped name.
      await frame.evaluate(() => document.getElementById("named").click());
      await frame.waitForFunction(() => scrollY > 4000, null, { timeout: 10000 });
      // An image map's area and a link drawn in SVG are in-page links too.
      for (const press of [() => document.getElementById("area").click(), () => document.getElementById("svgrect").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))]) {
        await frame.evaluate(() => document.getElementById("top").click());
        await frame.waitForFunction(() => scrollY === 0, null, { timeout: 10000 });
        await frame.evaluate(press);
        await frame.waitForFunction(() => scrollY > 2500, null, { timeout: 10000 });
      }
      // A "javascript:" link with a click handler, as menus are often written: the handler runs, twice for
      // two clicks, and no tab opens (with the base alone Chrome opens an empty one each time).
      await frame.evaluate(() => document.getElementById("top").click());
      await frame.waitForFunction(() => scrollY === 0, null, { timeout: 10000 });
      await frame.click("#menu");
      await frame.click("#menu");
      await frame.waitForFunction(() => document.body.dataset.menu === "2", null, { timeout: 10000 });
      assert.equal(await frame.evaluate(() => document.getElementById("menu").target), "_self");
      assert.deepEqual(await frame.evaluate(() => [location.href.split("#")[0], document.body.dataset.alive, document.body.dataset.violation ?? null]), ["about:srcdoc", "1", null]);
      assert.equal(context.pages().length, tabs, "an in-page link opened a tab");
      assert.deepEqual(site.requests.slice(asked), [], "an in-page link asked the site for a page");
      assert.equal(new URL(page.url()).pathname, `/s/${links.links.id}`);
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("an old browser, a hidden tab and a prerendered page do not read the share, so none spends a one-view link", async () => {
      const fresh = async (init) => {
        const c = await browser.newContext();
        await c.addInitScript(init);
        const served = sharesApi(shares);
        const n = await standIn(c, site.url, { api: served.api });
        const p = await c.newPage();
        await p.goto(url("once"), { waitUntil: "load" });
        return { c, n, p, served };
      };
      // No DecompressionStream (Safari before 16.4, Firefox before 113): told so, nothing read.
      const old = await fresh(() => {
        delete window.DecompressionStream;
      });
      await old.p.waitForFunction(() => document.body.dataset.state === "old");
      assert.deepEqual(await old.p.evaluate(() => [document.getElementById("status-title").textContent, document.getElementById("status-text").textContent]), ["This browser is too old to open the page.", "Update it, or open the link in another browser. The link has not been used."]);
      assert.equal(old.n.calls.length, 0);
      await old.c.close();
      // A tab that is not being looked at waits (state "waiting" is the viewer saying so), then reads once shown.
      for (const [what, init] of [
        ["hidden", () => {
          let v = "hidden";
          Object.defineProperty(Document.prototype, "visibilityState", { get: () => v, configurable: true });
          window.__show = () => { v = "visible"; document.dispatchEvent(new Event("visibilitychange")); };
        }],
        ["prerendered", () => {
          let pre = true;
          Object.defineProperty(Document.prototype, "prerendering", { get: () => pre, configurable: true });
          window.__show = () => { pre = false; document.dispatchEvent(new Event("prerenderingchange")); };
        }],
      ]) {
        const v = await fresh(init);
        await v.p.waitForFunction(() => document.body.dataset.state === "waiting");
        assert.equal(await v.p.textContent("#status-title"), "Opening the shared page...", what);
        assert.equal(v.n.calls.length, 0, `a ${what} page read the share`);
        assert.equal(v.served.reads[links.once.id], undefined, what);
        // The key is already out of the address while it waits.
        assert.equal(new URL(v.p.url()).hash, "", what);
        await v.p.evaluate(() => window.__show());
        const frame = await sharedFrame(v.p);
        assert.equal(await frame.evaluate(() => document.querySelector("h1").textContent), "Hello", what);
        assert.equal(v.n.calls.length, 1, what);
        await v.c.close();
      }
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
      // The four refusals above each report a violation; wait for the reports themselves, not for a while.
      await frame.waitForFunction(() => window.results.violations.length >= 4, null, { timeout: 10000 });
      const seen = await frame.evaluate(() => window.results.violations);
      for (const want of ["script-src-elem https://evil.example/x.js", "img-src https://evil.example/pixel.png", "connect-src https://evil.example/data"]) assert.ok(seen.includes(want), `no violation "${want}" in ${JSON.stringify(seen)}`);
      assert.ok(seen.some((v) => v.startsWith("connect-src ") && v.endsWith("/robots.txt")), JSON.stringify(seen));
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
      // The refusal is reported to the viewer's own document (the policy is the embedder's): that report is
      // the sign the navigation was tried and stopped, and only then is "nothing was loaded" worth asserting.
      // Each try on a page of its own: in Chromium the first leaves no shared page to try the second from.
      await page.close();
      for (const [target, blocked] of [["navigateSelf", "https://evil.example"], ["navigateSite", site.url]]) {
        const v = await openShared("probe");
        const watch = await violations(v.page, v.frame);
        const sitePaths = site.requests.length;
        await v.frame.evaluate((k) => window.attempt[k](), target).catch(() => {});
        const reported = await eventually(async () => (await watch.read()).find((x) => /^(frame-src|child-src) /.test(x)), `a frame-src violation for ${target}`);
        assert.ok(reported.includes(blocked), reported);
        assert.ok(!net.external.some((u) => u.startsWith("https://evil.example/self")), "the frame loaded another site");
        assert.ok(!site.requests.slice(sitePaths).includes("/privacy"), "the frame loaded a page of this site");
        const now = await (await v.page.$("#page")).contentFrame();
        const where = await now.evaluate(() => location.href).catch(() => "gone");
        assert.ok(where === "about:srcdoc" || where.startsWith("chrome-error://"), where);
        assert.equal(new URL(v.page.url()).pathname, `/s/${links.probe.id}`);
        await v.page.close();
      }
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

    // What the notice says, in one string, to compare before and after a reload.
    const noticeOf = (page) => page.evaluate(() => [...document.querySelectorAll(".banner-lines > :not([hidden])")].map((e) => e.textContent).join(" | "));
    const heights = (page) => page.evaluate(() => ["banner", "page"].map((i) => document.getElementById(i).getBoundingClientRect().height));

    test("the notice can be closed: the page gets its room and stays as it was, and a reload shows the notice again", async () => {
      const { page, frame, errors } = await openShared("form");
      const said = await noticeOf(page);
      assert.ok(said.startsWith("Shared from Manualyst. Made by AI"), said);
      const button = page.getByRole("button", { name: "Close this notice", exact: true });
      const box = await button.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify(box));
      // Something half filled in, and a mark that only this very document has.
      await frame.fill('input[name="miles"]', "150");
      await frame.evaluate(() => { window.sameDocument = true; });
      const kept = await page.evaluate(() => { window.frameBefore = document.getElementById("page"); return [JSON.stringify(history.state), history.length, location.href]; });
      const before = await heights(page);
      await button.click();
      assert.equal(await page.isVisible("#banner"), false);
      const after = await heights(page);
      assert.equal(after[0], 0);
      assert.ok(Math.abs(after[1] - before[1] - before[0]) < 1.5, `the frame went from ${before[1]} to ${after[1]} px, under a notice of ${before[0]} px`);
      await eventually(() => page.evaluate(() => document.activeElement?.id === "page"), "the focus in the shared page, not nowhere");
      assert.deepEqual(await frame.evaluate(() => [window.sameDocument, document.querySelector('input[name="miles"]').value]), [true, "150"], "the shared page was loaded again");
      assert.ok(await page.evaluate(() => window.frameBefore === document.getElementById("page") && window.frameBefore.isConnected));
      assert.equal(reads[links.form.id], 1, "closing the notice read the share again");
      // Kept nowhere: the entry holds the key and nothing more.
      assert.deepEqual(await page.evaluate(() => [JSON.stringify(history.state), history.length, location.href]), kept);
      assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, ""]);
      await page.reload({ waitUntil: "load" });
      await sharedFrame(page);
      assert.ok(await page.isVisible("#banner"));
      assert.equal(await noticeOf(page), said);
      assert.ok(await button.isVisible());
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("the notice of a one-view link closes by keyboard: the page stays, the link is read once, and the next key goes to the page", async () => {
      const { page, frame } = await openShared("onceClose");
      assert.ok(await page.isVisible("#banner-once"));
      await frame.evaluate(() => { window.keys = []; addEventListener("keydown", (e) => window.keys.push(e.key)); });
      const button = page.getByRole("button", { name: "Close this notice", exact: true });
      // By Tab in Chrome: the button is the next stop after Report. Whether Tab stops at buttons in the others
      // depends on the browser and the system's settings, so there the test gives it the focus.
      if (engine.name === "chromium") {
        await page.locator("#report-link").focus();
        await page.keyboard.press("Tab");
      } else await button.focus();
      assert.equal(await page.evaluate(() => document.activeElement?.id), "banner-close");
      await page.keyboard.press("Enter");
      assert.equal(await page.isVisible("#banner"), false);
      // Firefox lets no focus into the frame while the key is handled (measured): it moves just after.
      await eventually(() => page.evaluate(() => document.activeElement?.id === "page"), "the focus in the shared page after a key");
      await page.keyboard.press("a");
      await eventually(async () => (await frame.evaluate(() => window.keys)).includes("a"), "the key pressed after closing, in the shared page");
      assert.equal(await frame.evaluate(() => document.querySelector("h1").textContent), "Hello");
      assert.equal((await statusOf(page)).state, "ok");
      assert.equal(reads[links.onceClose.id], 1);
      await page.close();
    });

    test("an older script beside this page shows no button, and an older page beside this script still opens", async () => {
      const script = async (page, change) => page.route("**/share/viewer.js", async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, body: change(await response.text()) });
      });
      const older = await context.newPage();
      // A script that does not know the button: the lines that name it are gone.
      await script(older, (js) => { const cut = js.replace(/\n  const close = [\s\S]*?\n  \}\n/, "\n"); assert.ok(!cut.includes("banner-close") && cut !== js); return cut; });
      await older.goto(url("small"));
      await sharedFrame(older);
      assert.ok(await older.isVisible("#banner"));
      assert.equal(await older.isVisible("#banner-close"), false, "a button that does nothing");
      await older.close();
      const markup = await context.newPage();
      await markup.route(`**/s/${links.small.id}`, async (route) => {
        const response = await route.fetch();
        const html = (await response.text()).replace(/<button[^>]*id="banner-close"[\s\S]*?<\/button>/, "");
        assert.ok(!html.includes(`id="banner-close"`));
        await route.fulfill({ response, body: html });
      });
      await markup.goto(url("small"));
      await sharedFrame(markup);
      assert.equal((await statusOf(markup)).state, "ok");
      await markup.close();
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
        // The error state is the viewer's last word (its code has no second read): one request was made.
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
      // The kit's contents list is in-page links: the last one scrolls to its section and the page stays.
      assert.deepEqual(await frame.evaluate(() => [...document.querySelectorAll("[data-mk-toc] a")].map((a) => a.getAttribute("href").charAt(0) + a.textContent)), ["#Front axle", "#Rear axle"]);
      await frame.evaluate(() => [...document.querySelectorAll("[data-mk-toc] a")].at(-1).click());
      await frame.waitForFunction(() => scrollY > 1500, null, { timeout: 10000 });
      assert.deepEqual(await frame.evaluate(() => [location.href, typeof MK]), ["about:srcdoc", "object"]);
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("the frame can open a popup to any address (allow-popups, as in the app): the known way out", async () => {
      const { page, frame } = await openShared("probe");
      const before = net.external.filter((u) => u === "https://evil.example/popup").length;
      await frame.evaluate(() => window.attempt.popup());
      await eventually(() => net.external.filter((u) => u === "https://evil.example/popup").length > before, "the popup's request");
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
      // The refusal's own report first (form-action in the frame, or frame-src in the viewer), then the absence.
      const watch = await violations(page, frame);
      await frame.click("#leave");
      const reported = await eventually(async () => (await watch.read()).find((v) => /^(form-action|frame-src|child-src) /.test(v)), "a violation for the form that posts elsewhere");
      assert.ok(reported.includes("https://evil.example"), reported);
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
      // What the page says it recorded first, so a browser that records nothing fails with its reason and not
      // as a download that never came (#206).
      const noRecorder = engine.name === "webkit" && process.platform === "linux";
      const offered = page.waitForEvent("download", { timeout: 20000 }).catch((e) => e);
      await frame.click("#record");
      const recorded = await eventually(() => frame.evaluate(() => (/^(recording)?$/.test(document.body.dataset.state ?? "") ? "" : document.body.dataset.state)), "the recorder stops", { timeout: 15000 });
      if (noRecorder) {
        // Playwright's WebKit for Linux has no MediaRecorder at all; Safari does, and WebKit on a Mac checks it.
        assert.equal(recorded, "no MediaRecorder");
        await page.close();
        return;
      }
      assert.match(recorded, /^recorded bytes/);
      const clip = await offered;
      assert.ok(!(clip instanceof Error), `recorded, but not offered: ${clip.message}`);
      assert.match(clip.suggestedFilename(), /^clip\.(webm|mp4)$/);
      await page.close();
    });

    test("the banner fits a phone and axe finds nothing in the viewer's own document", { skip: engine.name !== "chromium" && "axe runs once, in Chrome" }, async () => {
      const page = await context.newPage();
      await page.setViewportSize({ width: 320, height: 640 });
      // The shortest and the longest banner (a one-view link has a line more), each in the system's font and in a
      // wide one: the viewer loads no web font, so its lines are longer on Linux and Android than on a Mac (#206).
      for (const name of ["onceBanner", "small"]) {
        await page.goto(url(name));
        await sharedFrame(page);
        for (const font of [WIDE_FONT, ""]) {
          await page.evaluate((f) => (f ? document.documentElement.style.setProperty("--font-sans", f) : document.documentElement.style.removeProperty("--font-sans")), font);
          const fit = await page.evaluate(() => ({ extra: document.documentElement.scrollWidth - document.documentElement.clientWidth, frame: Math.round(document.getElementById("page").getBoundingClientRect().height), report: document.getElementById("report-link").getBoundingClientRect().height, box: document.getElementById("banner-close").getBoundingClientRect().toJSON(), reportBox: document.getElementById("report-link").getBoundingClientRect().toJSON(), width: innerWidth }));
          const where = `${name}, ${font ? "wide" : "system"} font, 320 x 640`;
          assert.equal(fit.extra, 0, `${where}: the viewer scrolls sideways`);
          assert.ok(fit.frame > 400, `${where}: the frame is only ${fit.frame} px tall`);
          assert.ok(fit.report >= 24, where);
          // The close button: a finger's size, last in the top row beside Report, at the right edge.
          assert.ok(fit.box.width >= 44 && fit.box.height >= 44, `${where}: ${JSON.stringify(fit.box)}`);
          assert.ok(fit.box.left >= fit.reportBox.right && Math.abs(fit.box.top - fit.reportBox.top) < 2 && fit.width - fit.box.right < 20, `${where}: ${JSON.stringify([fit.reportBox, fit.box])}`);
        }
      }
      await page.addScriptTag({ content: AXE });
      // The frame's content is the sharer's page, not the viewer's: axe stays in the top document.
      const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"], iframes: false })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`));
      assert.deepEqual(found, []);
      await page.close();
    });

    test("the viewer asked no other host for anything", () => {
      // The only requests to another host are the two the sandbox allows and their own tests ask for: the
      // popup (allow-popups) and the link opened in a new tab.
      const others = net.external.filter((u) => !["https://evil.example/popup", "https://evil.example/link"].includes(u));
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
