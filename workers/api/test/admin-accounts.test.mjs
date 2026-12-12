// admin-accounts.test.mjs: the accounts list of the owner's page and its three buttons (#208): what the list
// holds and its order, who may ask (the same 403 for everyone else, before anything of the request is read),
// the fresh code a change needs, each change and each wrong one, a change that loses a race, the accounts
// that cannot be paused, the notice (the admin script's own, byte for byte) and what happens when it cannot
// be sent, and that no answer or log line gives anything away.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdminError, inline, parseArgs, runAdmin } from "../scripts/admin-core.mjs";
import { ACCOUNTS_LISTED } from "../src/admin-accounts.mjs";
import { ADMIN_CALLS_PER_HOUR } from "../src/admin.mjs";
import { ADMIN_ERRORS, ERRORS } from "../src/errors.mjs";
import worker from "../src/index.mjs";
import { FRESH_CODE_SECONDS, freshCode } from "../src/jwt.mjs";
import { CHANGES, changeFor, mayChange } from "../src/status.mjs";
import { sha256Hex } from "../src/util.mjs";
import { BASE, EMAIL, SITE, SUB, T0, advance, api, captureLogs, done, env, fresh, seedAccount, stubUpstream, token } from "./helpers.mjs";

let calls;
beforeEach(async () => {
  calls = await fresh();
});
afterEach(done);

const NOW = T0 / 1000;
const DAY = 86400;
const THEM = { id: "sub-2", email: "them@example.com" };
const ADMIN = { ADMIN_EMAILS: EMAIL };
const LIST = "/v1/admin/accounts";
const KEY = env.RESEND_API_KEY;
const NOTICES = JSON.parse(env.TEST_NOTICES);

const rows = async (sql, ...values) => (await env.DB.prepare(sql).bind(...values).all()).results;
const statusOf = async (id) => (await rows("SELECT status FROM accounts WHERE id = ?1", id))[0]?.status;
const held = () => rows("SELECT hash, status FROM held_addresses ORDER BY hash");
/** Everything a change could touch. */
const everything = async () => JSON.stringify([await rows("SELECT * FROM accounts ORDER BY id"), await rows("SELECT * FROM held_addresses ORDER BY hash")]);
const post = (id, change, init = {}) => api(`${LIST}/${id}/${change}`, { method: "POST", auth: true, ...init, vars: { ...ADMIN, ...init.vars } });
const list = async (init = {}) => {
  const r = await api(LIST, { auth: true, vars: ADMIN, ...init });
  expect(r.status).toBe(200);
  return r.json();
};
const createdAt = (id, at) => env.DB.prepare("UPDATE accounts SET created_at = ?2 WHERE id = ?1").bind(id, at).run();
const share = (accountId, id, over = {}) =>
  env.DB.prepare("INSERT INTO shares (id, account_id, size, created_at, expires_at, revoked_at, burned_at, delete_token_hash) VALUES (?1, ?2, 40, ?3, ?4, ?5, ?6, 'x')")
    .bind(id, accountId, NOW - 60, over.expires === undefined ? NOW + DAY : over.expires, over.revoked ?? null, over.burned ?? null)
    .run();

describe("GET /v1/admin/accounts", () => {
  it("waiting accounts first, then the newest; each with its sign-up, its last sign-in, its downloads and its live links", async () => {
    await seedAccount();
    await createdAt(SUB, NOW - 100 * DAY);
    const others = [
      ["old-wait", "a@example.com", "pending", NOW - 50 * DAY],
      ["new-wait", "b@example.com", "pending", NOW - 10 * DAY],
      ["paused", "c@example.com", "suspended", NOW - 5 * DAY],
      ["banned", "d@example.com", "banned", NOW - 200 * DAY],
      ["newest", "e@example.com", "approved", NOW - 60],
    ];
    for (const [id, email, status, at] of others) {
      await seedAccount({ id, email, status });
      await createdAt(id, at);
    }
    await env.DB.batch([
      ...[NOW - 30, NOW - 9 * DAY].map((at) => env.DB.prepare("INSERT INTO signins (account_id, at, client) VALUES ('newest', ?1, 'app')").bind(at)),
      ...[1, 2, 3].map((exp) => env.DB.prepare("INSERT INTO downloads (account_id, version, file, at, exp) VALUES ('newest', '0.1.12', 'f', ?1, ?2)").bind(NOW - 5, exp)),
      env.DB.prepare("INSERT INTO downloads (account_id, version, file, at, exp) VALUES ('paused', '0.1.12', 'f', ?1, 9)").bind(NOW - 5),
    ]);
    // Live: one with a day to go and one that never expires. Not live: expired this second, revoked, read once.
    await share("newest", "live-1");
    await share("newest", "live-2", { expires: null });
    await share("newest", "over-1", { expires: NOW });
    await share("newest", "over-2", { revoked: NOW - 1 });
    await share("newest", "over-3", { burned: NOW - 1 });
    await share("paused", "live-3");

    const r = await list();
    expect(r.more).toBe(false);
    expect(r.accounts.map((a) => a.id)).toEqual(["new-wait", "old-wait", "newest", "paused", SUB, "banned"]);
    expect(r.accounts[2]).toEqual({ id: "newest", email: "e@example.com", status: "approved", createdAt: "2026-12-10T11:59:00Z", lastSignin: "2026-12-10T11:59:30Z", downloads: 3, liveLinks: 2, change: "suspend" });
    expect(r.accounts[3]).toEqual({ id: "paused", email: "c@example.com", status: "suspended", createdAt: "2026-12-05T12:00:00Z", lastSignin: null, downloads: 1, liveLinks: 1, change: "unsuspend" });
    expect(r.accounts[0]).toMatchObject({ status: "pending", lastSignin: null, downloads: 0, liveLinks: 0, change: "approve" });
    // The owner's own account has no button, and a banned one has none.
    expect(r.accounts[4]).toMatchObject({ status: "approved", change: null });
    expect(r.accounts[5]).toMatchObject({ status: "banned", change: null });
  });

  it("is cut at the cap and says that there are more; the number of queries does not grow with the accounts", async () => {
    await seedAccount();
    await createdAt(SUB, 1);
    const prepared = [];
    const counting = { prepare: (text) => (prepared.push(text), env.DB.prepare(text)), batch: (s) => env.DB.batch(s) };
    await list({ vars: { ...ADMIN, DB: counting } });
    const forOne = prepared.length;
    await env.DB.batch(Array.from({ length: ACCOUNTS_LISTED - 1 }, (_, i) => env.DB.prepare("INSERT INTO accounts (id, email, status, download_key, created_at) VALUES (?1, ?2, 'approved', ?1, ?3)").bind(`n-${i}`, `n${i}@example.com`, 1000 + i)));
    prepared.length = 0;
    const full = await list({ vars: { ...ADMIN, DB: counting } });
    expect([full.accounts.length, full.more]).toEqual([ACCOUNTS_LISTED, false]);
    expect(prepared.length).toBe(forOne);
    // One more, waiting: it comes first and the oldest falls off the end.
    await seedAccount({ ...THEM, status: "pending" });
    const over = await list();
    expect([over.accounts.length, over.more]).toEqual([ACCOUNTS_LISTED, true]);
    expect(over.accounts[0].id).toBe(THEM.id);
    expect(over.accounts.some((a) => a.id === SUB)).toBe(false);
  });

  it("works with a code of any age: only a change needs a fresh one", async () => {
    await seedAccount();
    expect((await list({ auth: await token({ amr: [{ method: "otp", timestamp: NOW - 30 * DAY }] }) })).accounts).toHaveLength(1);
  });
});

describe("who may ask", () => {
  const FORBIDDEN = { error: "forbidden", message: "Not allowed." };
  // Good and bad requests alike: what is wrong with one is for an admin to hear.
  const REQUESTS = [
    [LIST, "GET"],
    ...["approve", "suspend", "unsuspend"].map((c) => [`${LIST}/${THEM.id}/${c}`, "POST"]),
    [`${LIST}/nobody/approve`, "POST"],
    [`${LIST}/${"x".repeat(65)}/approve`, "POST"],
    [`${LIST}/${THEM.id}/ban`, "POST"],
    [`${LIST}/${THEM.id}/approve?x=1`, "POST"],
    [`${LIST}//`, "POST"],
  ];
  const refused = async (init, why) => {
    const before = await everything();
    for (const [path, method] of REQUESTS) {
      const r = await api(path, { method, ...init });
      expect(r.status, `${why}: ${path}`).toBe(403);
      expect(await r.json(), `${why}: ${path}`).toEqual(FORBIDDEN);
    }
    expect(await everything(), why).toBe(before);
    expect(calls.named("resend"), why).toEqual([]);
    // A refused caller uses up none of the admin's calls.
    expect(await rows("SELECT COUNT(*) AS n FROM rate_events"), why).toEqual([{ n: 0 }]);
  };

  it("signed out is 401 on every route", async () => {
    await seedAccount({ ...THEM, status: "pending" });
    for (const [path, method] of REQUESTS) expect((await api(path, { method, vars: ADMIN })).status, path).toBe(401);
    expect(await statusOf(THEM.id)).toBe("pending");
  });

  it("the same 403 for everyone else: approved but not listed, with a fresh code and with a stale one; no list at all", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const stranger = { id: "sub-3", email: "stranger@example.com" };
    await seedAccount(stranger);
    await refused({ auth: await token({ sub: stranger.id, email: stranger.email }), vars: ADMIN }, "approved but not listed");
    await refused({ auth: await token({ sub: stranger.id, email: stranger.email, amr: ["otp"] }), vars: ADMIN }, "not listed, and no time of the code");
    // Someone waiting for approval cannot approve themselves.
    await refused({ auth: await token({ sub: THEM.id, email: THEM.email }), vars: ADMIN }, "waiting");
    for (const value of [undefined, "", "*", "someone@example.com"]) await refused({ auth: true, vars: { ADMIN_EMAILS: value } }, `the list is ${JSON.stringify(value)}`);
    await refused({ auth: true }, "the committed placeholder");
  });

  it("a listed address whose account is pending, suspended or banned is no admin", async () => {
    for (const status of ["pending", "suspended", "banned"]) {
      calls = await fresh();
      await seedAccount({ status });
      await seedAccount({ ...THEM, status: "pending" });
      await refused({ auth: true, vars: ADMIN }, status);
    }
  });

  it("a foreign or null Origin is refused before anything; the site's is answered, never cached, and its preflight passes", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    for (const origin of ["https://example.com", "null", "http://manualyst.com"]) {
      expect((await post(THEM.id, "approve", { origin })).status, origin).toBe(403);
      expect((await api(LIST, { auth: true, origin, vars: ADMIN })).status, origin).toBe(403);
    }
    expect(await statusOf(THEM.id)).toBe("pending");
    const preflight = await api(`${LIST}/${THEM.id}/approve`, { method: "OPTIONS", origin: SITE, headers: { "access-control-request-method": "POST", "access-control-request-headers": "authorization" } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-methods")).toContain("POST");
    expect(preflight.headers.get("access-control-allow-headers")).toContain("authorization");
    const stale = await token({ amr: [{ method: "otp", timestamp: 1 }] });
    for (const r of [await api(LIST, { auth: true, origin: SITE, vars: ADMIN }), await post(THEM.id, "approve", { origin: SITE, auth: stale }), await post(THEM.id, "approve", { origin: SITE })]) {
      expect(r.headers.get("access-control-allow-origin")).toBe(SITE);
      for (const [k, v] of [["cache-control", "no-store"], ["referrer-policy", "no-referrer"], ["x-robots-tag", "noindex, nofollow, noarchive"], ["x-content-type-options", "nosniff"], ["content-type", "application/json; charset=utf-8"]]) expect(r.headers.get(k), k).toBe(v);
    }
    expect(await statusOf(THEM.id)).toBe("approved");
  });

  it("every admin route shares one limit, and a change past it changes nothing", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const key = await sha256Hex(`admin:${SUB}`);
    await env.DB.batch(Array.from({ length: ADMIN_CALLS_PER_HOUR - 1 }, () => env.DB.prepare("INSERT INTO rate_events (key, at) VALUES (?1, ?2)").bind(key, NOW)));
    await list();
    for (const r of [await post(THEM.id, "approve"), await api(LIST, { auth: true, vars: ADMIN }), await api("/v1/admin/stats", { auth: true, vars: ADMIN })]) {
      expect(r.status).toBe(429);
      expect((await r.json()).error).toBe("rate_limited");
    }
    expect(await statusOf(THEM.id)).toBe("pending");
    expect(calls.named("resend")).toEqual([]);
  });
});

describe("a change needs a fresh code", () => {
  it("freshCode: the newest emailed code, at most ten minutes ago; anything not understood is not fresh", () => {
    expect(FRESH_CODE_SECONDS).toBe(600);
    const otp = (timestamp) => ({ method: "otp", timestamp });
    // Up to 30 seconds ahead is fresh: Supabase's clock may run ahead of ours, as for a token's iat.
    const fresh = [[otp(NOW)], [otp(NOW - 600)], [otp(NOW + 1)], [otp(NOW + 30)],[otp(NOW - 5 * DAY), otp(NOW - 1)], [otp(NOW - 1), otp(NOW - 5 * DAY)], ["otp", otp(NOW)], [{ method: "totp" }, otp(NOW)], [null, otp(NOW)]];
    for (const amr of fresh) expect(freshCode({ amr }, NOW), JSON.stringify(amr)).toBe(true);
    const not = [
      undefined, null, "otp", {}, [], ["otp"], [null], [7],
      [otp(NOW - 601)], [otp(NOW + 31)], [otp(NOW + 31), otp(NOW)],[otp(undefined)], [otp(null)], [otp(String(NOW))], [otp(NOW + 0.5 - 1)],
      [otp(NaN)], [otp(Infinity)], [otp(0)], [otp(-1)], [otp(NOW * 1000)], [otp([NOW])], [otp(true)],
      // Another method's time never stands in for the code's: a refresh, an authenticator app, a password.
      ...["token_refresh", "totp", "password", "email_change", "OTP", "recovery"].map((method) => [otp(NOW - DAY), { method, timestamp: NOW }]),
      // One good entry does not excuse a broken one.
      [otp(NOW), otp("later")],
    ];
    for (const amr of not) expect(freshCode({ amr }, NOW), JSON.stringify(amr)).toBe(false);
    expect(freshCode({}, NOW)).toBe(false);
  });

  it("at ten minutes a change is made, a second later it is refused with a code of its own, and nothing is changed or sent", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const before = await everything();
    for (const amr of [[{ method: "otp", timestamp: NOW - 601 }], ["otp"], [{ method: "otp" }], [{ method: "otp", timestamp: NOW + 31 }]]) {
      const r = await post(THEM.id, "approve", { auth: await token({ amr }) });
      expect(r.status, JSON.stringify(amr)).toBe(403);
      expect(await r.json()).toEqual({ error: "code_too_old", message: "Enter a new code to change an account." });
    }
    expect(await everything()).toBe(before);
    expect(calls.named("resend")).toEqual([]);
    expect((await post(THEM.id, "approve", { auth: await token({ amr: [{ method: "otp", timestamp: NOW - 600 }] }) })).status).toBe(200);
    expect(await statusOf(THEM.id)).toBe("approved");
  });

  it("a token with a phone changes nothing, however new its code: a phone's code is marked otp too, so it may not be the mailbox's", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const before = await everything();
    const amr = [{ method: "otp", timestamp: NOW }];
    for (const phone of ["15555550100", " ", 0, false, [], {}]) expect(freshCode({ amr, phone }, NOW), JSON.stringify(phone)).toBe(false);
    const withPhone = await token({ phone: "15555550100", amr });
    expect((await api(LIST, { auth: withPhone, vars: ADMIN })).status).toBe(200);
    for (const change of Object.keys(CHANGES)) {
      const r = await post(THEM.id, change, { auth: withPhone });
      expect(r.status, change).toBe(403);
      expect((await r.json()).error, change).toBe("code_too_old");
    }
    expect(await everything()).toBe(before);
    expect(calls.named("resend")).toEqual([]);
    // Supabase writes an empty phone in the token of an account that has none: that one is fresh.
    for (const phone of ["", null, undefined]) expect(freshCode({ amr, phone }, NOW), JSON.stringify(phone)).toBe(true);
    expect((await post(THEM.id, "approve", { auth: await token({ phone: "", amr }) })).status).toBe(200);
  });

  it("a code's time a few seconds ahead of our clock still makes the change, as the same token still reads the list", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const auth = await token({ iat: NOW + 30, exp: NOW + 3630, amr: [{ method: "otp", timestamp: NOW + 30 }] });
    expect((await api(LIST, { auth, vars: ADMIN })).status).toBe(200);
    expect((await post(THEM.id, "approve", { auth })).status).toBe(200);
  });

  it("a refreshed session stays as old as its code:the new token's own times do not count", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const amr = [{ method: "otp", timestamp: NOW }];
    advance(3000);
    // As Supabase does it: a new token, issued now, with the sign-in's own amr entry.
    const session = { refresh_token: "refresh-token-2", expires_in: 3600 };
    calls = stubUpstream({ token: async () => new Response(JSON.stringify({ ...session, access_token: await token({ amr }) })) });
    const refreshed = (await (await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "refresh-token-1" } })).json()).session.accessToken;
    expect((await api(LIST, { auth: refreshed, vars: ADMIN })).status).toBe(200);
    const r = await post(THEM.id, "approve", { auth: refreshed });
    expect(r.status).toBe(403);
    expect((await r.json()).error).toBe("code_too_old");
    expect(await statusOf(THEM.id)).toBe("pending");
    // A new code makes a new token, and the change goes through.
    const verified = (await (await api("/v1/auth/verify", { method: "POST", json: { email: EMAIL, code: "123456" } })).json()).session.accessToken;
    expect((await post(THEM.id, "approve", { auth: verified })).status).toBe(200);
    expect(await statusOf(THEM.id)).toBe("approved");
  });
});

describe("approve, suspend and unsuspend", () => {
  it("approve: the account may share, and the answer is the account as it is now", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const r = await post(THEM.id, "approve");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ changed: true, notice: "sent", account: { id: THEM.id, email: THEM.email, status: "approved", createdAt: "2026-12-10T00:00:00Z", lastSignin: null, downloads: 0, liveLinks: 0, change: "suspend" } });
    expect((await (await api("/v1/account", { auth: await token({ sub: THEM.id, email: THEM.email }) })).json()).canShare).toBe(true);
    expect(await held()).toEqual([]);
    expect(await statusOf(SUB)).toBe("approved");
  });

  it("suspend holds through a delete, and unsuspend lifts that: the account, and the address", async () => {
    await seedAccount();
    await seedAccount(THEM);
    await share(THEM.id, "live-1");
    const paused = await (await post(THEM.id, "suspend")).json();
    expect(paused).toMatchObject({ changed: true, notice: "sent", account: { status: "suspended", liveLinks: 1, change: "unsuspend" } });
    expect(await held()).toEqual([{ hash: await sha256Hex(THEM.email), status: "suspended" }]);
    // They delete the account and sign up again: still paused.
    expect((await api("/v1/account", { method: "DELETE", auth: await token({ sub: THEM.id, email: THEM.email }), headers: { "x-confirm": "delete" } })).status).toBe(204);
    const again = await token({ sub: "sub-again", email: THEM.email });
    expect((await (await api("/v1/account", { auth: again })).json()).status).toBe("suspended");
    const resumed = await (await post("sub-again", "unsuspend")).json();
    expect(resumed).toMatchObject({ changed: true, notice: "sent", account: { status: "approved", change: "suspend" } });
    expect(await held()).toEqual([]);
  });

  it("every wrong one changes nothing, sends nothing, and says what the status is", async () => {
    await seedAccount();
    for (const status of ["pending", "approved", "suspended", "banned"]) await seedAccount({ id: `is-${status}`, email: `${status}@example.com`, status });
    const before = await everything();
    let n = 0;
    for (const status of ["pending", "approved", "suspended", "banned"]) {
      for (const change of Object.keys(CHANGES)) {
        if (CHANGES[change].from === status) continue;
        n++;
        const r = await post(`is-${status}`, change);
        expect(r.status, `${change} of ${status}`).toBe(200);
        expect(await r.json(), `${change} of ${status}`).toMatchObject({ changed: false, notice: "none", account: { id: `is-${status}`, status } });
      }
    }
    expect(n).toBe(9);
    expect(await everything()).toBe(before);
    expect(calls.named("resend")).toEqual([]);
  });

  it("an id or a word that is none is 400, an account that is not there 404, and neither touches anything", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const before = await everything();
    for (const id of ["", "%20", "a%20b", "x'--", "x%27%20OR%20%271%27=%271", "..%2f", "x".repeat(65), encodeURIComponent(THEM.email), "%00"]) {
      const r = await post(id, "approve");
      expect(r.status, id).toBe(400);
      expect((await r.json()).error, id).toBe("bad_request");
    }
    for (const change of ["", "ban", "delete", "Approve", "approved", "constructor", "toString", "__proto__"]) expect((await post(THEM.id, change)).status, change).toBe(400);
    expect((await post(THEM.id, "approve?force=1")).status).toBe(400);
    for (const method of ["GET", "DELETE", "PUT"]) expect((await api(`${LIST}/${THEM.id}/approve`, { method, auth: true, vars: ADMIN })).status, method).toBe(400);
    expect((await api(LIST, { method: "POST", auth: true, vars: ADMIN, json: {} })).status).toBe(400);
    const gone = await post("sub-nobody", "approve");
    expect(gone.status).toBe(404);
    expect(await gone.json()).toEqual({ error: "gone", message: "That account no longer exists." });
    expect(await everything()).toBe(before);
  });

  it("the owner's own account and every address in ADMIN_EMAILS cannot be paused; another admin can be approved", async () => {
    const vars = { ADMIN_EMAILS: `${EMAIL}, Second@Example.com ` };
    await seedAccount();
    await seedAccount({ id: "sub-second", email: "second@example.com", status: "pending" });
    // The same person's other account, under the owner's own address.
    await seedAccount({ id: "sub-twin", email: EMAIL });
    expect((await (await post("sub-second", "approve", { vars })).json()).account).toMatchObject({ status: "approved", change: null });
    const before = await everything();
    calls.length = 0;
    for (const id of [SUB, "sub-second", "sub-twin"]) {
      const r = await post(id, "suspend", { vars });
      expect(r.status, id).toBe(403);
      expect(await r.json(), id).toEqual({ error: "protected_account", message: "The owner's account cannot be paused here." });
    }
    expect(await everything()).toBe(before);
    expect(calls.named("resend")).toEqual([]);
    expect((await list({ vars })).accounts.map((a) => a.change)).toEqual([null, null, null]);
  });

  it("the admin script and the page make the same change: the same rules, the same rows, the same notice", async () => {
    expect(Object.keys(CHANGES).map((c) => [c, CHANGES[c].from, CHANGES[c].to, CHANGES[c].notice])).toEqual([["approve", "pending", "approved", "approved"], ["suspend", "approved", "suspended", "suspended"], ["unsuspend", "suspended", "approved", "unsuspended"]]);
    expect([changeFor("banned"), changeFor("pending"), mayChange("constructor", undefined), mayChange("approve", "suspended")]).toEqual([null, "approve", false, false]);
    for (const [change, { from, notice }] of Object.entries(CHANGES)) {
      const after = {};
      for (const side of ["page", "script"]) {
        calls = await fresh();
        await seedAccount();
        await seedAccount({ ...THEM, status: from });
        if (from === "suspended") await env.DB.prepare("INSERT INTO held_addresses (hash, status, held_at) VALUES (?1, 'suspended', 1)").bind(await sha256Hex(THEM.email)).run();
        let told;
        if (side === "page") {
          expect((await post(THEM.id, change)).status).toBe(200);
          told = Object.keys(NOTICES).filter((kind) => NOTICES[kind].subject === JSON.parse(calls.named("resend")[0].body).subject);
        } else {
          const io = { now: () => NOW, print: () => {}, sql: async (text) => (await env.DB.prepare(text).all()).results, notify: async (kind, to) => (told = [kind, to]) };
          await runAdmin(parseArgs([change, THEM.email]), io);
          expect(told.pop()).toBe(THEM.email);
        }
        expect(told, `${side} ${change}`).toEqual([notice]);
        after[side] = await everything();
      }
      expect(after.page, change).toBe(after.script);
    }
  });

  it("the script's SQL is the page's with the values written in: quoted, in one pass, and none forgotten", () => {
    expect(inline("a = ?1 AND b = ?2 OR a = ?1", ["it's ?2 $& $1", 7])).toBe("a = 'it''s ?2 $& $1' AND b = 7 OR a = 'it''s ?2 $& $1'");
    expect(inline("x = ?1", ["7"])).toBe("x = '7'");
    expect(inline("x = ?10", Array.from({ length: 10 }, (_, i) => i + 1))).toBe("x = 10");
    expect(() => inline("x = ?2", ["a"])).toThrow();
  });
});

describe("a change that loses a race", () => {
  /** A database in which `first` happens between the Worker's look at the account and its change. */
  const overtaken = (first) => {
    let done = false;
    return {
      prepare: (text) => env.DB.prepare(text),
      batch: async (statements) => {
        if (!done) {
          done = true;
          await first();
        }
        return env.DB.batch(statements);
      },
    };
  };
  const sql = (text, ...values) => () => env.DB.prepare(text).bind(...values).run();

  it("the other change stands, the hold included; nothing is sent, and the answer says what the status is now", async () => {
    const cases = [
      ["pending", "approve", "banned"],
      ["pending", "approve", "approved"],
      ["approved", "suspend", "banned"],
      ["approved", "suspend", "suspended"],
      ["suspended", "unsuspend", "banned"],
      ["suspended", "unsuspend", "approved"],
    ];
    for (const [from, change, now] of cases) {
      calls = await fresh();
      await seedAccount();
      await seedAccount({ ...THEM, status: from });
      const DB = overtaken(sql("UPDATE accounts SET status = ?2 WHERE id = ?1", THEM.id, now));
      const r = await post(THEM.id, change, { vars: { DB } });
      expect(r.status, `${change} / ${now}`).toBe(200);
      expect(await r.json(), `${change} / ${now}`).toMatchObject({ changed: false, notice: "none", account: { status: now } });
      expect(await statusOf(THEM.id)).toBe(now);
      expect(await held(), `${change} / ${now}`).toEqual([]);
      expect(calls.named("resend")).toEqual([]);
    }
  });

  it("the person deletes the account meanwhile: gone, and the suspension held for the address is not lifted", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "suspended" });
    const theirs = await token({ sub: THEM.id, email: THEM.email });
    const DB = overtaken(() => api("/v1/account", { method: "DELETE", auth: theirs, headers: { "x-confirm": "delete" } }));
    const r = await post(THEM.id, "unsuspend", { vars: { DB } });
    expect(r.status).toBe(404);
    expect(await held()).toEqual([{ hash: await sha256Hex(THEM.email), status: "suspended" }]);
    expect(calls.named("resend")).toEqual([]);
  });

  it("the address changes meanwhile: the change was decided for the old one, so it is not made", async () => {
    await seedAccount();
    await seedAccount(THEM);
    const r = await post(THEM.id, "suspend", { vars: { DB: overtaken(sql("UPDATE accounts SET email = 'moved@example.com' WHERE id = ?1", THEM.id)) } });
    expect(await r.json()).toMatchObject({ changed: false, account: { email: "moved@example.com", status: "approved" } });
    expect(await held()).toEqual([]);
    expect(calls.named("resend")).toEqual([]);
  });

  it("two tabs at once: one change and one notice", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const auth = await token();
    const answers = await Promise.all((await Promise.all([1, 2, 3].map(() => post(THEM.id, "approve", { auth })))).map((r) => r.json()));
    expect(answers.map((a) => a.changed).sort()).toEqual([false, false, true]);
    for (const a of answers) expect(a.account.status).toBe("approved");
    expect(calls.named("resend")).toHaveLength(1);
  });

  /** The admin script on the test's D1. `before` and `after` run around the statement that sets the status. */
  async function script(argv, { before = async () => {}, after = async (rows) => rows } = {}) {
    const r = { printed: [], told: [], ran: [], err: null };
    const io = {
      now: () => NOW,
      print: (line) => r.printed.push(line),
      notify: async (kind, to) => r.told.push([kind, to]),
      sql: async (text) => {
        r.ran.push(text);
        const sets = text.startsWith("UPDATE accounts SET status");
        if (sets) await before();
        const found = (await env.DB.prepare(text).all()).results;
        return sets ? after(found) : found;
      },
    };
    r.err = await runAdmin(parseArgs(argv), io).then(() => null, (e) => e);
    return r;
  }
  const STARTS = Object.entries(CHANGES).map(([change, { from, to, notice }]) => ({ change, from, to, notice }));

  it("the script: the page, or the person, was first, with any change or a delete: it says that it changed nothing, exits 1 and mails nobody", async () => {
    for (const { change, from, to } of STARTS) {
      // The same change made on the page (which has sent the notice), another one, and the account deleted.
      for (const [what, first, now] of [["the same", sql("UPDATE accounts SET status = ?2 WHERE id = ?1", THEM.id, to), to], ["a ban", sql("UPDATE accounts SET status = 'banned' WHERE id = ?1", THEM.id), "banned"], ["a delete", sql("DELETE FROM accounts WHERE id = ?1", THEM.id), undefined]]) {
        await fresh();
        await seedAccount({ ...THEM, status: from });
        const r = await script([change, THEM.email], { before: first });
        expect(r.err, `${change} / ${what}`).toBeInstanceOf(AdminError);
        expect(r.err.exit, `${change} / ${what}`).toBe(1);
        expect(r.err.message, `${change} / ${what}`).toBe(`The status of ${THEM.email} was not changed here: the account was ${from} when this command read it, and has been changed or deleted since. No notice was sent. Look with \`accounts\`, and run the command again if it is still right.`);
        expect(r.told, `${change} / ${what}`).toEqual([]);
        expect(r.printed, `${change} / ${what}`).toEqual([]);
        expect(await statusOf(THEM.id), `${change} / ${what}`).toBe(now);
      }
    }
  });

  it("the script: what the page does right after its change takes nothing back, so it says what it did and sends its one notice", async () => {
    for (const { change, from, notice } of STARTS) {
      await fresh();
      await seedAccount({ ...THEM, status: from });
      const r = await script([change, THEM.email], {
        after: async (rows) => {
          await env.DB.prepare("UPDATE accounts SET status = 'banned'").run();
          return rows;
        },
      });
      expect(r.err, change).toBeNull();
      expect(r.told, change).toEqual([[notice, THEM.email]]);
      expect(r.printed, change).toHaveLength(1);
      // Nothing is asked after the change: a look that fails there would lose the notice.
      expect(r.ran.at(-1), change).toMatch(/^UPDATE accounts SET status = .* RETURNING id$/);
    }
  });

  it("the script: the change is made and its answer is lost, or is not this account's: it may have been made, how to look, and the notice by hand", async () => {
    const lost = [
      ["wrangler failed", () => { throw new AdminError("wrangler d1 execute failed:\nno network"); }, "wrangler d1 execute failed:\nno network\n"],
      ["not JSON", () => { throw new SyntaxError("Unexpected token marker"); }, ""],
      ["no rows at all", () => undefined, ""],
      ["another id", () => [{ id: "sub-9" }], ""],
      ["no id", () => [{}], ""],
      ["two rows", () => [{ id: THEM.id }, { id: THEM.id }], ""],
    ];
    for (const { change, from, to, notice } of STARTS) {
      for (const [what, after, cause] of lost) {
        await fresh();
        await seedAccount({ ...THEM, status: from });
        const r = await script([change, THEM.email], { after });
        expect(await statusOf(THEM.id), `${change} / ${what}`).toBe(to);
        expect(r.err, `${change} / ${what}`).toBeInstanceOf(AdminError);
        expect(r.err.exit, `${change} / ${what}`).toBe(4);
        expect(r.err.message, `${change} / ${what}`).toBe(
          `${cause}It is not known whether ${THEM.email} was changed: it was ${from} and may be ${to} now. No notice was sent. Look with \`accounts\`: if it is still ${from}, run the command again; if it is ${to}, running it again sends no notice, so send it with \`npm run admin -- notice ${notice} ${THEM.email} --yes\` if one is owed.`,
        );
        expect(r.told, `${change} / ${what}`).toEqual([]);
        expect(r.printed, `${change} / ${what}`).toEqual([]);
      }
    }
    // The rerun of an approve that was made claims no change, and says how to send the notice.
    await fresh();
    await seedAccount(THEM);
    const again = await script(["approve", THEM.email]);
    expect([again.err, again.told, again.ran.length]).toEqual([null, [], 1]);
    expect(again.printed).toEqual([`${THEM.email} was approved already: nothing was changed and no notice was sent; use \`npm run admin -- notice approved ${THEM.email} --yes\` if one is owed`]);
  });

  it("the script: the address's hold fails before the status is set: the account is as it was, and it says so", async () => {
    for (const { change, from } of STARTS.filter((s) => s.change !== "approve")) {
      await fresh();
      await seedAccount({ ...THEM, status: from });
      const told = [];
      const io = {
        now: () => NOW,
        print: () => {},
        notify: async (kind) => told.push(kind),
        sql: async (text) => {
          if (/^(INSERT INTO|DELETE FROM) held_addresses/.test(text)) throw new AdminError("wrangler d1 execute failed:\nno network");
          return (await env.DB.prepare(text).all()).results;
        },
      };
      const err = await runAdmin(parseArgs([change, THEM.email]), io).then(() => null, (e) => e);
      expect(err.exit, change).toBe(1);
      expect(err.message, change).toBe(`wrangler d1 execute failed:\nno network\nThe status of ${THEM.email} was not changed, and no notice was sent. Run the command again.`);
      expect(await statusOf(THEM.id), change).toBe(from);
      expect(told, change).toEqual([]);
    }
  });
});

describe("the notice", () => {
  it("is the script's own, byte for byte, in one request with the same sender, Reply-To and User-Agent, and a limit", async () => {
    await seedAccount();
    for (const [change, { from, notice }] of Object.entries(CHANGES)) {
      await env.DB.prepare("DELETE FROM accounts WHERE id = ?1").bind(THEM.id).run();
      await seedAccount({ ...THEM, status: from });
      calls.length = 0;
      expect((await (await post(THEM.id, change)).json()).notice, change).toBe("sent");
      const sent = calls.named("resend");
      expect(sent, change).toHaveLength(1);
      expect(sent[0].headers).toMatchObject({ authorization: `Bearer ${KEY}`, "content-type": "application/json", "user-agent": "manualyst-admin" });
      expect(JSON.parse(sent[0].body), change).toEqual({ from: "Manualyst <no-reply@mail.manualyst.com>", to: [THEM.email], ...NOTICES[notice], reply_to: "support@manualyst.com" });
    }
    expect(NOTICES.approved.html).toContain("Your account is approved");
  });

  it("no mail key: refused with a code of its own and nothing changed; a newline after the key is no matter", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const before = await everything();
    for (const value of [undefined, "", "  \n", 7, "re_a\nb", "re_–key"]) {
      const r = await post(THEM.id, "approve", { vars: { RESEND_API_KEY: value } });
      expect(r.status, JSON.stringify(value)).toBe(503);
      expect(await r.json()).toEqual({ error: "mail_not_set", message: "Nothing was changed: the service has no mail key, so the person could not be told." });
    }
    expect(await everything()).toBe(before);
    expect(calls.named("resend")).toEqual([]);
    expect((await (await post(THEM.id, "approve", { vars: { RESEND_API_KEY: `${KEY}\n` } })).json()).notice).toBe("sent");
    expect(calls.named("resend")[0].headers.authorization).toBe(`Bearer ${KEY}`);
  });

  it("a send that fails after the change: the change stands, the answer says so, and the log says neither who nor why", async () => {
    const words = `no such recipient ${THEM.email} with ${KEY}`;
    const timeout = () => {
      throw Object.assign(new Error(words), { name: "TimeoutError" });
    };
    const cases = [
      [() => new Response(words, { status: 422 }), "failed", '{"event":"admin.notice","kind":"refused","status":422}'],
      [() => new Response(words, { status: 500 }), "failed", '{"event":"admin.notice","kind":"refused","status":500}'],
      [() => { throw new TypeError(words); }, "failed", '{"event":"admin.notice","kind":"unreachable","status":0}'],
      [timeout, "unknown", '{"event":"admin.notice","kind":"timeout","status":0}'],
    ];
    for (const [resend, notice, line] of cases) {
      await fresh();
      calls = stubUpstream({ resend });
      await seedAccount();
      await seedAccount({ ...THEM, status: "pending" });
      let r;
      const logs = await captureLogs(async () => {
        r = await post(THEM.id, "approve");
      });
      expect(r.status).toBe(200);
      const text = await r.text();
      expect(JSON.parse(text)).toMatchObject({ changed: true, notice, account: { status: "approved" } });
      expect(text).not.toContain("recipient");
      expect(await statusOf(THEM.id)).toBe("approved");
      expect(logs).toBe(line);
      expect(calls.named("resend")).toHaveLength(1);
    }
  });

  it("goes out even when the page is closed before the answer: the platform is asked to wait for the whole change", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    const waiting = [];
    const request = new Request(`${BASE}${LIST}/${THEM.id}/approve`, { method: "POST", headers: { authorization: `Bearer ${await token()}` } });
    const r = await worker.fetch(request, { ...env, ...ADMIN }, { waitUntil: (p) => waiting.push(p) });
    expect(waiting).toHaveLength(1);
    await waiting[0];
    expect(calls.named("resend")).toHaveLength(1);
    expect(r.status).toBe(200);
  });
});

describe("nothing is given away", () => {
  it("a change that works logs nothing, and no answer holds a token, a key or another account", async () => {
    await seedAccount();
    await seedAccount({ ...THEM, status: "pending" });
    await seedAccount({ id: "sub-3", email: "third@example.com", status: "pending" });
    const auth = await token();
    let bodies = "";
    const logs = await captureLogs(async () => {
      for (const change of ["approve", "approve", "suspend", "unsuspend", "nonsense"]) bodies += await (await post(THEM.id, change, { auth })).text();
      bodies += await (await post(SUB, "suspend", { auth })).text();
    });
    expect(logs).toBe("");
    for (const s of [auth, KEY, "third@example.com", "sub-3", "dk-", "download_key"]) expect(bodies.includes(s), s).toBe(false);
    const listed = await (await api(LIST, { auth, vars: ADMIN })).text();
    for (const s of [auth, KEY, "dk-", "download_key", "quota", "can_keep"]) expect(listed.includes(s), s).toBe(false);
  });

  it("these routes' codes are their own: the contract's table does not have them, and an unknown code is still server_error", () => {
    expect(Object.keys(ADMIN_ERRORS).sort()).toEqual(["code_too_old", "mail_not_set", "protected_account"]);
    for (const code of Object.keys(ADMIN_ERRORS)) expect(Object.hasOwn(ERRORS, code), code).toBe(false);
  });
});
