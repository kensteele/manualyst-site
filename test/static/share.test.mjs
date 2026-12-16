// share.test.mjs: the static side of the private-link pages (/s, /report, /signin) against the contract on
// #190 and its shared fixture. The fixture's bytes are pinned by sha256 (the app and the Worker pin the same
// file). In Node: the envelope code opens each of the fixture's vectors and gives each failing vector its
// state; a link that cannot open is settled without a request and a share is read exactly once; the site's
// error wording, the session's refresh rules, the Turnstile wrapper and the page helpers. On vercel.json and
// the built pages: the viewer's policy word for word, the other headers, the rewrite, the frame's sandbox, no
// script from anywhere else, robots and the sitemap; and the stand-in server the browser tests use reads
// vercel.json the way these checks assume. The browser side is test/browser/share.test.mjs and
// account.test.mjs.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT, prodEnv, runNode } from "../lib/build.mjs";
import { b64, engines, FIXTURE, FIXTURE_PATH, FIXTURE_SHA256, missingEngine, SAMPLE_ID, sealGzip, VIEWER_CSP } from "../lib/share.mjs";
import { headersFor, rewriteFor, sourceToRegExp, startSite } from "../lib/vercel-serve.mjs";
import { API_BASE, ApiError, call, errorFrom, errorText, MESSAGES, UNREACHABLE } from "../../public/share/api.js";
import { canOpen, EnvelopeError, fromBase64Url, ID_RE, KEY_RE, MAX_UNPACKED, openEnvelope } from "../../public/share/envelope.js";
import { BANNER, expiryText, fragmentKey, hideKey, linkParts, loadShare, PASS_ON, PRELUDE, STATES, whenShown, withPrelude } from "../../public/share/view.js";
import { currentAccount, deleteAccount, needsRefresh, SESSION_KEY, sessionStore, signOut } from "../../public/share/session.js";
import { CHECK_WAIT, mountTurnstile, TURNSTILE_SITEKEY, TURNSTILE_SRC } from "../../public/share/turnstile.js";
import { accountText, looksLikeEmail } from "../../public/share/signin.js";
import { MAX_DETAILS, REASONS, reportId } from "../../public/share/report.js";

const DIST = join(ROOT, "dist");
const SHARE = join(ROOT, "public", "share");
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const built = (path) => readFileSync(join(DIST, path), "utf8");
const header = (path, key) => headersFor(VERCEL, path).find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;
const small = FIXTURE.envelope.vectors[0];
const example = (name) => FIXTURE.api.examples.find((e) => e.name === name);

/** A fetch stand-in: `answer(url, init)` returns a Response (or throws); every call is recorded. */
function fakeFetch(answer) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, init });
    return answer(url, init);
  };
  return Object.assign(f, { calls });
}
const jsonResponse = (status, body, headers = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const errorResponse = (code, extra = {}, headers = {}) => {
  const e = FIXTURE.errors.find((x) => x.code === code);
  return jsonResponse(e.status, { error: e.code, message: e.message, ...extra }, headers);
};
function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), m };
}

describe("the shared fixture", () => {
  test("is byte for byte the contract's file", () => {
    assert.equal(createHash("sha256").update(readFileSync(FIXTURE_PATH)).digest("hex"), FIXTURE_SHA256);
    assert.equal(FIXTURE.contract, "share-contract-v1");
  });

  test("the site's constants are the fixture's", () => {
    assert.equal(API_BASE, FIXTURE.api.base);
    assert.equal(ID_RE.source, FIXTURE.link.idPattern);
    assert.equal(KEY_RE.source, FIXTURE.link.keyPattern);
    const frame = parse(built("s/index.html")).querySelector("iframe");
    assert.equal(frame.getAttribute("sandbox"), FIXTURE.sandbox);
  });
});

describe("the envelope, version 1", () => {
  for (const v of FIXTURE.envelope.vectors)
    test(`the "${v.name}" vector opens to its page`, async () => {
      const want = JSON.parse(v.plaintextJson);
      assert.deepEqual(await openEnvelope(b64(v.envelopeBase64), v.key), { name: want.name, html: want.html });
      // And the other way round, so the helper that seals the tests' own pages is the contract's encryption.
      assert.equal(Buffer.from(await sealGzip(b64(v.gzipBase64), v.key, Buffer.from(v.ivHex, "hex"))).toString("base64"), v.envelopeBase64);
    });

  for (const v of FIXTURE.envelope.failing)
    test(`the "${v.name}" vector is refused as ${v.expect}`, async () => {
      await assert.rejects(openEnvelope(b64(v.envelopeBase64), v.key), (e) => e instanceof EnvelopeError && e.state === v.expect);
    });

  test("contents that unpack past the cap are refused, and contents just under it open", async () => {
    const { gzipSync } = await import("node:zlib");
    const iv = Buffer.from(small.ivHex, "hex");
    const page = (bytes) => {
      const shell = JSON.stringify({ v: 1, type: "text/html", name: "big.html", html: "" });
      return shell.replace('"html":""', `"html":"${"a".repeat(bytes - Buffer.byteLength(shell))}"`);
    };
    // Tens of megabytes of one letter are a few kilobytes of gzip: the size on the wire says nothing.
    const over = gzipSync(page(MAX_UNPACKED + 1));
    assert.ok(over.length < 100_000, `the packed test page is ${over.length} bytes`);
    await assert.rejects(openEnvelope(await sealGzip(over, small.key, iv), small.key), (e) => e instanceof EnvelopeError && e.state === "incomplete");
    const under = await openEnvelope(await sealGzip(gzipSync(page(MAX_UNPACKED)), small.key, iv), small.key);
    assert.equal(under.html.length, MAX_UNPACKED - Buffer.byteLength(JSON.stringify({ v: 1, type: "text/html", name: "big.html", html: "" })));
    assert.equal(MAX_UNPACKED, 32 * 1024 * 1024);
  });

  test("no key, a short key, an empty body and contents of another version are refused", async () => {
    const env = b64(small.envelopeBase64);
    for (const key of [null, "", small.key.slice(1), small.key + "A", small.key.replace(/.$/, "+")]) await assert.rejects(openEnvelope(env, key), (e) => e.state === "incomplete");
    await assert.rejects(openEnvelope(new Uint8Array(0), small.key), (e) => e.state === "incomplete");
    await assert.rejects(openEnvelope(new Uint8Array([0, ...env.subarray(1)]), small.key), (e) => e.state === "newer");
    const { gzipSync } = await import("node:zlib");
    const iv = Buffer.from(small.ivHex, "hex");
    const later = await sealGzip(gzipSync(JSON.stringify({ v: 2, type: "text/html", name: "x", html: "<p>x</p>" })), small.key, iv);
    await assert.rejects(openEnvelope(later, small.key), (e) => e.state === "newer");
    const notGzip = await sealGzip(Buffer.from("plain"), small.key, iv);
    await assert.rejects(openEnvelope(notGzip, small.key), (e) => e.state === "incomplete");
    const noHtml = await sealGzip(gzipSync(JSON.stringify({ v: 1, type: "text/html", name: "x" })), small.key, iv);
    await assert.rejects(openEnvelope(noHtml, small.key), (e) => e.state === "incomplete");
  });

  test("base64url decodes without padding and refuses anything else", () => {
    assert.deepEqual([...fromBase64Url("_-8")], [255, 239]);
    for (const bad of ["a+b", "a/b", "ab=", "a", 5]) assert.throws(() => fromBase64Url(bad));
  });
});

describe("what the viewer decides", () => {
  const link = new URL(FIXTURE.link.example);
  const envelopeResponse = (headers = {}) => new Response(b64(small.envelopeBase64), { status: 200, headers: { "x-share-expires-at": "2026-12-17T00:00:00Z", "x-share-once": "0", ...headers } });

  test("the id comes from the path and the key from the fragment's k", () => {
    assert.deepEqual(linkParts(link), { id: SAMPLE_ID, key: small.key, fromAddress: true });
    assert.deepEqual(linkParts({ pathname: `/s/${SAMPLE_ID}/`, hash: `#x=1&k=${small.key}` }), { id: SAMPLE_ID, key: small.key, fromAddress: true });
    assert.deepEqual(linkParts({ pathname: "/s", hash: "" }), { id: null, key: null, fromAddress: false });
    assert.deepEqual(linkParts({ pathname: "/s/short", hash: `#k=${small.key}` }), { id: null, key: small.key, fromAddress: true });
    assert.deepEqual(linkParts({ pathname: `/s/${SAMPLE_ID}/more`, hash: "" }), { id: null, key: null, fromAddress: false });
    assert.deepEqual(linkParts({ pathname: `/s/${SAMPLE_ID}`, hash: `#${small.key}` }), { id: SAMPLE_ID, key: null, fromAddress: false });
  });

  test("the key is moved out of the address into the tab's history entry, and found there after a reload", () => {
    const seen = [];
    const win = { location: { pathname: `/s/${SAMPLE_ID}`, search: "?x=1" }, history: { replaceState: (...a) => seen.push(a) } };
    hideKey(small.key, win);
    // One replaceState: the key as the entry's state, and an address with no fragment at all.
    assert.deepEqual(seen, [[{ k: small.key }, "", `/s/${SAMPLE_ID}?x=1`]]);
    // Only `k` leaves the fragment: other parameters, which the contract allows later, stay where they are.
    const kept = [];
    hideKey(small.key, { location: { pathname: `/s/${SAMPLE_ID}`, search: "", hash: `#a=1&k=${small.key}&b=two` }, history: { replaceState: (...a) => kept.push(a) } });
    assert.deepEqual(kept, [[{ k: small.key }, "", `/s/${SAMPLE_ID}#a=1&b=two`]]);
    // A pasted "k" that is no key is taken out too, and the entry keeps the key it had.
    const junk = [];
    hideKey(null, { location: { pathname: `/s/${SAMPLE_ID}`, search: "", hash: "#k=nonsense" }, history: { state: { k: small.key }, replaceState: (...a) => junk.push(a) } });
    assert.deepEqual(junk, [[{ k: small.key }, "", `/s/${SAMPLE_ID}`]]);
    assert.deepEqual(fragmentKey(`#k=${small.key}`), { has: true, key: small.key, rest: "" });
    assert.deepEqual(fragmentKey(`#x=1&k=${small.key}`), { has: true, key: small.key, rest: "x=1" });
    assert.deepEqual(fragmentKey("#k=short"), { has: true, key: null, rest: "" });
    assert.deepEqual(fragmentKey("#k="), { has: true, key: null, rest: "" });
    assert.deepEqual(fragmentKey("#x=1"), { has: false, key: null, rest: "x=1" });
    assert.deepEqual(fragmentKey(""), { has: false, key: null, rest: "" });
    assert.deepEqual(fragmentKey(undefined), { has: false, key: null, rest: "" });
    assert.equal(PASS_ON, "To pass this page on, send the original link: this tab's address no longer holds the key.");
    const bare = { pathname: `/s/${SAMPLE_ID}`, hash: "" };
    assert.deepEqual(linkParts(bare, { k: small.key }), { id: SAMPLE_ID, key: small.key, fromAddress: false });
    // Only a key's shape is taken from the entry; anything else there is no key.
    for (const state of [null, undefined, "k", { k: 5 }, { k: "short" }, { key: small.key }]) assert.equal(linkParts(bare, state).key, null);
    // A key in the address wins over an older entry's.
    assert.equal(linkParts({ ...bare, hash: `#k=${small.key}` }, { k: "x".repeat(43) }).key, small.key);
  });

  test("the page gets the prelude after its doctype: links open a new tab and in-page links scroll", () => {
    // Pinned: a change to what is added to every shared page is a change to read twice.
    assert.equal(
      PRELUDE,
      '<base target="_blank"><script>document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href],area[href]");if(!a||e.defaultPrevented)return;var h=a.getAttribute("href");if(/^\\s*javascript:/i.test(h)){a.setAttribute("target","_self");return}if(h.charAt(0)!=="#")return;e.preventDefault();if(h==="#"){scrollTo(0,0);return}if(location.hash!==h){location.hash=h;return}var id=h.slice(1);try{id=decodeURIComponent(id)}catch(x){}var t=document.getElementById(id)||document.getElementsByName(id)[0];if(t)t.scrollIntoView()});document.currentScript.remove()</script>',
    );
    // No href on the base: base-uri 'none' would refuse one, and the browsers' tests show this one passes.
    assert.doesNotMatch(PRELUDE, /<base[^>]*href/);
    assert.equal(withPrelude("<!DOCTYPE html><html><p>x</p></html>"), `<!DOCTYPE html>${PRELUDE}<html><p>x</p></html>`);
    assert.equal(withPrelude("﻿ \n<!-- made by x -->\n<!doctype html>\n<p>x</p>"), `﻿ \n<!-- made by x -->\n<!doctype html>${PRELUDE}\n<p>x</p>`);
    // No doctype: the page is in quirks mode either way, so the prelude goes first.
    assert.equal(withPrelude("<p>x</p><!doctype html>"), `${PRELUDE}<p>x</p><!doctype html>`);
    assert.equal(withPrelude(""), PRELUDE);
  });

  test("a browser that cannot open a page is told so before anything is read", async () => {
    assert.equal(canOpen(), true, "this Node has WebCrypto and DecompressionStream");
    const full = { DecompressionStream: function () {}, crypto: { subtle: { decrypt() {} } } };
    assert.equal(canOpen(full), true);
    for (const env of [{}, { ...full, DecompressionStream: undefined }, { ...full, crypto: undefined }, { ...full, crypto: {} }, { ...full, crypto: { subtle: {} } }]) {
      assert.equal(canOpen(env), false);
      const f = fakeFetch(() => envelopeResponse({ "x-share-once": "1" }));
      assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: f, env }), { state: "old" });
      assert.equal(f.calls.length, 0, "an old browser spent the share");
    }
    assert.equal(`${STATES.old.title} ${STATES.old.text}`, "This browser is too old to open the page. Update it, or open the link in another browser. The link has not been used.");
  });

  test("the share is not read until the page is shown: not while prerendered, not while hidden", async () => {
    const doc = (over) => {
      const listeners = new Map();
      return {
        prerendering: false,
        visibilityState: "visible",
        ...over,
        addEventListener: (type, fn) => listeners.set(type, fn),
        removeEventListener: (type, fn) => listeners.get(type) === fn && listeners.delete(type),
        fire: (type) => listeners.get(type)?.(),
        listeners,
      };
    };
    const settled = async (p) => Promise.race([p.then(() => true), new Promise((r) => setTimeout(() => r(false), 20))]);
    const shown = doc({});
    assert.equal(await settled(whenShown(shown)), true);
    assert.equal(shown.listeners.size, 0, "a shown page needs no listener");
    const hidden = doc({ visibilityState: "hidden" });
    const waitHidden = whenShown(hidden);
    assert.equal(await settled(waitHidden), false);
    hidden.fire("visibilitychange");
    assert.equal(await settled(waitHidden), false, "an event while still hidden is not being shown");
    hidden.visibilityState = "visible";
    hidden.fire("visibilitychange");
    assert.equal(await settled(waitHidden), true);
    assert.equal(hidden.listeners.size, 0, "the listeners are removed once shown");
    // A prerendered page reports "hidden" too in browsers; both are checked so neither alone can let it through.
    const pre = doc({ prerendering: true, visibilityState: "visible" });
    const waitPre = whenShown(pre);
    assert.equal(await settled(waitPre), false);
    pre.prerendering = false;
    pre.fire("prerenderingchange");
    assert.equal(await settled(waitPre), true);
  });

  test("a share is read once, from the service's address, with no cookies and no referrer", async () => {
    const f = fakeFetch(() => envelopeResponse());
    const r = await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: f });
    assert.equal(r.state, "ok");
    assert.equal(r.html, withPrelude(JSON.parse(small.plaintextJson).html));
    assert.ok(r.html.startsWith(`<!DOCTYPE html>${PRELUDE}<html>`));
    assert.equal(r.expires, "2026-12-17T00:00:00Z");
    assert.equal(r.once, false);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].url, `${FIXTURE.api.base}/shares/${SAMPLE_ID}`);
    assert.deepEqual(f.calls[0].init, { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
  });

  test("a link without an id or a key is settled without a request, so it cannot spend a one-view share", async () => {
    const f = fakeFetch(() => envelopeResponse());
    assert.deepEqual(await loadShare({ id: null, key: small.key, fetchImpl: f }), { state: "gone" });
    assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: null, fetchImpl: f }), { state: "incomplete" });
    assert.equal(f.calls.length, 0);
  });

  test("gone, a wrong key, a newer envelope, a one-view share and a broken transfer each get their state", async () => {
    assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: fakeFetch(() => errorResponse("gone")) }), { state: "gone" });
    const wrong = FIXTURE.envelope.failing.find((v) => v.name === "wrong-key");
    assert.equal((await loadShare({ id: SAMPLE_ID, key: wrong.key, fetchImpl: fakeFetch(() => envelopeResponse()) })).state, "incomplete");
    const newer = FIXTURE.envelope.failing.find((v) => v.name === "newer-version");
    assert.equal((await loadShare({ id: SAMPLE_ID, key: newer.key, fetchImpl: fakeFetch(() => new Response(b64(newer.envelopeBase64), { status: 200 })) })).state, "newer");
    const once = await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: fakeFetch(() => envelopeResponse({ "x-share-once": "1", "x-share-expires-at": "never" })) });
    assert.deepEqual([once.state, once.once, once.expires], ["ok", true, "never"]);
    const broken = (onceHeader) => ({ ok: true, status: 200, headers: new Headers({ "x-share-once": onceHeader }), arrayBuffer: () => Promise.reject(new TypeError("network")) });
    assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: fakeFetch(() => broken("1")) }), { state: "broken" });
    assert.equal((await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: fakeFetch(() => broken("0")) })).state, "error");
  });

  test("no answer, a server error and a limit are the error state with the contract's wording, never a second try", async () => {
    const down = fakeFetch(() => {
      throw new TypeError("failed to fetch");
    });
    assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: down }), { state: "error", detail: UNREACHABLE });
    assert.equal(down.calls.length, 1);
    assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: fakeFetch(() => errorResponse("server_error")) }), { state: "error", detail: "Something went wrong." });
    assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: fakeFetch(() => errorResponse("rate_limited", { retryAfter: 120 })) }), { state: "error", detail: "Too many tries. Try again in 2 minutes." });
    // The Worker refuses a read that is not from this site (403 forbidden): said plainly, never shown as gone.
    assert.deepEqual(await loadShare({ id: SAMPLE_ID, key: small.key, fetchImpl: fakeFetch(() => errorResponse("forbidden")) }), { state: "error", detail: "Not allowed." });
  });

  test("the states and the banner say what the contract says", () => {
    assert.equal(STATES.gone.title, FIXTURE.errors.find((e) => e.code === "gone").message);
    assert.equal(`${STATES.incomplete.title} ${STATES.incomplete.text}`, "This link is incomplete. Ask for the whole link.");
    assert.equal(STATES.newer.title, "This link was made by a newer Manualyst.");
    assert.equal(BANNER, "Shared from Manualyst. Made by AI from the owner's documents; check the cited pages.");
    // The zone is named, so the date is the same on every machine; without one it is the reader's own date.
    assert.equal(expiryText("2026-12-17T00:00:00Z", "en-US", "UTC"), "This link expires on December 17, 2026.");
    assert.equal(expiryText("2026-12-17T00:00:00Z", "en-US", "America/Los_Angeles"), "This link expires on December 16, 2026.");
    assert.equal(expiryText("2026-12-17T00:00:00Z", "en-US"), `This link expires on ${new Date("2026-12-17T00:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.`);
    assert.equal(expiryText("never"), "This link does not expire.");
    assert.equal(expiryText(null), "");
    assert.equal(expiryText("soon"), "");
  });
});

describe("the service's errors, as the site says them", () => {
  test("every code of the contract has the contract's sentence", () => {
    for (const e of FIXTURE.errors) {
      const text = errorText(new ApiError(e.code, { status: e.status, message: e.message }));
      assert.equal(text, e.message, e.code);
      if (e.code !== "bad_request") assert.equal(MESSAGES[e.code], e.message, e.code);
    }
    assert.equal(Object.keys(MESSAGES).length, FIXTURE.errors.length - 1);
  });

  test("a limit names its minutes, an unknown code or no answer has a plain sentence, and a bad request shows the service's own", async () => {
    assert.equal(errorText(new ApiError("rate_limited", { retryAfter: 61 })), "Too many tries. Try again in 2 minutes.");
    assert.equal(errorText(new ApiError("rate_limited", { retryAfter: 30 })), "Too many tries. Try again in 1 minute.");
    assert.equal(errorText(new ApiError("unreachable")), UNREACHABLE);
    assert.equal(errorText(new Error("x")), "Something went wrong.");
    assert.equal(errorText(new ApiError("bad_request", { message: "The code must be 6 digits." })), "The code must be 6 digits.");
    const odd = await errorFrom(jsonResponse(418, { error: "constructor", message: "<b>hi</b>" }));
    assert.equal(odd.code, "server_error");
    assert.equal(errorText(odd), "Something went wrong.");
    assert.equal((await errorFrom(new Response("not json", { status: 404 }))).code, "gone");
    assert.equal((await errorFrom(errorResponse("rate_limited", {}, { "retry-after": "90" }))).retryAfter, 90);
  });

  test("a call sends JSON and the bearer token to the service only, with no cookies and no referrer", async () => {
    const f = fakeFetch(() => jsonResponse(200, example("account.get").response));
    assert.deepEqual(await call("GET", "/account", { token: "t0", fetchImpl: f }), example("account.get").response);
    assert.equal(f.calls[0].url, `${FIXTURE.api.base}/account`);
    assert.deepEqual(f.calls[0].init, { method: "GET", headers: { authorization: "Bearer t0" }, body: undefined, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
    const p = fakeFetch(() => jsonResponse(202, { sent: true }));
    await call("POST", "/auth/code", { body: { email: "a" }, fetchImpl: p });
    assert.deepEqual(p.calls[0].init.headers, { "content-type": "application/json" });
    // Only the headers the Worker's CORS allows are ever sent.
    for (const c of [...f.calls, ...p.calls]) for (const h of Object.keys(c.init.headers)) assert.ok(FIXTURE.api.allowedRequestHeaders.includes(h), h);
    assert.equal(await call("POST", "/auth/logout", { token: "t0", fetchImpl: fakeFetch(() => new Response(null, { status: 204 })) }), null);
    await assert.rejects(call("GET", "/account", { fetchImpl: fakeFetch(() => errorResponse("unauthorized")) }), (e) => e.code === "unauthorized" && e.status === 401);
    await assert.rejects(call("GET", "/account", { fetchImpl: fakeFetch(() => Promise.reject(new TypeError("x"))) }), (e) => e.code === "unreachable");
  });
});

describe("the session", () => {
  const session = (over = {}) => ({ accessToken: "a1", refreshToken: "r1", expiresAt: 2_000_000_000, ...over });
  const account = example("account.get").response;
  const fresh = { session: { accessToken: "a2", refreshToken: "r2", expiresAt: 2_000_003_600 } };
  const routes = (map) =>
    fakeFetch((url, init) => {
      const key = `${init.method} ${url.slice(FIXTURE.api.base.length)}`;
      const next = Array.isArray(map[key]) ? map[key].shift() : map[key];
      if (!next) throw new Error(`unexpected call ${key}`);
      return typeof next === "function" ? next(init) : next;
    });

  test("is kept as the three fields under one key, and a broken value reads as signed out", () => {
    const storage = fakeStorage();
    const store = sessionStore(storage);
    assert.equal(store.load(), null);
    store.save({ ...session(), email: "extra" });
    assert.deepEqual(JSON.parse(storage.m.get(SESSION_KEY)), session());
    assert.deepEqual(store.load(), session());
    storage.setItem(SESSION_KEY, "{not json");
    assert.equal(store.load(), null);
    storage.setItem(SESSION_KEY, JSON.stringify({ accessToken: "a" }));
    assert.equal(store.load(), null);
    assert.throws(() => store.save({ accessToken: "a" }));
    store.clear();
    assert.equal(storage.m.size, 0);
  });

  test("is refreshed when less than five minutes are left", async () => {
    assert.equal(needsRefresh(session(), 2_000_000_000 - 301), false);
    assert.equal(needsRefresh(session(), 2_000_000_000 - 299), true);
    const store = sessionStore(fakeStorage());
    store.save(session());
    const f = routes({ "POST /auth/refresh": jsonResponse(200, fresh), "GET /account": (init) => (assert.equal(init.headers.authorization, "Bearer a2"), jsonResponse(200, account)) });
    assert.deepEqual(await currentAccount({ store, fetchImpl: f, now: 2_000_000_000 - 60 }), account);
    assert.deepEqual(JSON.parse(f.calls[0].init.body), { refreshToken: "r1" });
    assert.deepEqual(store.load(), fresh.session);
  });

  test("a 401 is answered by one refresh and one more try; a second 401 signs out", async () => {
    const store = sessionStore(fakeStorage());
    store.save(session());
    const ok = routes({ "GET /account": [errorResponse("unauthorized"), jsonResponse(200, account)], "POST /auth/refresh": jsonResponse(200, fresh) });
    assert.deepEqual(await currentAccount({ store, fetchImpl: ok, now: 1_000 }), account);
    assert.deepEqual(ok.calls.map((c) => c.url.slice(FIXTURE.api.base.length)), ["/account", "/auth/refresh", "/account"]);
    store.save(session());
    const out = routes({ "GET /account": [errorResponse("unauthorized"), errorResponse("unauthorized")], "POST /auth/refresh": jsonResponse(200, fresh) });
    assert.equal(await currentAccount({ store, fetchImpl: out, now: 1_000 }), null);
    assert.equal(store.load(), null);
    assert.equal(out.calls.length, 3);
    store.save(session());
    const dead = routes({ "GET /account": errorResponse("unauthorized"), "POST /auth/refresh": errorResponse("unauthorized") });
    assert.equal(await currentAccount({ store, fetchImpl: dead, now: 1_000 }), null);
    assert.equal(store.load(), null);
  });

  test("the service being down keeps the session; no session makes no call", async () => {
    const store = sessionStore(fakeStorage());
    assert.equal(await currentAccount({ store, fetchImpl: routes({}) }), null);
    store.save(session());
    await assert.rejects(currentAccount({ store, fetchImpl: routes({ "GET /account": errorResponse("upstream_error") }), now: 1_000 }), (e) => e.code === "upstream_error");
    assert.deepEqual(store.load(), session());
    // A refresh the service limits (429 with retryAfter) is a wait, not a sign-out.
    const limited = routes({ "POST /auth/refresh": errorResponse("rate_limited", { retryAfter: 240 }) });
    await assert.rejects(currentAccount({ store, fetchImpl: limited, now: 2_000_000_000 - 60 }), (e) => e.code === "rate_limited" && errorText(e) === "Too many tries. Try again in 4 minutes.");
    assert.deepEqual(store.load(), session());
  });

  test("signing out revokes at the service and deletes the local copy whatever it answers", async () => {
    const store = sessionStore(fakeStorage());
    store.save(session());
    const f = routes({ "POST /auth/logout": (init) => (assert.equal(init.headers.authorization, "Bearer a1"), new Response(null, { status: 204 })) });
    await signOut({ store, fetchImpl: f });
    assert.equal(store.load(), null);
    assert.equal(f.calls.length, 1);
    store.save(session());
    await signOut({ store, fetchImpl: routes({ "POST /auth/logout": errorResponse("server_error") }), now: 1_000 });
    assert.equal(store.load(), null);
    await signOut({ store, fetchImpl: routes({}) });
  });

  test("signing out with a token that is over refreshes first, then revokes with the new token", async () => {
    const store = sessionStore(fakeStorage());
    store.save(session());
    const f = routes({
      "POST /auth/refresh": (init) => (assert.deepEqual(JSON.parse(init.body), { refreshToken: "r1" }), jsonResponse(200, fresh)),
      "POST /auth/logout": (init) => (assert.equal(init.headers.authorization, "Bearer a2"), new Response(null, { status: 204 })),
    });
    // Past the token's end: the service would answer the old token's logout with 401 and revoke nothing.
    await signOut({ store, fetchImpl: f, now: 2_000_000_000 + 10 });
    assert.deepEqual(f.calls.map((c) => c.url.slice(FIXTURE.api.base.length)), ["/auth/refresh", "/auth/logout"]);
    assert.equal(store.load(), null);
    // A token with time left is not refreshed.
    store.save(session());
    const plain = routes({ "POST /auth/logout": new Response(null, { status: 204 }) });
    await signOut({ store, fetchImpl: plain, now: 1_000 });
    assert.deepEqual(plain.calls.map((c) => c.url.slice(FIXTURE.api.base.length)), ["/auth/logout"]);
    // A refresh that fails still signs the tab out, and nothing more is asked.
    store.save(session());
    const dead = routes({ "POST /auth/refresh": errorResponse("unauthorized") });
    await signOut({ store, fetchImpl: dead, now: 2_000_000_000 + 10 });
    assert.equal(dead.calls.length, 1);
    assert.equal(store.load(), null);
    // A token with time left that the service refuses all the same: one refresh, one more logout, no third.
    store.save(session());
    const early = routes({
      "POST /auth/logout": [errorResponse("unauthorized"), (init) => (assert.equal(init.headers.authorization, "Bearer a2"), new Response(null, { status: 204 }))],
      "POST /auth/refresh": jsonResponse(200, fresh),
    });
    await signOut({ store, fetchImpl: early, now: 1_000 });
    assert.deepEqual(early.calls.map((c) => c.url.slice(FIXTURE.api.base.length)), ["/auth/logout", "/auth/refresh", "/auth/logout"]);
    assert.equal(store.load(), null);
    store.save(session());
    const twice = routes({ "POST /auth/logout": [errorResponse("unauthorized"), errorResponse("unauthorized")], "POST /auth/refresh": jsonResponse(200, fresh) });
    await signOut({ store, fetchImpl: twice, now: 1_000 });
    assert.equal(twice.calls.length, 3);
    assert.equal(store.load(), null);
    // Any other refusal of the logout is not retried.
    store.save(session());
    const down = routes({ "POST /auth/logout": errorResponse("upstream_error") });
    await signOut({ store, fetchImpl: down, now: 1_000 });
    assert.equal(down.calls.length, 1);
  });

  test("deleting the account sends DELETE with X-Confirm: delete, and the session goes only when the service deleted it", async () => {
    const want = example("account.delete");
    assert.deepEqual([want.method, want.path, want.headers], ["DELETE", "/v1/account", { "X-Confirm": "delete" }]);
    const store = sessionStore(fakeStorage());
    store.save(session());
    const ok = routes({ "DELETE /account": (init) => (assert.deepEqual(init.headers, { "x-confirm": "delete", authorization: "Bearer a1" }), new Response(null, { status: want.status })) });
    assert.equal(await deleteAccount({ store, fetchImpl: ok, now: 1_000 }), true);
    assert.equal(store.load(), null);
    assert.equal(ok.calls[0].init.body, undefined);
    // Not deleted: the error reaches the page and the session stays, so the person can try again.
    for (const code of ["upstream_error", "server_error", "rate_limited"]) {
      store.save(session());
      await assert.rejects(deleteAccount({ store, fetchImpl: routes({ "DELETE /account": errorResponse(code) }), now: 1_000 }), (e) => e.code === code);
      assert.deepEqual(store.load(), session());
    }
    // A token that is over is refreshed first; a session the service no longer takes is no account to delete.
    store.save(session());
    const late = routes({ "POST /auth/refresh": jsonResponse(200, fresh), "DELETE /account": (init) => (assert.equal(init.headers.authorization, "Bearer a2"), new Response(null, { status: 204 })) });
    assert.equal(await deleteAccount({ store, fetchImpl: late, now: 2_000_000_000 + 10 }), true);
    assert.deepEqual(late.calls.map((c) => `${c.init.method} ${c.url.slice(FIXTURE.api.base.length)}`), ["POST /auth/refresh", "DELETE /account"]);
    store.save(session());
    const gone = routes({ "DELETE /account": errorResponse("unauthorized"), "POST /auth/refresh": errorResponse("unauthorized") });
    assert.equal(await deleteAccount({ store, fetchImpl: gone, now: 1_000 }), false);
    assert.equal(store.load(), null);
    assert.equal(await deleteAccount({ store, fetchImpl: routes({}) }), false);
  });
});

describe("the forms' helpers", () => {
  test("Turnstile renders with the site's key and the form's action, hands over its token, and resets", async () => {
    // The live widget's public site key for manualyst.com and www; never one of Cloudflare's test keys.
    assert.equal(TURNSTILE_SITEKEY, "0x4AAAAAAGqTl2Ku0HISsiyA");
    assert.doesNotMatch(TURNSTILE_SITEKEY, /^[123]x0{20}/);
    assert.equal(CHECK_WAIT, "Wait for the check to finish, then try again.");
    // The messages' source is spaced as the rest of the file is (a formatter would otherwise rewrite the line).
    assert.doesNotMatch(readFileSync(join(SHARE, "turnstile.js"), "utf8"), /=["']/);
    assert.equal(TURNSTILE_SRC, "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit");
    const seen = [];
    let opts;
    const win = { turnstile: { render: (el, o) => ((opts = o), seen.push(["render", el, o.sitekey, o.action]), "w1"), reset: (id) => seen.push(["reset", id]) } };
    const changes = [];
    const check = await mountTurnstile("el", { action: "report", onChange: (t) => changes.push(t), win });
    assert.equal(check.ok, true);
    assert.equal(check.token(), "");
    opts.callback("tok");
    assert.equal(check.token(), "tok");
    opts["expired-callback"]();
    assert.equal(check.token(), "");
    opts.callback("tok2");
    check.reset();
    assert.equal(check.token(), "");
    assert.deepEqual(seen, [["render", "el", TURNSTILE_SITEKEY, "report"], ["reset", "w1"]]);
    assert.deepEqual(changes, ["tok", "", "tok2", ""]);
    const none = await mountTurnstile("el", { action: "report", win: {}, tries: 2 });
    assert.deepEqual([none.ok, none.token()], [false, ""]);
  });

  test("the account's state reads as the contract's table", () => {
    const a = example("account.get").response;
    const line = `Signed in as ${a.email}.`;
    assert.deepEqual(accountText(a), { line, detail: "This account can share pages from the Manualyst app." });
    assert.deepEqual(accountText(example("account.get.pending").response), { line, detail: "Your account is waiting for approval." });
    assert.deepEqual(accountText({ ...a, status: "pending", mode: "open", canShare: true }).detail, "This account can share pages from the Manualyst app.");
    assert.deepEqual(accountText({ ...a, status: "suspended", canShare: false }).detail, "Sharing is paused for this account.");
    assert.deepEqual(accountText({ ...a, status: "banned", canShare: false }).detail, "This account can no longer share.");
    assert.ok(looksLikeEmail(a.email));
    for (const bad of ["", "a", "a@b", "a b@c.d", "@c.d"]) assert.equal(looksLikeEmail(bad), false, bad);
  });

  test("the report takes the contract's reasons and an id from the fragment", () => {
    assert.deepEqual(REASONS, ["illegal", "abuse", "malware", "personal", "other"]);
    assert.equal(MAX_DETAILS, 500);
    assert.ok(REASONS.includes(example("reports.create").body.reason));
    assert.equal(reportId(`#${SAMPLE_ID}`), SAMPLE_ID);
    for (const bad of ["", "#", "#short", `#${SAMPLE_ID}x`, `#k=${SAMPLE_ID}`]) assert.equal(reportId(bad), null, bad);
    const html = parse(built("report/index.html"));
    assert.deepEqual(html.querySelectorAll('input[name="reason"]').map((i) => i.getAttribute("value")), REASONS);
    assert.equal(html.querySelector("textarea").getAttribute("maxlength"), String(MAX_DETAILS));
  });
});

describe("vercel.json", () => {
  test("the viewer's policy and headers are the contract's, on /s and every /s/<id>", () => {
    for (const path of ["/s", `/s/${SAMPLE_ID}`, "/s/anything/at/all"]) {
      assert.equal(header(path, "Content-Security-Policy"), VIEWER_CSP, path);
      assert.equal(header(path, "Referrer-Policy"), "no-referrer", path);
      assert.equal(header(path, "X-Robots-Tag"), "noindex, nofollow, noarchive", path);
      assert.equal(header(path, "X-Content-Type-Options"), "nosniff", path);
      assert.equal(header(path, "Cross-Origin-Opener-Policy"), "same-origin", path);
    }
  });

  test("the Report and sign-in pages allow their own scripts, Turnstile and the service, and nothing inline", () => {
    // The built files' own paths too: a static host serves /report/index.html as well as /report. The
    // owner's page (#203) has the sign-in parts and gets the same policy and headers, word for word.
    for (const path of ["/report", "/signin", "/admin", "/report/index.html", "/signin/index.html", "/admin/index.html"]) {
      const csp = Object.fromEntries(header(path, "Content-Security-Policy").split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1).join(" ")]));
      assert.deepEqual(csp, {
        "default-src": "'none'",
        "script-src": "'self' https://challenges.cloudflare.com",
        "frame-src": "https://challenges.cloudflare.com",
        // 'self' for the site's own stylesheet in /_astro/ (Astro serves the shared styles as a file since 14
        // December 2026, the Semrush checklist's P2-2); nothing else of the site serves a user's file.
        "style-src": "'self' 'unsafe-inline'",
        "img-src": "'self'",
        "connect-src": "https://api.manualyst.com",
        "form-action": "'none'",
        "base-uri": "'none'",
        "object-src": "'none'",
        "frame-ancestors": "'none'",
      });
      // The origin alone, for Turnstile's frame; the viewer sends none.
      assert.equal(header(path, "Referrer-Policy"), "strict-origin");
      assert.equal(header(path, "X-Robots-Tag"), "noindex, nofollow, noarchive");
      assert.equal(header(path, "X-Content-Type-Options"), "nosniff");
      assert.equal(header(path, "Cross-Origin-Opener-Policy"), "same-origin");
    }
  });

  test("no path gets one header from two entries with different values, so the order of entries cannot matter", () => {
    const paths = ["/", "/s", "/s/", `/s/${SAMPLE_ID}`, "/s/a/b", "/s/index.html", "/report", "/signin", "/report/index.html", "/signin/index.html", "/report/other", "/index.html", "/privacy", "/share/viewer.js", "/showcase", "/sitemap.xml", "/signing", "/reports", "/_astro/x.css", "/media/a.mp4", "/admin", "/admin/index.html", "/admin/x", "/administrator"];
    for (const path of paths) {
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
    // The rest of the site keeps the headers it had.
    for (const path of ["/", "/privacy", "/signing", "/sitemap.xml", "/admin/x", "/administrator"]) {
      assert.equal(header(path, "Referrer-Policy"), "strict-origin-when-cross-origin", path);
      assert.equal(header(path, "X-Content-Type-Options"), "nosniff", path);
      assert.equal(header(path, "Content-Security-Policy"), undefined, path);
    }
    assert.equal(header("/s", "Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
  });

  test("every /s/<id> is rewritten to the viewer, and nothing else is", () => {
    assert.equal(rewriteFor(VERCEL, `/s/${SAMPLE_ID}`), "/s/index.html");
    assert.equal(rewriteFor(VERCEL, "/s/x/y"), "/s/index.html");
    for (const path of ["/s", "/sx", "/report", "/signin", "/share/viewer.js", "/"]) assert.equal(rewriteFor(VERCEL, path), null, path);
    assert.equal(VERCEL.trailingSlash, false);
  });
});

describe("the built pages", () => {
  const SHARE_PAGES = ["s/index.html", "report/index.html", "signin/index.html"];
  const scripts = (file) => parse(built(file)).querySelectorAll("script").filter((s) => s.getAttribute("type") !== "application/ld+json");

  test("the viewer's frame has exactly the app's five sandbox tokens, in the markup", () => {
    const frames = parse(built("s/index.html")).querySelectorAll("iframe");
    assert.equal(frames.length, 1);
    assert.equal(frames[0].getAttribute("sandbox"), "allow-scripts allow-forms allow-modals allow-popups allow-downloads");
    assert.equal(frames[0].getAttribute("src"), undefined);
    assert.equal(frames[0].getAttribute("srcdoc"), undefined);
    assert.equal(frames[0].getAttribute("allow"), undefined);
  });

  test("nothing that serves the viewer names a wider sandbox or writes markup into its own document", () => {
    const sources = [built("s/index.html"), ...readdirSync(SHARE).map((f) => readFileSync(join(SHARE, f), "utf8"))].join("\n");
    for (const token of ["allow-same-origin", "allow-top-navigation", "allow-popups-to-escape-sandbox"]) assert.ok(!sources.includes(token), token);
    // The viewer's own modules: viewer.js and what it imports, and no other.
    const closure = new Set();
    const visit = (name) => {
      if (closure.has(name)) return;
      closure.add(name);
      for (const m of readFileSync(join(SHARE, name), "utf8").matchAll(/from\s+"\.\/([a-z-]+\.js)"/g)) visit(m[1]);
    };
    visit("viewer.js");
    assert.deepEqual([...closure].sort(), ["api.js", "envelope.js", "view.js", "viewer.js"]);
    // The page preloads exactly the modules viewer.js goes on to import, so none is found a round trip late.
    const preloads = parse(built("s/index.html")).querySelectorAll('link[rel="modulepreload"]').map((l) => l.getAttribute("href"));
    assert.deepEqual(preloads.sort(), ["/share/api.js", "/share/envelope.js", "/share/view.js"]);
    const code = [...closure].map((f) => readFileSync(join(SHARE, f), "utf8").replace(/^\s*\/\/.*$/gm, "")).join("\n");
    for (const banned of ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "createContextualFragment", "DOMParser", "sandbox", "localStorage", "sessionStorage", "document.cookie", "postMessage", '"message"', "console."]) assert.ok(!code.includes(banned), `the viewer's code uses ${banned}`);
    assert.equal(code.match(/\.srcdoc\s*=/g)?.length, 1, "the page goes in through srcdoc, once");
  });

  test("the viewer loads one script of its own and nothing from another host; the forms add only Turnstile", () => {
    assert.deepEqual(scripts("s/index.html").map((s) => [s.getAttribute("src"), s.getAttribute("type")]), [["/share/viewer.js", "module"]]);
    for (const [file, own] of [["report/index.html", "/share/report.js"], ["signin/index.html", "/share/signin.js"]]) {
      assert.deepEqual(scripts(file).map((s) => s.getAttribute("src")), [TURNSTILE_SRC, own], file);
    }
    for (const file of SHARE_PAGES) {
      const html = built(file);
      const root = parse(html);
      // No inline script (the forms' policy has no 'unsafe-inline'), no inline handler, nothing fetched from elsewhere.
      for (const s of scripts(file)) assert.equal(s.text.trim(), "", `${file}: an inline script`);
      assert.doesNotMatch(html, /\son[a-z]+\s*=\s*["']/i, `${file}: an inline event handler`);
      const elsewhere = root.querySelectorAll("[src], link[href]").map((e) => e.getAttribute("src") ?? e.getAttribute("href")).filter((u) => /^(https?:)?\/\//.test(u) && !u.startsWith("https://manualyst.com/") && u !== TURNSTILE_SRC);
      assert.deepEqual(elsewhere, [], file);
      assert.doesNotMatch(html, /@font-face|\.woff2/, `${file}: a web font, which the viewer's policy would block`);
    }
  });

  test("the three pages are kept out of search engines; the viewer sends no referrer and the forms only the origin", () => {
    for (const file of SHARE_PAGES) {
      const root = parse(built(file));
      assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute("content"), "noindex, nofollow, noarchive", file);
      // The meta says what the page's header says, so neither can widen the other.
      const path = `/${file.replace("/index.html", "")}`;
      assert.equal(root.querySelector('meta[name="referrer"]')?.getAttribute("content"), header(path, "Referrer-Policy"), file);
    }
    assert.equal(header("/s", "Referrer-Policy"), "no-referrer");
    const robots = built("robots.txt");
    assert.match(robots, /^User-agent: \*\nDisallow: \/s\/\nDisallow: \/report\n/);
    const sitemap = built("sitemap.xml");
    for (const p of ["/s", "/report", "/signin"]) assert.ok(!sitemap.includes(`<loc>https://manualyst.com${p}</loc>`), `${p} is in the sitemap`);
    assert.ok(sitemap.includes("<loc>https://manualyst.com/privacy</loc>"));
  });

  test("the privacy page says what the sharing service keeps", () => {
    const text = parse(built("privacy/index.html")).querySelector('section[aria-labelledby="sharing-h"]').text.replace(/\s+/g, " ");
    // Whole sentences, each checked against the Worker (its migrations and README at 16501ae) and this site's
    // code: a reworded claim has to be checked again, so the words are pinned, not patterns of them.
    const sentences = [
      "The account row keeps: an id, your email address (to send the sign-in code and notices about the account, and for the approval list), when you signed up, the account's status (waiting for approval, approved, paused or banned), whether it may make links that do not expire, any limits set for it alone, and a random value kept for signed download links. Nothing else.",
      "Signing in is a 6-digit code sent to your email address. There is no password. On this website the sign-in is kept in the browser tab and ends when you close it.",
      // The Worker sweeps counts older than an hour, once an hour: so within about two.
      "To count sign-in codes, code checks, sign-in renewals, uploads, reports, and the app's update checks and download links, the service keeps a one-way hash of the email address, the IP address or the account being counted, never the value itself. A count is deleted within about two hours.",
      "Its own logs hold no IP address, no email address and no full link id.",
      "A shared page is encrypted before it leaves the computer of the person sharing it. The key is the part of the link after #k=, which a browser never sends to any server. We cannot read the page, its name or its title.",
      "A share's record keeps: the link's id, the account that made it, the encrypted page's size, whether it opens once or does not expire, when it was made, when it expires, when it was opened if it opens once, when it was revoked, when its encrypted page was deleted, and a one-way hash of the token that revokes it.",
      "The viewer sets no cookies, keeps nothing in the browser's storage, loads no script from anyone else and sends no referrer. It takes the key out of the address bar and holds it in that tab's own history entry, where the shared page cannot read it.",
      "A shared page can load code libraries, styles, images and fonts from three public hosts and from nowhere else: cdnjs.cloudflare.com, cdn.jsdelivr.net and unpkg.com. When it does, that host sees your IP address, as any website you visit does.",
      "Sign in at manualyst.com/signin and choose Delete my account. That deletes the account row, every page it shared with its record, the notes of its sign-ins and downloads, and the sign-in record.",
      // Deleted ids older than two hours go in the hourly sweep; a report row keeps the sharing account's id.
      "Three things outlive it: the account's id, kept by itself for two to three hours, so that a sign-in from before the delete cannot bring the account back; reports made about its pages, each with that id and nothing else of the account; and, only if the account was banned or paused, a one-way hash of its email address with that status, so that signing up again does not lift it.",
      "A report keeps the link's id, the reason you chose, the details you typed, the account that shared the page and the time; it asks for no name and no address, and it is kept after the page is gone.",
      "Cloudflare runs the service, stores the account, share and report records, the notes of sign-ins and downloads and the encrypted pages, provides Turnstile, and counts this website's page visits. Supabase holds the sign-in record, which is your email address. Resend sends the code emails for Supabase, from mail.manualyst.com, so it handles your email address and the code. Resend also sends the notice when we approve, pause, resume, ban or delete an account, so it handles that notice and your email address; deleting your own account sends none. Vercel hosts this website, the viewer included.",
    ];
    for (const s of sentences) assert.ok(text.includes(s), `the privacy page no longer says: ${s}`);
    // The three hosts the note names are the three the viewer's policy names, and no other.
    const hosts = [...new Set(VIEWER_CSP.match(/https:\/\/[a-z.]+/g))].filter((h) => h !== "https://api.manualyst.com").map((h) => h.slice(8)).sort();
    assert.deepEqual(hosts, ["cdn.jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com"]);
    for (const h of hosts) assert.ok(text.includes(h), h);
    // The delete the note promises is on the page it names.
    assert.ok(parse(built("signin/index.html")).querySelector("[data-delete]").text.includes("Delete my account"));
  });

  test("no page still says there is no Manualyst account or server", () => {
    // The old sentences, as each page had them. ("The app needs no Manualyst account" is still true and stays.)
    const said = /There is no Manualyst|[Nn]o Manualyst (?:server|account) (?:or|and) |no Manualyst server/;
    for (const old of ["There is no Manualyst server and no account.", "there is no Manualyst account or subscription", "No Manualyst account or server.", "no Manualyst server or account"]) assert.match(old, said);
    for (const file of ["index.html", "how-it-works/index.html", "privacy/index.html", "compare/notebooklm/index.html", "llms.txt"]) {
      assert.doesNotMatch(built(file), said, file);
    }
    assert.doesNotMatch(built("privacy/index.html"), /no forms/);
    // What they say instead, in the same words everywhere.
    // From 0.1.11 the app's updates need the account too, so the sentence names all three.
    // (Not "optional": the download itself needs the account, so the sentence says what does and what does not.)
    const now = "Running the app needs no Manualyst account; downloading it, updating it and sharing a page do.";
    for (const file of ["index.html", "how-it-works/index.html", "compare/notebooklm/index.html", "llms.txt"]) assert.ok(built(file).includes(now), file);
    assert.equal(built("index.html").split(now).length - 1 >= 2, true, "the home page says it in the answer about cost and beside the library");
    // Privacy is already right for the download page, which needs no account; the pages above follow with the next release.
    assert.ok(built("privacy/index.html").includes("downloading and running it need no Manualyst account. Updating it and sharing a page through a private link do need one"));
    for (const file of ["index.html", "how-it-works/index.html", "compare/notebooklm/index.html", "privacy/index.html", "llms.txt"]) assert.doesNotMatch(built(file), /optional (?:Manualyst )?account/i, file);
  });

  test("a production build on Vercel fails while it carries Turnstile's test site key, and no other build does", () => {
    const dir = mkdtempSync(join(tmpdir(), "manualyst-site-key-"));
    try {
      mkdirSync(join(dir, "dist", "share"), { recursive: true });
      // The same build has a second guard, for the analytics token (#203, test/static/analytics.test.mjs):
      // a made-up token of the right shape here, so that this test is about the key alone.
      writeFileSync(join(dir, "dist", "analytics.js"), 'export const ANALYTICS_TOKEN = "0123456789abcdef0123456789abcdef";\n');
      // And a third, for the download page: the least of the open page, with the policy beside it.
      mkdirSync(join(dir, "dist", "download", "mac"), { recursive: true });
      writeFileSync(join(dir, "dist", "download", "mac", "index.html"), '<section data-downloads="open"></section>');
      writeFileSync(join(dir, "vercel.json"), readFileSync(join(ROOT, "vercel.json"), "utf8"));
      const check = (env) => runNode(dir, [join(ROOT, "scripts", "check-content.mjs")], { ...prodEnv(), ...env });
      const withKey =(key) => writeFileSync(join(dir, "dist", "share", "turnstile.js"), `export const TURNSTILE_SITEKEY = "${key}";\n`);
      // Cloudflare's always-pass test key, here only: the site itself carries the real one.
      withKey("1x00000000000000000000AA");
      const onVercel = check({ VERCEL: "1" });
      assert.equal(onVercel.status, 1, onVercel.out);
      assert.match(onVercel.out, /turnstile\.js: Cloudflare's Turnstile test site key in a production build on Vercel/);
      // The tests' own builds, CI's and a preview on Vercel are not stopped: only the live site is.
      assert.equal(check({}).status, 0);
      assert.equal(check({ VERCEL: "1", VERCEL_ENV: "preview" }).status, 0);
      // Every one of Cloudflare's documented test keys is caught, and a real key passes.
      for (const key of ["2x00000000000000000000AB", "1x00000000000000000000BB", "3x00000000000000000000FF"]) {
        withKey(key);
        assert.equal(check({ VERCEL: "1" }).status, 1, key);
      }
      withKey(TURNSTILE_SITEKEY);
      assert.equal(check({ VERCEL: "1" }).status, 0);
      // No file to check is a failure on the live site's build too: a moved file must not pass unchecked.
      rmSync(join(dir, "dist", "share", "turnstile.js"));
      const gone = check({ VERCEL: "1" });
      assert.equal(gone.status, 1, gone.out);
      assert.match(gone.out, /turnstile\.js: missing in a production build on Vercel/);
      assert.equal(check({}).status, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    // And the built site carries the same file the check reads, with the real key: this build would pass.
    assert.ok(built("share/turnstile.js").includes(`"${TURNSTILE_SITEKEY}"`));
    assert.doesNotMatch(built("share/turnstile.js"), /["'][123]x0{20}[A-F]{2}["']/);
  });
});

describe("the browser tests' engines", () => {
  test("an engine whose build is missing is skipped by name on a developer's machine and fails in CI", () => {
    assert.equal(missingEngine({ name: "chromium", missing: null }, { CI: "true" }), null);
    assert.equal(missingEngine({ name: "chromium", missing: null }, {}), null);
    const gone = { name: "webkit", missing: "Playwright's webkit build is not installed (npx playwright install webkit)" };
    assert.deepEqual(missingEngine(gone, {}), { skip: gone.missing });
    assert.deepEqual(missingEngine(gone, { CI: "true" }), { fail: `${gone.missing}: CI installs every engine, so this run is broken` });
    assert.deepEqual(engines().map((e) => e.name), ["chromium", "firefox", "webkit"]);
  });

  test("CI installs Firefox and WebKit before the browser checks, under the same gate", () => {
    const yml = readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
    const install = yml.indexOf("npx playwright install --with-deps firefox webkit");
    const browser = yml.indexOf("npm run test:browser -- --no-build");
    assert.ok(install > 0, "the workflow does not install Firefox and WebKit");
    assert.ok(install < browser, "the engines are installed after the browser checks run");
    const step = yml.slice(yml.lastIndexOf("- name:", install), install);
    assert.match(step, /if: \$\{\{ steps\.scope\.outputs\.full == 'true' \}\}/, "the install runs when the browser checks are skipped");
  });
});

describe("the tests' stand-in for Vercel", () => {
  test("reads the source patterns this project uses, and refuses the ones it does not model", () => {
    assert.ok(sourceToRegExp("/s/(.*)").test("/s/"));
    assert.ok(!sourceToRegExp("/s/(.*)").test("/s"));
    assert.ok(sourceToRegExp("/(report|signin)").test("/signin"));
    assert.ok(!sourceToRegExp("/(report|signin)").test("/signin/x"));
    assert.ok(sourceToRegExp("/a.b/:id").test("/a.b/x"));
    assert.ok(!sourceToRegExp("/a.b/:id").test("/aXb/x"));
    assert.ok(!sourceToRegExp("/a/:id").test("/a/x/y"));
    assert.ok(sourceToRegExp("/a/:rest*").test("/a/x/y"));
    for (const bad of ["s/(.*)", "/a/:id?", "/a/(x)+", "/a*", "/a/(b", "/a/:id(\\d+)"]) assert.throws(() => sourceToRegExp(bad), /vercel-serve/, bad);
    assert.throws(() => headersFor({ headers: [{ source: "/x", has: [], headers: [] }] }, "/x"), /not modelled/);
    assert.throws(() => rewriteFor({ rewrites: [{ source: "/x/:id", destination: "/y/:id" }] }, "/x/1"), /not modelled/);
  });

  test("serves the build with vercel.json's headers and rewrites", async () => {
    const site = await startSite();
    try {
      const get = (path) => fetch(site.url + path, { redirect: "manual" });
      const viewer = await get(`/s/${SAMPLE_ID}`);
      assert.equal(viewer.status, 200);
      assert.equal(await viewer.text(), built("s/index.html"));
      assert.equal(viewer.headers.get("content-security-policy"), VIEWER_CSP);
      assert.equal(viewer.headers.get("referrer-policy"), "no-referrer");
      assert.equal(viewer.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
      assert.equal(viewer.headers.get("cross-origin-opener-policy"), "same-origin");
      const bare = await get("/s");
      assert.equal(await bare.text(), built("s/index.html"));
      assert.equal(bare.headers.get("content-security-policy"), VIEWER_CSP);
      const slash = await get("/s/");
      assert.deepEqual([slash.status, slash.headers.get("location")], [308, "/s"]);
      const home = await get("/");
      assert.equal(home.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
      assert.equal(home.headers.get("content-security-policy"), null);
      assert.equal((await get("/no-such-page")).status, 404);
      assert.equal((await get("/share/viewer.js")).headers.get("content-type"), "text/javascript; charset=utf-8");
      // Without the rewrite the same address is the 404 page: the check above is what the rewrite buys.
      const plain = await startSite({ config: { ...VERCEL, rewrites: [] } });
      try {
        assert.equal((await fetch(`${plain.url}/s/${SAMPLE_ID}`)).status, 404);
      } finally {
        await plain.stop();
      }
    } finally {
      await site.stop();
    }
  });
});
