// account.test.mjs: the Report form (/report#<id>) and the sign-in parts (/signin) in Chrome, served with
// vercel.json's headers (test/lib/vercel-serve.mjs) so each page runs under its real policy, against a
// stand-in for the service and for Turnstile's script inside the browser (test/lib/share.mjs). Report: the
// form posts the contract's body with a Turnstile token and shows each answer; a link without an id is
// refused; a blocked Turnstile is said. Sign-in: the email, the code, then the account's state for each
// status, the session in this tab's sessionStorage, sign-out, an expired token refreshed once, and the errors
// of the contract's table in its words. Neither page loads anything else from another host, and the viewer
// never sends the session anywhere.
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { launch } from "../lib/browser.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { b64, errorAnswer, example, FIXTURE, SAMPLE_ID, STAND_IN_TOKEN, standIn, TURNSTILE_HOST } from "../lib/share.mjs";

// A deadline per test, so a page that never reaches its state fails instead of waiting for ever.
const test = (name, a, b) => nodeTest(name, { timeout: 90_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const EMAIL = example("auth.verify").body.email;
const CODE = example("auth.verify").body.code;
const SESSION = { accessToken: "access-1", refreshToken: "refresh-1", expiresAt: Math.floor(Date.now() / 1000) + 3600 };
const ACCOUNT = example("account.get").response;
const answer = (status, body) => ({ status, contentType: "application/json", body: body === null ? "" : JSON.stringify(body) });

let site;
let browser;
before(async () => {
  site = await startSite();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.stop();
});

/** A context with the stand-ins; `api` answers the service. Returns { context, net, open }. */
async function session({ api, turnstile } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const net = await standIn(context, site.url, { api, turnstile });
  const open = async (path) => {
    const page = await context.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
    const res = await page.goto(site.url + path, { waitUntil: "load" });
    return { page, res, errors };
  };
  return { context, net, open };
}
const status = (page, sel) => page.textContent(sel);
const bodyOf = (call) => JSON.parse(call.body);

describe("the Report form", () => {
  test("posts the id, the reason, the details and a Turnstile token, then says it was received", async () => {
    const { context, net, open } = await session({ api: (c) => (c.method === "POST" && c.path === "/reports" ? answer(202, { received: true }) : undefined) });
    try {
      const { page, res, errors } = await open(`/report#${SAMPLE_ID}`);
      assert.match(res.headers()["content-security-policy"], /^default-src 'none'; script-src 'self' https:\/\/challenges\.cloudflare\.com; frame-src https:\/\/challenges\.cloudflare\.com;/);
      assert.equal(res.headers()["referrer-policy"], "strict-origin");
      await page.waitForSelector("[data-stand-in-check]");
      assert.equal(await page.getAttribute("[data-report]", "data-state"), "form");
      // Nothing chosen yet: the form says so and sends nothing.
      await page.click('button[type="submit"]');
      assert.equal(await status(page, "[data-report-status]"), "Choose a reason.");
      assert.equal(net.calls.length, 0);
      await page.check("#reason-abuse");
      await page.fill("#report-details", "  Spam.  ");
      await page.click('button[type="submit"]');
      await page.waitForSelector("[data-report-sent]:not([hidden])");
      assert.equal(await page.isVisible("[data-report-form]"), false);
      assert.match(await page.textContent("[data-report-sent]"), /The report was received/);
      assert.equal(net.calls.length, 1);
      const want = example("reports.create").body;
      assert.deepEqual(bodyOf(net.calls[0]), { id: SAMPLE_ID, reason: want.reason, details: want.details, captchaToken: `${STAND_IN_TOKEN}-1` });
      assert.deepEqual([net.calls[0].method, net.calls[0].path, net.calls[0].origin], ["POST", "/reports", site.url]);
      assert.equal(net.calls[0].headers.cookie, undefined);
      assert.equal(net.calls[0].headers.referer, undefined);
      const t = await page.evaluate(() => window.__turnstile);
      assert.deepEqual(t.renders, [{ sitekey: "0x4AAAAAAGqTl2Ku0HISsiyA", action: "report" }]);
      assert.equal(t.resets, 1, "a token is spent by its request: the widget is reset after it");
      // The id is in the fragment: the request for the page never carried it.
      assert.ok(!site.requests.some((p) => p.includes(SAMPLE_ID)));
      assert.deepEqual(net.external, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  test("a failed check and a limit are said in the contract's words, and the form can be sent again with a new token", async () => {
    const answers = [errorAnswer("captcha_failed"), errorAnswer("rate_limited", { retryAfter: 600 }), answer(202, { received: true })];
    const { context, net, open } = await session({ api: (c) => (c.path === "/reports" ? answers.shift() : undefined) });
    try {
      const { page } = await open(`/report#${SAMPLE_ID}`);
      await page.waitForSelector("[data-stand-in-check]");
      await page.check("#reason-other");
      let tokens = 1;
      const send = async (want) => {
        await page.click('button[type="submit"]');
        await page.waitForFunction((w) => document.querySelector("[data-report-status]").textContent === w, want);
        await page.waitForFunction(() => !document.querySelector('button[type="submit"]').disabled);
        // The form reset the widget; the next try needs the token that reset hands out, so wait for that token.
        await page.waitForFunction((n) => window.__turnstile.tokens === n, ++tokens);
      };
      await send("The check did not pass. Try again.");
      assert.ok(await page.isVisible("[data-report-form]"));
      await send("Too many tries. Try again in 10 minutes.");
      await page.click('button[type="submit"]');
      await page.waitForSelector("[data-report-sent]:not([hidden])");
      assert.deepEqual(net.calls.map((c) => bodyOf(c).captchaToken), [1, 2, 3].map((n) => `${STAND_IN_TOKEN}-${n}`));
      assert.deepEqual(bodyOf(net.calls[2]), { id: SAMPLE_ID, reason: "other", details: "", captchaToken: `${STAND_IN_TOKEN}-3` });
    } finally {
      await context.close();
    }
  });

  test("an address without a share's id shows no form and sends nothing", async () => {
    const { context, net, open } = await session();
    try {
      for (const hash of ["", "#", "#not-an-id", `#${SAMPLE_ID}x`]) {
        const { page } = await open(`/report${hash}`);
        await page.waitForSelector("[data-report-bad]:not([hidden])");
        assert.equal(await page.isVisible("[data-report-form]"), false, hash);
        assert.match(await page.textContent("[data-report-bad]"), /This report link is incomplete/);
        await page.close();
      }
      assert.equal(net.calls.length, 0);
    } finally {
      await context.close();
    }
  });

  test("when Turnstile's script is blocked the form says so and sends nothing", async () => {
    const { context, net, open } = await session({ turnstile: "blocked" });
    try {
      const { page } = await open(`/report#${SAMPLE_ID}`);
      await page.waitForFunction(() => /could not load/.test(document.querySelector("[data-report-status]").textContent), null, { timeout: 20000 });
      // A submit with no reason changes the message, so the next submit's answer is seen arriving: the form
      // ran, said the check is missing again, and only then is "nothing was sent" worth asserting.
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => document.querySelector("[data-report-status]").textContent === "Choose a reason.");
      await page.check("#reason-malware");
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => /^The check that you are a person could not load\./.test(document.querySelector("[data-report-status]").textContent));
      assert.equal(net.calls.length, 0);
    } finally {
      await context.close();
    }
  });
});

describe("sign-in", () => {
  /** A stand-in for the service's sign-in side: one address, one code, a session and an account. */
  function service({ account = ACCOUNT, code = () => undefined, accountAnswers = [], deleteAnswers = [] } = {}) {
    const state = { live: new Set(), revoked: [], deleted: [] };
    const api = (c) => {
      const body = c.body ? JSON.parse(c.body) : null;
      const bearer = c.headers.authorization?.replace(/^Bearer /, "");
      if (c.method === "POST" && c.path === "/auth/code") return code(body) ?? answer(202, { sent: true });
      if (c.method === "POST" && c.path === "/auth/verify") {
        if (body.email !== EMAIL || body.code !== CODE) return errorAnswer("code_invalid");
        state.live.add(SESSION.accessToken);
        return answer(200, { session: SESSION, account });
      }
      if (c.method === "POST" && c.path === "/auth/refresh") {
        if (body.refreshToken !== SESSION.refreshToken) return errorAnswer("unauthorized");
        state.live.add("access-2");
        return answer(200, { session: { accessToken: "access-2", refreshToken: "refresh-2", expiresAt: SESSION.expiresAt + 3600 } });
      }
      if (c.method === "GET" && c.path === "/account") {
        if (accountAnswers.length) return accountAnswers.shift();
        return state.live.has(bearer) ? answer(200, account) : errorAnswer("unauthorized");
      }
      if (c.method === "DELETE" && c.path === "/account") {
        if (deleteAnswers.length) return deleteAnswers.shift();
        if (!state.live.has(bearer)) return errorAnswer("unauthorized");
        // As the Worker: without the confirmation it deletes nothing.
        if (c.headers["x-confirm"] !== "delete") return errorAnswer("bad_request");
        state.deleted.push(bearer);
        state.live.clear();
        return { status: 204, body: "" };
      }
      if (c.method === "POST" && c.path === "/auth/logout") {
        state.revoked.push(bearer);
        state.live.delete(bearer);
        return { status: 204, body: "" };
      }
      return undefined;
    };
    return { api, state };
  }
  const stored = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("manualyst-session")));
  const signIn = async (page) => {
    await page.waitForSelector("[data-stand-in-check]");
    await page.fill("#signin-email", EMAIL);
    await page.click('[data-step="email"] button[type="submit"]');
    await page.waitForSelector('[data-step="code"]:not([hidden])');
    await page.fill("#signin-code", CODE);
    await page.click('[data-step="code"] button[type="submit"]');
    await page.waitForSelector('[data-step="account"]:not([hidden])');
  };

  test("the email, the code, the account's state, a reload and sign-out", async () => {
    const svc = service();
    const { context, net, open } = await session({ api: svc.api });
    try {
      const { page, res, errors } = await open("/signin");
      assert.match(res.headers()["content-security-policy"], /script-src 'self' https:\/\/challenges\.cloudflare\.com; /);
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.equal(await page.isVisible('[data-step="code"]'), false);
      // Not an address: said, not sent.
      await page.fill("#signin-email", "not an address");
      await page.click('[data-step="email"] button[type="submit"]');
      assert.equal(await status(page, "[data-signin-status]"), "Enter your email address.");
      assert.equal(net.calls.length, 0);
      await page.waitForSelector("[data-stand-in-check]");
      await page.fill("#signin-email", `  ${EMAIL} `);
      await page.click('[data-step="email"] button[type="submit"]');
      await page.waitForSelector('[data-step="code"]:not([hidden])');
      assert.deepEqual(bodyOf(net.calls[0]), { email: EMAIL, captchaToken: `${STAND_IN_TOKEN}-1` });
      assert.equal(await page.textContent("[data-email-shown]"), EMAIL);
      // A wrong code, in the contract's words; then a code typed with a space.
      await page.fill("#signin-code", "000000");
      await page.click('[data-step="code"] button[type="submit"]');
      await page.waitForFunction(() => document.querySelector("[data-signin-status]").textContent === "That code is wrong or has expired.");
      await page.fill("#signin-code", "12345");
      await page.click('[data-step="code"] button[type="submit"]');
      assert.equal(await status(page, "[data-signin-status]"), "Enter the 6 digits of the code.");
      await page.fill("#signin-code", "123 456");
      await page.click('[data-step="code"] button[type="submit"]');
      await page.waitForSelector('[data-step="account"]:not([hidden])');
      assert.deepEqual(bodyOf(net.calls.at(-1)), { email: EMAIL, code: CODE });
      assert.equal(await page.textContent("[data-account-line]"), `Signed in as ${EMAIL}.`);
      assert.equal(await page.textContent("[data-account-detail]"), "This account can share pages from the Manualyst app.");
      assert.equal(await page.getAttribute("[data-signin]", "data-account"), "approved");
      // The session: the three fields, in this tab's sessionStorage and nowhere else.
      assert.deepEqual(await stored(page), SESSION);
      assert.deepEqual(await page.evaluate(() => [sessionStorage.length, localStorage.length, document.cookie]), [1, 0, ""]);
      // A reload stays signed in: the account is asked for with the token.
      const before = net.calls.length;
      await page.reload();
      await page.waitForSelector('[data-step="account"]:not([hidden])');
      assert.deepEqual(net.calls.slice(before).map((c) => [c.method, c.path, c.headers.authorization]), [["GET", "/account", `Bearer ${SESSION.accessToken}`]]);
      assert.equal(await page.isVisible('[data-step="email"]'), false);
      // Sign out: revoked at the service, gone from the tab.
      await page.click("[data-signout]");
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.deepEqual(svc.state.revoked, [SESSION.accessToken]);
      assert.equal(await stored(page), null);
      assert.equal(await status(page, "[data-signin-status]"), "You are signed out.");
      // Every request went to the service from the site's origin, with only the headers its CORS allows.
      for (const c of net.calls) {
        assert.equal(c.origin, site.url);
        assert.equal(c.headers.cookie, undefined);
        assert.equal(c.headers.referer, undefined);
      }
      assert.deepEqual(net.external, []);
      assert.deepEqual(errors.filter((e) => !/status of 4\d\d/.test(e)), []);
    } finally {
      await context.close();
    }
  });

  for (const [name, account, detail] of [
    ["pending", example("account.get.pending").response, "Your account is waiting for approval."],
    ["suspended", { ...ACCOUNT, status: "suspended", canShare: false }, "Sharing is paused for this account."],
    ["banned", { ...ACCOUNT, status: "banned", canShare: false, canDownload: false }, "This account can no longer share."],
  ])
    test(`a ${name} account is told so`, async () => {
      const { context, open } = await session({ api: service({ account }).api });
      try {
        const { page } = await open("/signin");
        await signIn(page);
        assert.equal(await page.textContent("[data-account-detail]"), detail);
        assert.equal(await page.getAttribute("[data-signin]", "data-account"), name);
        assert.ok(await page.isVisible("[data-signout]"));
      } finally {
        await context.close();
      }
    });

  test("asking for a code: a throwaway address, a failed check, a limit and the service being down, each in the contract's words", async () => {
    // `banned` here is the Worker's answer when a banned account's address asks for a code.
    const answers = [errorAnswer("throwaway_email"), errorAnswer("captcha_failed"), errorAnswer("rate_limited", { retryAfter: 1800 }), errorAnswer("upstream_error"), { abort: true }, errorAnswer("banned")];
    const { context, net, open } = await session({ api: service({ code: () => answers.shift() }).api });
    try {
      const { page } = await open("/signin");
      await page.waitForSelector("[data-stand-in-check]");
      await page.fill("#signin-email", EMAIL);
      let tokens = 1;
      for (const want of ["Use an address you keep.", "The check did not pass. Try again.", "Too many tries. Try again in 30 minutes.", "Sign-in is unavailable. Try again later.", "The service could not be reached. Check your connection and try again.", "This account can no longer share."]) {
        await page.click('[data-step="email"] button[type="submit"]');
        await page.waitForFunction((w) => document.querySelector("[data-signin-status]").textContent === w, want);
        await page.waitForFunction(() => !document.querySelector('[data-step="email"] button').disabled);
        // The widget was reset after the request: wait for the token the reset hands out.
        await page.waitForFunction((n) => window.__turnstile.tokens === n, ++tokens);
        assert.ok(await page.isVisible('[data-step="email"]'));
      }
      // Each try carried a fresh token.
      assert.deepEqual(net.calls.map((c) => bodyOf(c).captchaToken), [1, 2, 3, 4, 5, 6].map((n) => `${STAND_IN_TOKEN}-${n}`));
    } finally {
      await context.close();
    }
  });

  test("checking a code the service limits says how long to wait, and the code step stays", async () => {
    const svc = service();
    let limited = true;
    const { context, open } = await session({ api: (c) => (c.path === "/auth/verify" && limited ? errorAnswer("rate_limited", { retryAfter: 300 }) : svc.api(c)) });
    try {
      const { page } = await open("/signin");
      await page.waitForSelector("[data-stand-in-check]");
      await page.fill("#signin-email", EMAIL);
      await page.click('[data-step="email"] button[type="submit"]');
      await page.waitForSelector('[data-step="code"]:not([hidden])');
      await page.fill("#signin-code", CODE);
      await page.click('[data-step="code"] button[type="submit"]');
      await page.waitForFunction(() => document.querySelector("[data-signin-status]").textContent === "Too many tries. Try again in 5 minutes.");
      assert.ok(await page.isVisible('[data-step="code"]'));
      assert.equal(await stored(page), null);
      limited = false;
      await page.waitForFunction(() => !document.querySelector('[data-step="code"] button').disabled);
      await page.click('[data-step="code"] button[type="submit"]');
      await page.waitForSelector('[data-step="account"]:not([hidden])');
    } finally {
      await context.close();
    }
  });

  test("a token the service no longer takes is refreshed once; when that fails too the tab is signed out", async () => {
    const svc = service({ accountAnswers: [errorAnswer("unauthorized")] });
    const { context, net, open } = await session({ api: svc.api });
    try {
      const { page } = await open("/signin");
      await page.evaluate((s) => sessionStorage.setItem("manualyst-session", JSON.stringify(s)), SESSION);
      await page.reload();
      await page.waitForSelector('[data-step="account"]:not([hidden])');
      assert.deepEqual(net.calls.map((c) => `${c.method} ${c.path}`), ["GET /account", "POST /auth/refresh", "GET /account"]);
      assert.equal((await stored(page)).accessToken, "access-2");
      // Now a session whose refresh token is dead.
      await page.evaluate(() => sessionStorage.setItem("manualyst-session", JSON.stringify({ accessToken: "old", refreshToken: "dead", expiresAt: 1 })));
      await page.reload();
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.equal(await stored(page), null);
    } finally {
      await context.close();
    }
  });

  test("when Turnstile's script is blocked the page says so and asks for no code", async () => {
    const { context, net, open } = await session({ api: service().api, turnstile: "blocked" });
    try {
      const { page } = await open("/signin");
      await page.waitForFunction(() => /could not load/.test(document.querySelector("[data-signin-status]").textContent), null, { timeout: 20000 });
      // First a submit that changes the message, so the next one's answer is seen arriving before the absence.
      await page.fill("#signin-email", "not an address");
      await page.click('[data-step="email"] button[type="submit"]');
      await page.waitForFunction(() => document.querySelector("[data-signin-status]").textContent === "Enter your email address.");
      await page.fill("#signin-email", EMAIL);
      await page.click('[data-step="email"] button[type="submit"]');
      await page.waitForFunction(() => /^The check that you are a person could not load\./.test(document.querySelector("[data-signin-status]").textContent));
      assert.equal(net.calls.length, 0);
    } finally {
      await context.close();
    }
  });

  test("the viewer never sends the session: a signed-in tab opens a shared page without it", async () => {
    const small = FIXTURE.envelope.vectors[0];
    const svc = service();
    const { context, net, open } = await session({
      api: (c) => (c.path === `/shares/${SAMPLE_ID}` ? { status: 200, body: Buffer.from(b64(small.envelopeBase64)), headers: { "x-share-expires-at": "never", "x-share-once": "0" } } : svc.api(c)),
    });
    try {
      const { page } = await open("/signin");
      await signIn(page);
      const before = net.calls.length;
      await page.goto(`${site.url}/s/${SAMPLE_ID}#k=${small.key}`);
      await page.waitForSelector("#page:not([hidden])", { state: "attached" });
      // Same tab, so the session is still in its sessionStorage; the viewer does not read it.
      assert.deepEqual(await stored(page), SESSION);
      const calls = net.calls.slice(before);
      assert.deepEqual(calls.map((c) => [c.method, c.path, c.headers.authorization]), [["GET", `/shares/${SAMPLE_ID}`, undefined]]);
      // And the frame cannot reach it.
      const frame = await (await page.$("#page")).contentFrame();
      assert.equal(await frame.evaluate(() => { try { return sessionStorage.getItem("manualyst-session"); } catch (e) { return e.name; } }), "SecurityError");
    } finally {
      await context.close();
    }
  });

  test("while Turnstile has no token yet both forms say they are waiting, send nothing, and stop saying so when it arrives", async () => {
    const { context, net, open } = await session({ api: service().api });
    await context.addInitScript(() => {
      window.__holdTurnstile = true;
    });
    try {
      for (const [path, sel, submit, fill] of [
        ["/signin", "[data-signin-status]", '[data-step="email"] button[type="submit"]', (page) => page.fill("#signin-email", EMAIL)],
        [`/report#${SAMPLE_ID}`, "[data-report-status]", 'button[type="submit"]', (page) => page.check("#reason-abuse")],
      ]) {
        const { page } = await open(path);
        await page.waitForSelector("[data-stand-in-check]");
        assert.equal(await status(page, sel), "Waiting for the check that you are a person...", path);
        await fill(page);
        await page.click(submit);
        await page.waitForFunction((s) => document.querySelector(s).textContent === "Wait for the check to finish, then try again.", sel);
        assert.equal(net.calls.length, 0, path);
        // The token arrives: a waiting message goes, and the form then sends.
        await page.reload();
        await page.waitForSelector("[data-stand-in-check]");
        await page.waitForFunction((s) => document.querySelector(s).textContent === "Waiting for the check that you are a person...", sel);
        await page.evaluate(() => window.__turnstile.release());
        await page.waitForFunction((s) => document.querySelector(s).textContent === "", sel);
        await page.close();
      }
    } finally {
      await context.close();
    }
  });

  test("Delete my account: asked twice, sent with X-Confirm, then signed out with the account and its shares gone", async () => {
    const svc = service();
    const { context, net, open } = await session({ api: svc.api });
    try {
      const { page, errors } = await open("/signin");
      await signIn(page);
      assert.equal(await page.isVisible("[data-delete-confirm]"), false);
      await page.click("[data-delete]");
      await page.waitForSelector("[data-delete-confirm]:not([hidden])");
      // The confirmation names what goes with the account.
      assert.match(await page.textContent("[data-delete-confirm]"), /This deletes the account, your sign-in and every page you shared: their links stop working at once\. It cannot be undone\./);
      assert.equal(await page.isVisible("[data-delete]"), false);
      // The sign-in widget named its action, as the Worker expects of this form.
      assert.deepEqual(await page.evaluate(() => window.__turnstile.renders), [{ sitekey: "0x4AAAAAAGqTl2Ku0HISsiyA", action: "signin" }]);
      // The signed-in state with the confirmation open is a view the every-page accessibility pass never
      // reaches. (The page's policy refuses an inline script tag, so axe is evaluated, not added.)
      await page.evaluate(`${AXE}; void 0`);
      const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`));
      assert.deepEqual(found, []);
      // Keep my account: nothing is sent, and the account is as it was.
      const before = net.calls.length;
      await page.click("[data-delete-no]");
      await page.waitForSelector("[data-delete]:not([hidden])");
      assert.equal(await page.isVisible("[data-delete-confirm]"), false);
      assert.equal(net.calls.length, before);
      assert.deepEqual(await stored(page), SESSION);
      // Asked again and confirmed.
      await page.click("[data-delete]");
      await page.click("[data-delete-yes]");
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.equal(await status(page, "[data-signin-status]"), "Your account, the pages it shared and its sign-in are deleted.");
      const sent = net.calls.slice(before);
      assert.deepEqual(sent.map((c) => [c.method, c.path, c.headers["x-confirm"], c.headers.authorization, c.origin]), [["DELETE", "/account", "delete", `Bearer ${SESSION.accessToken}`, site.url]]);
      assert.equal(sent[0].body, null);
      assert.deepEqual(svc.state.deleted, [SESSION.accessToken]);
      assert.equal(await stored(page), null);
      assert.equal(await page.getAttribute("[data-signin]", "data-account"), null);
      assert.equal(await page.isVisible('[data-step="account"]'), false);
      // A reload is signed out too, with no request for an account.
      const after = net.calls.length;
      await page.reload();
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.equal(net.calls.length, after);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  test("a delete the service does not make is said in its words and changes nothing; a session that is over goes back to sign-in", async () => {
    const svc = service({ deleteAnswers: [errorAnswer("upstream_error"), errorAnswer("rate_limited", { retryAfter: 120 }), { abort: true }] });
    const { context, net, open } = await session({ api: svc.api });
    try {
      const { page } = await open("/signin");
      await signIn(page);
      await page.click("[data-delete]");
      // The Worker revokes the shares before it deletes the sign-in, so a failed delete cannot promise they
      // are still there: the page says so first, then the service's own sentence.
      const notDeleted = "The account was not deleted, but its shared pages may already be gone. Try again.";
      for (const want of ["Sign-in is unavailable. Try again later.", "Too many tries. Try again in 2 minutes.", "The service could not be reached. Check your connection and try again."].map((s) => `${notDeleted} ${s}`)) {
        await page.click("[data-delete-yes]");
        await page.waitForFunction((w) => document.querySelector("[data-signin-status]").textContent === w, want);
        await page.waitForFunction(() => !document.querySelector("[data-delete-yes]").disabled);
        // Not deleted: still signed in, the confirmation still open to try again.
        assert.ok(await page.isVisible("[data-delete-confirm]"), want);
        assert.ok(await page.isVisible('[data-step="account"]'), want);
        assert.deepEqual(await stored(page), SESSION);
      }
      assert.deepEqual(svc.state.deleted, []);
      // The fourth try goes through.
      await page.click("[data-delete-yes]");
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.deepEqual(svc.state.deleted, [SESSION.accessToken]);
      assert.equal(net.calls.filter((c) => c.method === "DELETE").length, 4);

      // A session the service no longer takes (the account was deleted elsewhere): refreshed once, then signed out.
      await signIn(page);
      await page.evaluate(() => sessionStorage.setItem("manualyst-session", JSON.stringify({ accessToken: "old", refreshToken: "dead", expiresAt: Math.floor(Date.now() / 1000) + 3600 })));
      const before = net.calls.length;
      await page.click("[data-delete]");
      await page.click("[data-delete-yes]");
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.equal(await status(page, "[data-signin-status]"), "You are signed out. If the account still exists, sign in again to delete it.");
      assert.deepEqual(net.calls.slice(before).map((c) => `${c.method} ${c.path}`), ["DELETE /account", "POST /auth/refresh"]);
      assert.equal(await stored(page), null);
    } finally {
      await context.close();
    }
  });

  test("signing out a tab whose token is over refreshes first, so the service can revoke it", async () => {
    const svc = service();
    const { context, net, open } = await session({ api: svc.api });
    try {
      const { page } = await open("/signin");
      await signIn(page);
      // The same session, but its access token has two minutes left: under the five that ask for a refresh.
      await page.evaluate((s) => sessionStorage.setItem("manualyst-session", JSON.stringify({ ...s, expiresAt: Math.floor(Date.now() / 1000) + 120 })), SESSION);
      const before = net.calls.length;
      await page.click("[data-signout]");
      await page.waitForFunction(() => document.querySelector("[data-signin-status]").textContent === "You are signed out.");
      assert.deepEqual(net.calls.slice(before).map((c) => [c.method, c.path, c.headers.authorization]), [["POST", "/auth/refresh", undefined], ["POST", "/auth/logout", "Bearer access-2"]]);
      assert.deepEqual(svc.state.revoked, ["access-2"]);
      assert.equal(await stored(page), null);
    } finally {
      await context.close();
    }
  });

  test("neither page asks any host but the service and Turnstile for anything", async () => {
    const { context, net, open } = await session({ api: service().api });
    try {
      for (const path of ["/signin", `/report#${SAMPLE_ID}`]) {
        const { page } = await open(path);
        await page.waitForSelector("[data-stand-in-check]");
        const hosts = await page.evaluate(() => [...new Set(performance.getEntriesByType("resource").map((r) => new URL(r.name).origin))].sort());
        assert.deepEqual(hosts, [site.url, TURNSTILE_HOST].sort(), path);
        await page.close();
      }
      assert.deepEqual(net.external, []);
      assert.equal(net.count.turnstile, 2);
    } finally {
      await context.close();
    }
  });
});
