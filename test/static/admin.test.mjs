// admin.test.mjs: the owner's page at /admin (app issue #203), its static side. In Node: public/share/admin.js
// reads the stats under the session's rules (nobody signed in: no request; a 401: the session is over; the
// service's 403: "This page is for the site's owner."), draws only an answer of the service's shape, and says
// what it says. public/share/admin-accounts.js, the accounts list with its buttons (#208): the changes and the
// codes are the Worker's, an account is named by its id, and what each outcome is called. On the build: the page as built holds no number and no address, is noindex, in no sitemap and
// linked from nowhere, has no site header and no analytics, and loads only its own script and Turnstile's.
// The page in a browser, signed in as the owner and as someone else, is test/browser/admin.test.mjs.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { FIXTURE } from "../lib/share.mjs";
import { pages } from "../lib/site.mjs";
import { headersFor } from "../lib/vercel-serve.mjs";
import { ApiError, OWNER_CODES } from "../../public/share/api.js";
import { sessionStore } from "../../public/share/session.js";
import { STATS_PATH, STATUS_TEXT, TEXT, accountsLine, activityPath, adminCall, adminRead, checkedActivity, checkedStats, failure, minute, mountAdmin, totalsLine } from "../../public/share/admin.js";
import { ACCOUNTS_PATH, CHANGES, CODE_TEXT, changeFailure, changePath, checkedAccounts, checkedChange, detailLine, resultText } from "../../public/share/admin-accounts.js";
import { TURNSTILE_SRC } from "../../public/share/turnstile.js";
import { ADMIN_ERRORS } from "../../workers/api/src/errors.mjs";
import { CHANGES as WORKER_CHANGES } from "../../workers/api/src/status.mjs";

const DIST = join(ROOT, "dist");
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const header = (path, key) => headersFor(VERCEL, path).find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;
const all = pages(DIST);
const admin = all.find((p) => p.path === "/admin");
const SESSION = { accessToken: "access-token-for-the-test", refreshToken: "refresh-token-for-the-test", expiresAt: 4102444800 };
const ACCOUNT = FIXTURE.api.examples.find((e) => e.name === "account.get")?.response ?? { id: "a", email: "person@example.com", status: "approved" };

/** The Worker's answers, as workers/api/src/stats.mjs shapes them (its tests pin the shape there). */
const STATS = {
  generatedAt: "2026-12-10T12:00:00Z",
  days: 30,
  accounts: { total: 3, pending: 1, approved: 2, suspended: 0, banned: 0 },
  totals: { signups: 1, signins: { total: 4, site: 2, app: 1, other: 1 }, downloads: { total: 2, site: 1, app: 1, other: 0 }, publicDownloads: { total: 3, site: 1, app: 1, other: 1 } },
  daily: [{ day: "2026-12-10", signups: 1, signins: 2, downloads: 2, publicDownloads: 1 }, { day: "2026-12-09", signups: 0, signins: 2, downloads: 0, publicDownloads: 2 }],
  versions: [{ version: "0.1.12", downloads: 2, accounts: 1, publicDownloads: 3 }],
};
/** The same from a service of before the public downloads, which does not name them. */
const OLDER = structuredClone(STATS);
for (const o of [OLDER.totals, ...OLDER.daily, ...OLDER.versions]) delete o.publicDownloads;
const ACTIVITY = {
  email: "person@example.com",
  accounts: [{ status: "approved", createdAt: "2026-12-10T00:00:00Z", signins: [{ at: "2026-12-10T12:00:00Z", client: "site" }], downloads: [{ at: "2026-12-10T11:59:30Z", version: "0.1.12", file: "Manualyst-0.1.12-arm64.dmg", client: "site" }] }],
};

function fakeStorage(session) {
  const m = new Map(session ? [["manualyst-session", JSON.stringify(session)]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), m };
}
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const errorOf = (code) => {
  const e = FIXTURE.errors.find((x) => x.code === code);
  return json(e.status, { error: e.code, message: e.message });
};
/** A fetch stand-in for the service: `routes` maps "METHOD /path" to an answer; every call is recorded. */
function service(routes) {
  const calls = [];
  const f = async (url, init = {}) => {
    const path = url.replace("https://api.manualyst.com/v1", "");
    calls.push({ path, method: init.method, authorization: init.headers?.authorization });
    const answer = routes[`${init.method} ${path}`];
    if (!answer) throw new TypeError(`no stand-in for ${init.method} ${path}`);
    return typeof answer === "function" ? answer() : answer.clone();
  };
  return Object.assign(f, { calls });
}

describe("public/share/admin.js", () => {
  test("nobody signed in: nothing is asked of the service", async () => {
    const f = service({});
    assert.deepEqual(await adminRead(STATS_PATH, { store: sessionStore(fakeStorage()), fetchImpl: f }), { signedOut: true });
    assert.deepEqual(f.calls, []);
  });

  test("signed in: the account first, then the read with the session's token, and its answer", async () => {
    const f = service({ "GET /account": json(200, ACCOUNT), "GET /admin/stats": json(200, STATS) });
    const r = await adminRead(STATS_PATH, { store: sessionStore(fakeStorage(SESSION)), fetchImpl: f });
    assert.deepEqual(r, { value: STATS });
    assert.deepEqual(f.calls.map((c) => [c.method, c.path, c.authorization]), [["GET", "/account", `Bearer ${SESSION.accessToken}`], ["GET", "/admin/stats", `Bearer ${SESSION.accessToken}`]]);
  });

  test("the service's 403 is the answer to anyone who is not the owner: one sentence, and the session is kept", async () => {
    const storage = fakeStorage(SESSION);
    const f = service({ "GET /account": json(200, ACCOUNT), "GET /admin/stats": errorOf("forbidden") });
    const err = await adminRead(STATS_PATH, { store: sessionStore(storage), fetchImpl: f }).then(() => null, (e) => e);
    assert.ok(err instanceof ApiError);
    assert.equal(err.code, "forbidden");
    assert.deepEqual(failure(err), { state: "refused", text: "This page is for the site's owner." });
    assert.equal(TEXT.notOwner, "This page is for the site's owner.");
    assert.ok(storage.m.has("manualyst-session"), "a refusal signed the person out");
  });

  test("a 401 on the read ends the session; a limit or an outage is said in the service's own words and keeps it", async () => {
    const storage = fakeStorage(SESSION);
    const f = service({ "GET /account": json(200, ACCOUNT), "GET /admin/stats": errorOf("unauthorized") });
    assert.deepEqual(await adminRead(STATS_PATH, { store: sessionStore(storage), fetchImpl: f }), { signedOut: true });
    assert.ok(!storage.m.has("manualyst-session"));
    for (const [code, said] of [["rate_limited", /Too many tries/], ["server_error", /Something went wrong/]]) {
      const kept = fakeStorage(SESSION);
      const g = service({ "GET /account": json(200, ACCOUNT), "GET /admin/stats": errorOf(code) });
      const err = await adminRead(STATS_PATH, { store: sessionStore(kept), fetchImpl: g }).then(() => null, (e) => e);
      assert.equal(failure(err).state, "error", code);
      assert.match(failure(err).text, said);
      assert.ok(kept.m.has("manualyst-session"), code);
    }
  });

  test("the address looked up goes in the request, encoded, and nowhere else", () => {
    assert.equal(STATS_PATH, "/admin/stats");
    assert.equal(activityPath("person@example.com"), "/admin/activity?email=person%40example.com");
    assert.equal(activityPath("o'brien+x@example.com"), "/admin/activity?email=o'brien%2Bx%40example.com");
    assert.equal(activityPath("a&email=b@example.com"), "/admin/activity?email=a%26email%3Db%40example.com");
    for (const file of ["admin.js", "admin-accounts.js"]) {
      const code = readFileSync(join(ROOT, "public", "share", file), "utf8").replace(/^\s*\/\/.*$/gm, "");
      // Nothing is written as markup, kept in storage of its own, or put in the page's address.
      for (const banned of ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "localStorage", "setItem(", "document.cookie", "history.", "location.hash", "location.search", "console.", "confirm(", "alert("]) assert.ok(!code.includes(banned), `${file} uses ${banned}`);
      // And it knows no address: who the owner is, is the service's to say.
      assert.doesNotMatch(code, /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i, file);
    }
  });

  test("only an answer of the service's shape is drawn", () => {
    assert.equal(checkedStats(STATS), STATS);
    assert.equal(checkedActivity(ACTIVITY), ACTIVITY);
    assert.deepEqual(checkedActivity({ email: "nobody@example.com", accounts: [] }), { email: "nobody@example.com", accounts: [] });
    const without = (o, path) => {
      const c = structuredClone(o);
      const keys = path.split(".");
      let at = c;
      for (const k of keys.slice(0, -1)) at = at[k];
      delete at[keys.at(-1)];
      return c;
    };
    for (const path of ["accounts", "accounts.banned", "totals", "totals.signups", "totals.signins.app", "totals.downloads", "days", "daily", "daily.0.day", "daily.1.downloads", "versions", "versions.0.accounts"]) assert.equal(checkedStats(without(STATS, path)), null, path);
    for (const bad of [null, {}, [], "x", { ...STATS, daily: [{ day: "12/10/2026", signups: 0, signins: 0, downloads: 0 }] }, { ...STATS, accounts: { ...STATS.accounts, total: -1 } }, { ...STATS, accounts: { ...STATS.accounts, total: "3" } }]) assert.equal(checkedStats(bad), null);
    for (const path of ["email", "accounts", "accounts.0.status", "accounts.0.createdAt", "accounts.0.signins", "accounts.0.signins.0.at", "accounts.0.downloads.0.file", "accounts.0.downloads.0.client"]) assert.equal(checkedActivity(without(ACTIVITY, path)), null, path);
    assert.equal(checkedActivity({ ...ACTIVITY, accounts: [{ ...ACTIVITY.accounts[0], createdAt: "yesterday" }] }), null);
  });

  test("the downloads without an account may be missing, as from an older service, and are 0 then; there, they are counts", () => {
    assert.equal(checkedStats(OLDER), OLDER);
    assert.ok(totalsLine(OLDER).endsWith("downloads without an account 0 (0 from the site, 0 from the app, 0 other), with one 2 (1 from the site, 1 from the app, 0 other)."), totalsLine(OLDER));
    for (const bad of [-1, "3", 1.5, null]) {
      for (const where of [(s) => (s.totals.publicDownloads = bad), (s) => (s.totals.publicDownloads.app = bad), (s) => (s.daily[1].publicDownloads = bad), (s) => (s.versions[0].publicDownloads = bad)]) {
        const s = structuredClone(STATS);
        where(s);
        assert.equal(checkedStats(s), null, `${bad} in ${where}`);
      }
    }
  });

  test("what it says: the accounts, the 30 days with their clients, a time in UTC, a status in the site's words", () => {
    assert.equal(accountsLine(STATS.accounts), "3 accounts: 1 waiting for approval, 2 approved, 0 paused, 0 banned.");
    assert.equal(accountsLine({ total: 1, pending: 0, approved: 1, suspended: 0, banned: 0 }), "1 account: 0 waiting for approval, 1 approved, 0 paused, 0 banned.");
    assert.equal(totalsLine(STATS), "In the last 30 days: 1 sign-up, sign-ins 4 (2 from the site, 1 from the app, 1 other), downloads without an account 3 (1 from the site, 1 from the app, 1 other), with one 2 (1 from the site, 1 from the app, 0 other).");
    assert.equal(minute("2026-12-10T11:59:30Z"), "2026-12-10 11:59 UTC");
    assert.deepEqual(STATUS_TEXT, { pending: "waiting for approval", approved: "approved", suspended: "paused", banned: "banned" });
  });
});

describe("public/share/admin-accounts.js", () => {
  /** One account and one change's answer, as workers/api/src/admin-accounts.mjs shapes them (its tests pin the shape). */
  const ROW = { id: "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f", email: "them@example.com", status: "pending", createdAt: "2026-12-09T08:00:00Z", lastSignin: "2026-12-10T11:59:30Z", downloads: 1, liveLinks: 2, change: "approve" };
  const DONE = { changed: true, notice: "sent", account: { ...ROW, status: "approved", change: "suspend" } };

  test("the changes are the Worker's own three, and so are the codes only this page gets", () => {
    assert.deepEqual(Object.keys(CHANGES), Object.keys(WORKER_CHANGES));
    assert.deepEqual([...OWNER_CODES].sort(), Object.keys(ADMIN_ERRORS).sort());
    assert.equal(ACCOUNTS_PATH, "/admin/accounts");
    assert.equal(changePath(ROW.id, "approve"), `/admin/accounts/${ROW.id}/approve`);
  });

  test("a change goes out as a POST with the session's token and no body, and each of the page's own codes comes back as itself", async () => {
    const path = changePath(ROW.id, "approve");
    const f = service({ "GET /account": json(200, ACCOUNT), [`POST ${path}`]: json(200, DONE) });
    const sent = {};
    assert.deepEqual(await adminCall("POST", path, { store: sessionStore(fakeStorage(SESSION)), fetchImpl: f, sent }), { value: DONE });
    assert.deepEqual(f.calls.at(-1), { path, method: "POST", authorization: `Bearer ${SESSION.accessToken}` });
    assert.equal(sent.out, true);
    for (const [code, [status, message]] of Object.entries(ADMIN_ERRORS)) {
      const storage = fakeStorage(SESSION);
      const g = service({ "GET /account": json(200, ACCOUNT), [`POST ${path}`]: json(status, { error: code, message }) });
      const err = await adminCall("POST", path, { store: sessionStore(storage), fetchImpl: g }).then(() => null, (e) => e);
      assert.equal(err.code, code);
      // A code that is too old is not a session that is over, nor someone who is not the owner.
      assert.equal(failure(err).state, "error", code);
      assert.ok(storage.m.has("manualyst-session"), code);
    }
    // The account could not even be read: the change never went out.
    const before = {};
    const h = service({ "GET /account": errorOf("server_error") });
    await assert.rejects(adminCall("POST", path, { store: sessionStore(fakeStorage(SESSION)), fetchImpl: h, sent: before }));
    assert.equal(before.out, undefined);
  });

  test("only answers of the service's shape are drawn, and a change's only for the account that was asked for", () => {
    const list = { accounts: [ROW, { ...ROW, status: "banned", lastSignin: null, change: null }], more: false };
    assert.equal(checkedAccounts(list), list);
    assert.ok(checkedAccounts({ accounts: [], more: true }));
    const bad = [
      ...Object.keys(ROW).map((k) => ({ ...ROW, [k]: undefined })),
      { ...ROW, id: "a/../b" }, { ...ROW, id: "" }, { ...ROW, status: "constructor" }, { ...ROW, status: "other" }, { ...ROW, change: "ban" }, { ...ROW, change: "toString" }, { ...ROW, change: ["approve"] },
      { ...ROW, createdAt: "yesterday" }, { ...ROW, lastSignin: "x" }, { ...ROW, downloads: -1 }, { ...ROW, liveLinks: "2" }, { ...ROW, email: 7 }, null, "x",
    ];
    for (const row of bad) {
      assert.equal(checkedAccounts({ accounts: [ROW, row], more: false }), null, JSON.stringify(row));
      assert.equal(checkedChange({ ...DONE, account: row }, ROW.id), null, JSON.stringify(row));
    }
    for (const r of [null, {}, [], { accounts: [ROW] }, { accounts: {}, more: false }, { accounts: [], more: "no" }]) assert.equal(checkedAccounts(r), null, JSON.stringify(r));
    assert.equal(checkedChange(DONE, ROW.id), DONE);
    assert.equal(checkedChange(DONE, "another-id"), null);
    for (const r of [null, {}, { ...DONE, changed: "yes" }, { ...DONE, notice: "maybe" }, { ...DONE, notice: undefined }]) assert.equal(checkedChange(r, ROW.id), null);
  });

  test("what it says: the line, each question with the address and the email, and each outcome", () => {
    assert.equal(detailLine(ROW), "Waiting for approval. Signed up 2026-12-09. Last sign-in 2026-12-10 11:59 UTC. 1 download, 2 live links.");
    assert.equal(detailLine({ ...ROW, status: "suspended", lastSignin: null, downloads: 0, liveLinks: 1 }), "Paused. Signed up 2026-12-09. No sign-in on record. 0 downloads, 1 live link.");
    for (const [change, said] of Object.entries(CHANGES)) {
      assert.ok(said.ask(ROW.email).startsWith(`${said.button} ${ROW.email}?`), change);
      assert.match(said.ask(ROW.email), /The person gets an email/, change);
      assert.equal(CODE_TEXT.why(change, ROW.email), `To ${said.button.toLowerCase()} ${ROW.email}, enter a new code. The last one is more than ten minutes old.`);
    }
    assert.equal(resultText(DONE), "them@example.com is approved now. The email was sent.");
    assert.equal(resultText({ ...DONE, notice: "failed" }), "them@example.com is approved now, but the email was not sent. The admin script's notice command can send it.");
    assert.match(resultText({ ...DONE, notice: "unknown" }), /^them@example\.com is approved now\. The mail service did not answer in time, so the email may not have arrived\. If it did not, the admin script's notice command can send it\.$/);
    assert.equal(resultText({ changed: false, notice: "none", account: { ...ROW, status: "suspended" } }), "Nothing was changed: them@example.com is paused now.");
  });

  test("a failure says whether the change was made: only an answer from the service is a no", () => {
    for (const code of ["mail_not_set", "protected_account", "gone", "rate_limited", "bad_request", "upstream_error"]) assert.match(changeFailure(new ApiError(code), true), /[Nn]othing was changed/, code);
    assert.match(changeFailure(new ApiError("mail_not_set"), true), /RESEND_API_KEY/);
    // It may have been done, and then nothing in the list says that its email did not go.
    const unsure = "The service did not say whether this was done. Read the list again to see. If it was done, the email may not have been sent: the admin script's notice command can send it.";
    for (const code of ["unreachable", "server_error"]) {
      assert.equal(changeFailure(new ApiError(code), true), unsure);
      assert.match(changeFailure(new ApiError(code), false), /^Nothing was changed\. /);
    }
    assert.equal(changeFailure(new TypeError("x"), true), unsure);
  });
});

describe("a page the browser kept and shows again (Back)", () => {
  /** As much of an element as the page's scripts use; `querySelector` gives the same part for the same selector. */
  class Part {
    children = [];
    parts = new Map();
    dataset = {};
    own = "";
    value = "";
    hidden = false;
    get textContent() {
      return this.own + this.children.map((c) => c.textContent).join(" ");
    }
    set textContent(text) {
      this.own = String(text);
      this.children = [];
    }
    /** Every word in this part and in the parts looked up in it, typed ones included. */
    get everything() {
      return [this.textContent, this.value, ...[...this.parts.values()].map((p) => p.everything)].join("\n");
    }
    querySelector(sel) {
      if (!this.parts.has(sel)) this.parts.set(sel, new Part());
      return this.parts.get(sel);
    }
    querySelectorAll() {
      return [];
    }
    append(...els) {
      this.children.push(...els);
    }
    addEventListener() {}
    setAttribute() {}
    focus() {}
  }
  const shown = (persisted) => Object.assign(new Event("pageshow"), { persisted });

  /** Mounts the page in `root`, signed in, with `stats` as the service's answer, and runs `then` on it. */
  async function mounted(stats, then) {
    const storage = fakeStorage(SESSION);
    const win = Object.assign(new EventTarget(), {
      reloads: 0,
      document: { createElement: () => new Part() },
      turnstile: { render: () => "check", reset() {} },
    });
    win.location = { reload: () => win.reloads++ };
    const list = { accounts: [{ id: "id-1", email: "them@example.com", status: "pending", createdAt: "2026-12-09T08:00:00Z", lastSignin: null, downloads: 0, liveLinks: 0, change: "approve" }], more: false };
    const globals = { window: win, sessionStorage: storage, fetch: service({ "GET /account": json(200, ACCOUNT), "GET /admin/stats": stats, "GET /admin/accounts": json(200, list) }) };
    const before = Object.fromEntries(Object.keys(globals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
    for (const [k, value] of Object.entries(globals)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
    try {
      const root = new Part();
      await mountAdmin(root, new Part(), { win });
      await then({ root, win, storage });
    } finally {
      for (const [k, d] of Object.entries(before)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k];
    }
  }
  const pause = () => new Promise((r) => setTimeout(r, 10));

  test("after a sign-out elsewhere it is emptied at once, the list included, and starts over; an ordinary load does neither", () =>
    mounted(json(200, STATS), async ({ root, win, storage }) => {
      for (let i = 0; i < 100 && !root.everything.includes("them@example.com"); i++) await pause();
      assert.equal(root.dataset.adminState, "ready");
      root.querySelector("[data-admin-email]").value = "looked-up@example.com";
      win.dispatchEvent(shown(false));
      assert.equal(win.reloads, 0);
      assert.ok(root.everything.includes("them@example.com"), "the list was not drawn, so this shows nothing");

      storage.removeItem("manualyst-session");
      win.dispatchEvent(shown(true));
      assert.equal(win.reloads, 1);
      assert.equal(root.dataset.adminState, "checking");
      assert.equal(root.querySelector("[data-admin-stats]").hidden, true);
      assert.equal(root.everything.trim(), TEXT.checking);
    }));

  test("an answer that was on its way when the page was left draws nothing once it is back", async () => {
    let answer;
    await mounted(() => new Promise((resolve) => (answer = () => resolve(json(200, STATS)))), async ({ root, win }) => {
      for (let i = 0; i < 100 && !answer; i++) await pause();
      assert.equal(root.dataset.adminState, "loading");
      win.dispatchEvent(shown(true));
      answer();
      for (let i = 0; i < 5; i++) await pause();
      assert.equal(root.dataset.adminState, "checking");
      assert.equal(root.everything.trim(), TEXT.checking);
    });
  });
});

describe("the built page", () => {
  test("is there, and as built holds no number, no address and no sentence about anyone", () => {
    assert.ok(admin, "no /admin in the build");
    const main = admin.root.querySelector("main");
    assert.equal(main.querySelector("h1").text, "Stats");
    assert.equal(main.querySelector("[data-admin-status]").text, TEXT.checking);
    assert.equal(main.querySelector("[data-admin]").getAttribute("data-admin-state"), "checking");
    // The stats are hidden and empty until the service has answered the owner.
    const stats = main.querySelector("[data-admin-stats]");
    assert.notEqual(stats.getAttribute("hidden"), undefined);
    const heads = (table) => main.querySelectorAll(`[data-admin-${table}] thead th`).map((th) => th.text.replaceAll("\u00ad", "").replaceAll("&shy;", ""));
    assert.deepEqual(heads("daily"), ["Day", "Sign-ups", "Sign-ins", "Downloads, no account", "Downloads, signed in"]);
    assert.deepEqual(heads("versions"), ["Version", "Downloads, no account", "Downloads, signed in", "Accounts"]);
    for (const sel of ["[data-admin-accounts]", "[data-admin-totals]", "[data-admin-daily] tbody", "[data-admin-versions] tbody", "[data-admin-activity]", "[data-admin-lookup-status]", "[data-admin-list]", "[data-admin-list-status]", "[data-admin-code-why]", "[data-admin-code-status]"]) assert.equal(main.querySelector(sel).text.trim(), "", sel);
    // The new code is asked for only when the service wants one.
    assert.notEqual(main.querySelector("[data-admin-code]").getAttribute("hidden"), undefined);
    assert.doesNotMatch(admin.html, /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.(?:com|org|net)\b/);
    assert.equal(main.querySelector("[data-admin-email]").getAttribute("placeholder"), undefined);
    assert.equal(main.querySelector("[data-admin-email]").getAttribute("value"), undefined);
    // Without JavaScript it says so.
    assert.match(main.querySelector("noscript").text, /This page needs JavaScript, to sign in\./);
    // It has the sign-in parts of /signin, mounted by its own script.
    const signin = main.querySelector("[data-signin]");
    assert.ok(signin);
    assert.equal(signin.getAttribute("data-auto"), undefined, "the sign-in parts would mount twice");
  });

  test("is for no search engine and no visitor: noindex, in no sitemap, linked from no page, with no site header", () => {
    assert.equal(admin.root.querySelector('meta[name="robots"]').getAttribute("content"), "noindex, nofollow, noarchive");
    assert.equal(header("/admin", "X-Robots-Tag"), "noindex, nofollow, noarchive");
    assert.equal(admin.root.querySelector('meta[name="referrer"]').getAttribute("content"), header("/admin", "Referrer-Policy"));
    assert.ok(!readFileSync(join(DIST, "sitemap.xml"), "utf8").includes("/admin"));
    for (const f of ["llms.txt", "rss.xml", "robots.txt"]) assert.ok(!readFileSync(join(DIST, f), "utf8").includes("/admin"), f);
    for (const p of all) {
      const links = p.root.querySelectorAll("a[href]").map((a) => a.getAttribute("href")).filter((h) => /^(?:https:\/\/manualyst\.com)?\/admin(?:[/?#]|$)/.test(h));
      assert.deepEqual(links, [], `${p.path} links to the owner's page`);
    }
    assert.equal(admin.root.querySelector("header.site-header"), null);
    assert.equal(admin.root.querySelectorAll("[data-account-link]").length, 0);
  });

  test("loads its own script and Turnstile's, nothing inline, and no analytics", () => {
    const scripts = admin.root.querySelectorAll("script").filter((s) => s.getAttribute("type") !== "application/ld+json");
    assert.deepEqual(scripts.map((s) => s.getAttribute("src")), [TURNSTILE_SRC, "/share/admin.js"]);
    for (const s of scripts) assert.equal(s.text.trim(), "", "an inline script, which the page's policy refuses");
    assert.doesNotMatch(admin.html, /\son[a-z]+\s*=\s*["']/i);
    assert.ok(!/analytics\.[\w.]*js/.test(admin.html));
    assert.doesNotMatch(admin.html, /cloudflareinsights/);
    assert.doesNotMatch(admin.html, /@font-face|\.woff2/);
    // The script it loads is the file in public/, as it is.
    for (const file of ["admin.js", "admin-accounts.js"]) assert.equal(readFileSync(join(DIST, "share", file), "utf8"), readFileSync(join(ROOT, "public", "share", file), "utf8"), file);
  });
});
