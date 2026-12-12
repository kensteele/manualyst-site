// admin.test.mjs: the owner's page at /admin (app issue #203), its static side. In Node: public/share/admin.js
// reads the stats under the session's rules (nobody signed in: no request; a 401: the session is over; the
// service's 403: "This page is for the site's owner."), draws only an answer of the service's shape, and says
// what it says. On the build: the page as built holds no number and no address, is noindex, in no sitemap and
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
import { ApiError } from "../../public/share/api.js";
import { sessionStore } from "../../public/share/session.js";
import { STATS_PATH, STATUS_TEXT, TEXT, accountsLine, activityPath, adminRead, checkedActivity, checkedStats, failure, minute, totalsLine } from "../../public/share/admin.js";
import { TURNSTILE_SRC } from "../../public/share/turnstile.js";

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
  totals: { signups: 1, signins: { total: 4, site: 2, app: 1, other: 1 }, downloads: { total: 3, site: 1, app: 1, other: 1 } },
  daily: [{ day: "2026-12-10", signups: 1, signins: 2, downloads: 1 }, { day: "2026-12-09", signups: 0, signins: 2, downloads: 2 }],
  versions: [{ version: "0.1.12", downloads: 3, accounts: 2 }],
};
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
    const code = readFileSync(join(ROOT, "public", "share", "admin.js"), "utf8").replace(/^\s*\/\/.*$/gm, "");
    // Nothing is written as markup, kept in storage of its own, or put in the page's address.
    for (const banned of ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "localStorage", "setItem(", "document.cookie", "history.", "location.hash", "location.search", "console."]) assert.ok(!code.includes(banned), `admin.js uses ${banned}`);
    // And it knows no address: who the owner is, is the service's to say.
    assert.doesNotMatch(code, /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i);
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

  test("what it says: the accounts, the 30 days with their clients, a time in UTC, a status in the site's words", () => {
    assert.equal(accountsLine(STATS.accounts), "3 accounts: 1 waiting for approval, 2 approved, 0 paused, 0 banned.");
    assert.equal(accountsLine({ total: 1, pending: 0, approved: 1, suspended: 0, banned: 0 }), "1 account: 0 waiting for approval, 1 approved, 0 paused, 0 banned.");
    assert.equal(totalsLine(STATS), "In the last 30 days: 1 sign-up, sign-ins 4 (2 from the site, 1 from the app, 1 other), downloads 3 (1 from the site, 1 from the app, 1 other).");
    assert.equal(minute("2026-12-10T11:59:30Z"), "2026-12-10 11:59 UTC");
    assert.deepEqual(STATUS_TEXT, { pending: "waiting for approval", approved: "approved", suspended: "paused", banned: "banned" });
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
    for (const sel of ["[data-admin-accounts]", "[data-admin-totals]", "[data-admin-daily] tbody", "[data-admin-versions] tbody", "[data-admin-activity]", "[data-admin-lookup-status]"]) assert.equal(main.querySelector(sel).text.trim(), "", sel);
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
    assert.ok(!admin.html.includes("analytics.js"));
    assert.doesNotMatch(admin.html, /cloudflareinsights/);
    assert.doesNotMatch(admin.html, /@font-face|\.woff2/);
    // The script it loads is the file in public/, as it is.
    assert.equal(readFileSync(join(DIST, "share", "admin.js"), "utf8"), readFileSync(join(ROOT, "public", "share", "admin.js"), "utf8"));
  });
});
