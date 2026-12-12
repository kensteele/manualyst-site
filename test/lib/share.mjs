// share.mjs: what the tests of the sharing pages (/s, /report, /signin) share. The contract's fixture
// (test/fixtures/share-contract-v1.json, byte-identical in the app and the Worker; its sha256 is pinned in
// test/static/share.test.mjs), `seal` to make an envelope as the app does (so a test page of our own can be
// opened by the viewer), the three browser engines, and `standIn`: the pages always call the real host
// (https://api.manualyst.com), and the tests answer for it inside the browser, so nothing in a page can point
// it elsewhere. The same goes for the one CDN library and for Turnstile's script; any other host is refused
// and recorded.
import { existsSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { webcrypto } from "node:crypto";
import { join } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { ROOT } from "./build.mjs";

export const FIXTURE_PATH = join(ROOT, "test", "fixtures", "share-contract-v1.json");
export const FIXTURE_SHA256 = "c9a23ab13a54d6505c23f62c59936a4132d3911e9380691b53d7663a7ef4528b";
export const FIXTURE = JSON.parse(readFileSync(FIXTURE_PATH, "utf8"));
export const API = FIXTURE.api.base;
export const SAMPLE_ID = "q7Xb2LmN9pRtVw3yZa1cEf";
export const TURNSTILE_HOST = "https://challenges.cloudflare.com";
export const STAND_IN_TOKEN = "stand-in-turnstile-token";

/** The policy of /s and /s/<id>, word for word from the contract's section 8. */
export const VIEWER_CSP = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com",
  "img-src 'self' data: blob: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com",
  "font-src data: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com",
  "media-src data: blob:",
  "worker-src blob:",
  "child-src blob:",
  "connect-src https://api.manualyst.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

export const b64 = (text) => new Uint8Array(Buffer.from(text, "base64"));
export const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

/** Encrypts gzip bytes as envelope version 1 (the contract's section 3), as the app does. */
export async function sealGzip(gzip, keyText, iv) {
  const key = await webcrypto.subtle.importKey("raw", Buffer.from(keyText, "base64url"), "AES-GCM", false, ["encrypt"]);
  const out = new Uint8Array(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new Uint8Array([1]), tagLength: 128 }, key, gzip));
  return new Uint8Array([1, ...iv, ...out]);
}

/** A page as a share: { key, envelope }, with a random key and IV. */
export async function seal(html, name = "page.html") {
  const key = b64url(webcrypto.getRandomValues(new Uint8Array(32)));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const gzip = gzipSync(Buffer.from(JSON.stringify({ v: 1, type: "text/html", name, html }), "utf8"));
  return { key, envelope: await sealGzip(gzip, key, iv) };
}

/** A library as cdn.jsdelivr.net would serve it, for the page that loads one: a local stand-in, never the network. */
export const CDN_LIBRARY_URL = "https://cdn.jsdelivr.net/npm/stand-in-lib@1.2.3/dist/lib.min.js";
const CDN_LIBRARY = "window.StandInLib = { version: '1.2.3', double: function (n) { return n * 2; } };";

// Turnstile's api.js, as far as the pages use it: render() draws a marker and hands the form a token at once;
// reset() hands out a fresh one. `window.__turnstile` records the calls for the tests.
const TURNSTILE_STUB = `(() => {
  const log = (window.__turnstile = { renders: [], resets: 0, tokens: 0 });
  let n = 0;
  const widgets = new Map();
  // A page that set window.__holdTurnstile gets no token until the test calls __turnstile.release().
  const give = (opts) => {
    const go = () => { opts.callback("${STAND_IN_TOKEN}-" + ++n); log.tokens = n; };
    if (window.__holdTurnstile) log.release = go;
    else setTimeout(go, 0);
  };
  window.turnstile = {
    render(el, opts) {
      const node = typeof el === "string" ? document.querySelector(el) : el;
      node.textContent = "";
      const mark = document.createElement("span");
      mark.dataset.standInCheck = "1";
      mark.textContent = "Check passed (stand-in)";
      node.append(mark);
      log.renders.push({ sitekey: opts.sitekey, action: opts.action });
      give(opts);
      const id = "widget-" + log.renders.length;
      widgets.set(id, opts);
      return id;
    },
    // Each widget's own: the owner's page has two (signing in, and a new code for a change).
    reset(id) {
      log.resets++;
      give(widgets.get(id));
    },
  };
})();`;

/**
 * A wide sans face, for the layout checks of the pages that load no web font: as wide as DejaVu Sans, which
 * a Linux visitor (and CI's runner) gets, and on every Mac, so a layout that only fits a Mac's font fails here too.
 */
export const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

/** The three engines the viewer's checks run in. `missing` says why one cannot run here (no browser build). */
export function engines() {
  const chromeOpts = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" };
  const list = [
    { name: "chromium", launch: () => chromium.launch({ ...chromeOpts, headless: true }), missing: null },
    { name: "firefox", launch: () => firefox.launch({ headless: true }), missing: null, path: firefox.executablePath() },
    { name: "webkit", launch: () => webkit.launch({ headless: true }), missing: null, path: webkit.executablePath() },
  ];
  for (const e of list) if (e.path !== undefined && !existsSync(e.path)) e.missing = `Playwright's ${e.name} build is not installed (npx playwright install ${e.name})`;
  return list;
}

/**
 * What to do about an engine whose build is missing: skip its suite by name on a developer's machine, fail
 * in CI (where the workflow installs every build, so a missing one is a broken run, not a quiet pass).
 * Returns null when the engine can run.
 */
export function missingEngine(engine, env = process.env) {
  if (!engine.missing) return null;
  return env.CI ? { fail: `${engine.missing}: CI installs every engine, so this run is broken` } : { skip: engine.missing };
}

/** Waits until `check()` is truthy (polled), and returns its value; throws with `what` at the deadline. */
export async function eventually(check, what, { timeout = 10000, every = 50 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await check();
    if (v) return v;
    if (Date.now() > end) throw new Error(`never happened: ${what}`);
    await new Promise((r) => setTimeout(r, every));
  }
}

const json = (status, body, extra = {}) => ({ status, contentType: "application/json", body: JSON.stringify(body), headers: extra });
export const errorAnswer = (code, extra = {}) => {
  const e = FIXTURE.errors.find((x) => x.code === code);
  return json(e.status, { error: e.code, message: e.message, ...extra });
};
export const example = (name) => FIXTURE.api.examples.find((e) => e.name === name);

/**
 * Wires a browser context so the pages' requests stay inside the test: the site itself goes through, the
 * service is answered by `api` (a function of { method, path, query, headers, body } returning { status, body,
 * contentType, headers } or undefined for 404 gone), the CDN library and Turnstile's script get their stand-ins,
 * and anything else is refused. Returns { calls, external, cdn, turnstile }: the service calls made, the
 * refused URLs, and how often each stand-in script was fetched.
 */
export async function standIn(context, siteUrl, { api = () => undefined, turnstile = "stub" } = {}) {
  const calls = [];
  const external = [];
  const count = { cdn: 0, turnstile: 0 };
  await context.route("**/*", async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.startsWith(siteUrl + "/") || url === siteUrl || /^(data|blob|about):/.test(url)) return route.continue();
    if (url === CDN_LIBRARY_URL) {
      count.cdn++;
      return route.fulfill({ status: 200, contentType: "text/javascript", body: CDN_LIBRARY, headers: { "access-control-allow-origin": "*" } });
    }
    if (url.startsWith(`${TURNSTILE_HOST}/turnstile/v0/api.js`)) {
      count.turnstile++;
      if (turnstile === "blocked") return route.abort("blockedbyclient");
      return route.fulfill({ status: 200, contentType: "text/javascript", body: TURNSTILE_STUB });
    }
    if (url.startsWith(API + "/")) {
      const headers = await req.allHeaders();
      const origin = headers.origin;
      // The Worker's rule: only the site's own origins get an answer a page can read; a sandboxed page's
      // origin is "null" and is refused. Here the site's origin is the test server's.
      const cors = origin === siteUrl ? { "access-control-allow-origin": origin, "access-control-expose-headers": FIXTURE.api.exposedHeaders.join(", "), vary: "origin" } : {};
      if (req.method() === "OPTIONS") {
        return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST, DELETE", "access-control-allow-headers": FIXTURE.api.allowedRequestHeaders.join(", "), "access-control-max-age": "600" } });
      }
      const u = new URL(url);
      const call = { method: req.method(), path: u.pathname.slice(new URL(API).pathname.length), query: u.search, headers, body: req.postData(), origin };
      calls.push(call);
      if (origin !== undefined && origin !== siteUrl) {
        const a = errorAnswer("forbidden");
        return route.fulfill({ status: a.status, contentType: a.contentType, body: a.body, headers: { ...FIXTURE.api.commonHeaders } });
      }
      const a = (await api(call)) ?? errorAnswer("gone");
      // { abort: true }: the service cannot be reached at all.
      if (a.abort) return route.abort("connectionrefused");
      return route.fulfill({ status: a.status, contentType: a.contentType ?? "application/octet-stream", body: a.body ?? "", headers: { ...FIXTURE.api.commonHeaders, ...cors, ...(a.headers ?? {}) } });
    }
    external.push(url);
    return route.abort("blockedbyclient");
  });
  return { calls, external, count };
}

/** An `api` for standIn that serves shares by id: { [id]: { envelope, expires?, once? } }. Each read is counted. */
export function sharesApi(shares) {
  const reads = {};
  const api = ({ method, path }) => {
    const m = /^\/shares\/([^/]+)$/.exec(path);
    if (method !== "GET" || !m || !shares[m[1]]) return undefined;
    const s = shares[m[1]];
    reads[m[1]] = (reads[m[1]] ?? 0) + 1;
    // A one-view share answers once, as the Worker's.
    if (s.once && reads[m[1]] > 1) return undefined;
    return { status: 200, contentType: "application/octet-stream", body: Buffer.from(s.envelope), headers: { "x-share-expires-at": s.expires ?? "2026-12-17T00:00:00Z", "x-share-once": s.once ? "1" : "0" } };
  };
  return { api, reads };
}

/**
 * The shared page's frame once the viewer shows it and the mouse reaches it. Chromium runs the sandboxed frame
 * in a process of its own, and for some 100 ms after its load a click at its place still goes to the viewer's
 * iframe element, so a test that clicked at once lost its click now and then on CI's runner (#206; the first
 * paint is no sign either: clicks were lost after it). So the mouse moves over the frame until the frame sees it.
 */
export async function sharedFrame(page) {
  await page.waitForSelector("#page:not([hidden])", { state: "attached", timeout: 15000 });
  const handle = await page.$("#page");
  const frame = await handle.contentFrame();
  await frame.waitForLoadState("load");
  await frame.evaluate(() => {
    window.__mouseSeen = false;
    addEventListener("mousemove", () => (window.__mouseSeen = true), { once: true, capture: true });
  });
  const box = await handle.boundingBox();
  let n = 0;
  await eventually(async () => {
    await page.mouse.move(box.x + box.width - 3 - (n++ % 2), box.y + box.height - 3);
    return frame.evaluate(() => window.__mouseSeen);
  }, "the mouse reaching the shared page's frame");
  return frame;
}
