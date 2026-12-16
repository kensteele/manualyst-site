// stats.test.mjs: the owner's stats (#203): a sign-in row for each successful /v1/auth/verify and nothing
// else (its client; never an IP or a user agent), the 12-month sweep of sign-ins and downloads, the rows
// going with a deleted or banned account, downloads without an account counted apart from an account's, the
// two admin routes (who is an admin, the 403 for everyone else, the limit), and that the admin script's
// `stats` and `activity` read the same data as the routes.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdminError, parseArgs, runAdmin } from "../scripts/admin-core.mjs";
import { ADMIN_CALLS_PER_HOUR, adminEmails } from "../src/admin.mjs";
import { ACTIVITY_ROWS, CLIENTS, KEEP_DAYS, KEEP_SECONDS, STATS_DAYS, downloadClient, readActivity, readStats, signinClient, sweepStats } from "../src/stats.mjs";
import { EMAIL, SITE, SUB, T0, advance, api, captureLogs, cron, done, env, fresh, seedAccount, stubUpstream, token } from "./helpers.mjs";

let calls;
beforeEach(async () => {
  calls = await fresh();
});
afterEach(done);

const NOW = T0 / 1000;
const DAY = 86400;
const OTHER = { id: "sub-2", email: "other@example.com" };
const signins = async () => (await env.DB.prepare("SELECT account_id, at, client FROM signins ORDER BY id").all()).results;
const verify = (json = {}, init = {}) => api("/v1/auth/verify", { method: "POST", json: { email: EMAIL, code: "123456", ...json }, ...init });
const signin = (accountId, at, client = "site") => env.DB.prepare("INSERT INTO signins (account_id, at, client) VALUES (?1, ?2, ?3)").bind(accountId, at, client).run();
const download = (accountId, version, file, at, exp, client = null) =>
  env.DB.prepare("INSERT INTO downloads (account_id, version, file, at, exp, client) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(accountId, version, file, at, exp, client).run();
/** A row as the Worker writes it for a link made without an account; each call is another link. */
let links = 0;
const publicDownload = (version, file, at, client = "site") =>
  env.DB.prepare("INSERT INTO public_downloads (version, file, at, exp, link, client) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(version, file, at, at + 600, `link-${++links}`, client).run();
const count = async (table) => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n;
const sql = async (text) => (await env.DB.prepare(text).all()).results;
const ADMIN = { ADMIN_EMAILS: EMAIL };

describe("a sign-in is noted", () => {
  it("one row per successful verify: the account, the time and the client, from the site, the app and anything else", async () => {
    expect((await verify({}, { origin: SITE })).status).toBe(200);
    advance(60);
    expect((await verify({ client: "app" })).status).toBe(200);
    advance(60);
    expect((await verify()).status).toBe(200);
    expect(await signins()).toEqual([
      { account_id: SUB, at: NOW, client: "site" },
      { account_id: SUB, at: NOW + 60, client: "app" },
      { account_id: SUB, at: NOW + 120, client: "other" },
    ]);
  });

  it("the site is known by its Origin, whatever the body says; an unknown client word is other and never refuses the sign-in", async () => {
    expect((await verify({ client: "app" }, { origin: "https://www.manualyst.com" })).status).toBe(200);
    for (const client of ["site", "APP", "", 7, null, { a: 1 }, "x".repeat(500)]) expect((await verify({ client })).status, JSON.stringify(client).slice(0, 20)).toBe(200);
    expect((await signins()).map((r) => r.client)).toEqual(["site", "other", "other", "other", "other", "other", "other", "other"]);
    expect(signinClient(SITE, "app")).toBe("site");
    expect(signinClient(null, "app")).toBe("app");
    expect(signinClient(null, undefined)).toBe("other");
    expect(signinClient("https://example.com", "app")).toBe("app");
    expect(CLIENTS).toEqual(["site", "app", "other"]);
  });

  it("nothing else writes a row: a wrong code, a refresh, a logout, an account read", async () => {
    stubUpstream({ verify: () => new Response(JSON.stringify({ error_code: "otp_expired" }), { status: 403 }) });
    expect((await verify()).status).toBe(400);
    stubUpstream();
    expect((await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "refresh-token-1" } })).status).toBe(200);
    expect((await api("/v1/account", { auth: true })).status).toBe(200);
    expect((await api("/v1/auth/logout", { method: "POST", auth: true })).status).toBe(204);
    expect(await signins()).toEqual([]);
  });

  it("the table has the account, the time and the client, and no column for anything of the request", async () => {
    const columns = (await env.DB.prepare("SELECT name FROM pragma_table_info('signins') ORDER BY cid").all()).results.map((r) => r.name);
    expect(columns).toEqual(["id", "account_id", "at", "client"]);
    const ip = "203.0.113.99";
    await verify({}, { origin: SITE, ip, headers: { "user-agent": "marker-agent/1.0" } });
    const stored = JSON.stringify((await env.DB.prepare("SELECT * FROM signins").all()).results);
    for (const s of [ip, "marker-agent", EMAIL, "example.com"]) expect(stored.includes(s), s).toBe(false);
    // The client is one of three words: the table refuses any other.
    await expect(signin(SUB, NOW, "browser")).rejects.toThrow();
  });

  it("a banned account gets no row, and neither does a sign-in the Worker refuses", async () => {
    await seedAccount({ status: "banned" });
    expect((await verify()).status).toBe(200);
    expect(await signins()).toEqual([]);
    expect((await verify({ email: "a@mailinator.com" })).status).toBe(400);
    expect(await signins()).toEqual([]);
  });

  it("a count that fails never fails the sign-in: it is logged by where and kind only", async () => {
    // The table is missing, as on a Worker deployed before migration 0004.
    const real = env.DB;
    const noTable = { prepare: (text) => (text.includes("INTO signins") ? real.prepare("INSERT INTO no_such_table (a) VALUES (1)") : real.prepare(text)), batch: (s) => real.batch(s) };
    let r;
    const logs = await captureLogs(async () => {
      r = await verify({}, { vars: { DB: noTable } });
    });
    expect(r.status).toBe(200);
    expect((await r.json()).account.email).toBe(EMAIL);
    expect(logs.split("\n")).toEqual(['{"event":"error","where":"signin.count","kind":"Error"}']);
  });
});

describe("a download's client", () => {
  const headers = (h) => new Headers(h);
  const dmg = "Manualyst-0.1.12-arm64.dmg";
  const zip = "Manualyst-0.1.12-arm64.zip";

  it("site: the download page sent the tab (same-site, or the site's origin as referrer)", () => {
    expect(downloadClient(headers({ "sec-fetch-site": "same-site", "sec-fetch-mode": "navigate" }), dmg)).toBe("site");
    expect(downloadClient(headers({ referer: "https://manualyst.com/" }), dmg)).toBe("site");
    expect(downloadClient(headers({ referer: "https://www.manualyst.com/download/mac" }), zip)).toBe("site");
  });

  it("app: the updater's fetch of its zip, with no browser header at all", () => {
    expect(downloadClient(headers({}), zip)).toBe("app");
    expect(downloadClient(headers({ "user-agent": "Manualyst/0.1.12" }), zip)).toBe("app");
  });

  it("other: everything the route cannot tell", () => {
    expect(downloadClient(headers({}), dmg)).toBe("other");
    expect(downloadClient(headers({ "sec-fetch-site": "none" }), zip)).toBe("other");
    expect(downloadClient(headers({ "sec-fetch-site": "cross-site", referer: "https://example.com/" }), dmg)).toBe("other");
    expect(downloadClient(headers({ referer: "not a url" }), dmg)).toBe("other");
    expect(downloadClient(headers({ referer: "https://manualyst.com.example.org/" }), dmg)).toBe("other");
  });
});

describe("the sweep keeps 12 months", () => {
  it("is 365 days, the number the privacy page's sentence stands on", () => {
    expect(KEEP_DAYS).toBe(365);
    expect(KEEP_SECONDS).toBe(365 * 86400);
  });

  it("deletes sign-in and download rows once they are 12 months old, and keeps younger ones", async () => {
    await seedAccount();
    await signin(SUB, NOW - KEEP_SECONDS, "site");
    await signin(SUB, NOW - KEEP_SECONDS + 1, "app");
    await signin(SUB, NOW, "other");
    await download(SUB, "0.1.11", "Manualyst-0.1.11-arm64.dmg", NOW - KEEP_SECONDS, 1, "site");
    await download(SUB, "0.1.12", "Manualyst-0.1.12-arm64.dmg", NOW - KEEP_SECONDS + 1, 2, null);
    await cron();
    expect((await signins()).map((r) => r.at)).toEqual([NOW - KEEP_SECONDS + 1, NOW]);
    expect((await sql("SELECT version FROM downloads")).map((r) => r.version)).toEqual(["0.1.12"]);
    // The next hour takes the row that has turned 12 months old since.
    advance(3600);
    await cron();
    expect((await signins()).map((r) => r.at)).toEqual([NOW]);
    expect(await count("downloads")).toBe(0);
  });

  it("deletes a download without an account at the same age, with no account there to keep or lose it", async () => {
    const file = "Manualyst-0.1.16-arm64.dmg";
    await publicDownload("0.1.16", file, NOW - KEEP_SECONDS);
    await publicDownload("0.1.16", file, NOW - KEEP_SECONDS + 1);
    await publicDownload("0.1.16", file, NOW - KEEP_SECONDS + DAY);
    const at = async () => (await sql("SELECT at FROM public_downloads ORDER BY at")).map((r) => r.at);
    await cron();
    expect(await at()).toEqual([NOW - KEEP_SECONDS + 1, NOW - KEEP_SECONDS + DAY]);
    advance(3600);
    await cron();
    expect(await at()).toEqual([NOW - KEEP_SECONDS + DAY]);
  });

  it("deletes the sign-in rows of a banned account and of an account that is gone; other accounts keep theirs", async () => {
    await seedAccount();
    await seedAccount({ ...OTHER, status: "banned" });
    await signin(SUB, NOW);
    await signin(OTHER.id, NOW);
    await signin("gone-account", NOW);
    await cron();
    expect(await signins()).toEqual([{ account_id: SUB, at: NOW, client: "site" }]);
  });

  const TABLES = ["signins", "downloads", "public_downloads"];
  const oldRows = async () => Promise.all(TABLES.map(async (table) => (await sql(`SELECT COUNT(*) AS n FROM ${table} WHERE at <= ${NOW - KEEP_SECONDS}`))[0].n));
  for (const [i, table] of TABLES.entries()) {
    it(`a fault in ${table} alone: the other two tables are swept, it is logged once by itself, and the shares' sweep runs`, async () => {
      await seedAccount();
      await signin(SUB, NOW - KEEP_SECONDS);
      await download(SUB, "0.1.11", "Manualyst-0.1.11-arm64.dmg", NOW - KEEP_SECONDS, 1, "site");
      await publicDownload("0.1.16", "Manualyst-0.1.16-arm64.dmg", NOW - KEEP_SECONDS);
      expect(await oldRows()).toEqual([1, 1, 1]);
      const real = env.DB;
      // D1's own refusal, as when the table's migration was not applied yet; batch is there, as in D1.
      const db = { prepare: (text) => real.prepare(text.replace(`DELETE FROM ${table} `, "DELETE FROM no_such_table ")), batch: (statements) => real.batch(statements) };
      const worker = (await import("../src/index.mjs")).default;
      const { createExecutionContext, createScheduledController, waitOnExecutionContext } = await import("cloudflare:test");
      const logs = await captureLogs(async () => {
        const ctx = createExecutionContext();
        await worker.scheduled(createScheduledController({ scheduledTime: Date.now(), cron: "0 * * * *" }), { ...env, DB: db }, ctx);
        await waitOnExecutionContext(ctx);
      });
      expect(await oldRows()).toEqual(TABLES.map((_, j) => (j === i ? 1 : 0)));
      expect(logs.split("\n").sort()).toEqual(['{"event":"error","where":"sweep.stats","kind":"Error"}', '{"event":"sweep","count":0}']);
      // The next hour takes what was left.
      await cron();
      expect(await oldRows()).toEqual([0, 0, 0]);
    });
  }

  it("when several fail, the first one's error is thrown, and only once the others have finished", async () => {
    let finished = false;
    const runs = {
      signins: async () => { throw new RangeError("the first"); },
      downloads: async () => { throw new TypeError("the second"); },
      public_downloads: () => new Promise((resolve) => setTimeout(() => { finished = true; resolve(); }, 20)),
    };
    const db = { prepare: (text) => ({ bind: () => ({ run: runs[/^DELETE FROM (\w+)/.exec(text)[1]] }) }) };
    await expect(sweepStats(db, NOW)).rejects.toThrow(new RangeError("the first"));
    expect(finished).toBe(true);
  });

  it("is work of its own in the Cron Trigger: the shares' sweep failing (D1 or R2 throwing) does not keep old rows", async () => {
    await seedAccount();
    await signin(SUB, NOW - KEEP_SECONDS);
    await signin(SUB, NOW);
    await download(SUB, "0.1.11", "Manualyst-0.1.11-arm64.dmg", NOW - KEEP_SECONDS, 1, "site");
    const real = env.DB;
    // Every statement of the shares' sweep throws at once, as a broken table or bucket would make it.
    const db = {
      prepare: (text) => {
        if (/\bshares\b/.test(text)) throw new Error(`boom ${EMAIL}`);
        return real.prepare(text);
      },
      batch: (statements) => real.batch(statements),
    };
    const worker = (await import("../src/index.mjs")).default;
    const { createExecutionContext, createScheduledController, waitOnExecutionContext } = await import("cloudflare:test");
    const logs = await captureLogs(async () => {
      const ctx = createExecutionContext();
      await worker.scheduled(createScheduledController({ scheduledTime: Date.now(), cron: "0 * * * *" }), { ...env, DB: db }, ctx);
      await waitOnExecutionContext(ctx);
    });
    expect(logs.split("\n")).toEqual(['{"event":"error","where":"sweep","kind":"Error"}']);
    expect((await signins()).map((r) => r.at)).toEqual([NOW]);
    expect(await count("downloads")).toBe(0);
    // And it is registered with the platform by itself: two pieces of work, not one after the other.
    const waiting = [];
    await worker.scheduled(createScheduledController({ scheduledTime: Date.now(), cron: "0 * * * *" }), env, { waitUntil: (p) => waiting.push(p) });
    expect(waiting).toHaveLength(2);
    await captureLogs(() => Promise.all(waiting));
  });
});

describe("the rows go with the account", () => {
  /** admin-core's io on the test's own D1, recording what was printed. */
  function io() {
    const out = { printed: [], ran: [] };
    return Object.assign(out, {
      now: () => Math.floor(Date.now() / 1000),
      print: (line) => out.printed.push(line),
      sql: async (text) => {
        out.ran.push(text);
        return (await env.DB.prepare(text).all()).results;
      },
      r2Delete: async () => {},
      deleteUser: async () => {},
    });
  }
  const admin = async (...argv) => {
    const o = io();
    await runAdmin(parseArgs(argv), o);
    return o;
  };

  it("Delete my account removes its sign-in rows, and only its own", async () => {
    await seedAccount();
    await seedAccount(OTHER);
    await signin(SUB, NOW);
    await signin(OTHER.id, NOW);
    expect((await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" } })).status).toBe(204);
    expect((await signins()).map((r) => r.account_id)).toEqual([OTHER.id]);
  });

  it("a delete still goes through when the sign-in rows cannot be removed: the sweep takes them", async () => {
    await seedAccount();
    await signin(SUB, NOW);
    const real = env.DB;
    const db = { prepare: (text) => (text.includes("FROM signins") ? real.prepare("DELETE FROM no_such_table") : real.prepare(text)), batch: (s) => real.batch(s) };
    let r;
    const logs = await captureLogs(async () => {
      r = await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" }, vars: { DB: db } });
    });
    expect(r.status).toBe(204);
    expect(logs).toContain('{"event":"error","where":"account.signins","kind":"Error"}');
    expect(await count("accounts")).toBe(0);
    expect(await count("signins")).toBe(1);
    await cron();
    expect(await count("signins")).toBe(0);
  });

  it("the admin's delete and ban remove the account's sign-in rows, and only its own", async () => {
    await seedAccount();
    await seedAccount(OTHER);
    await seedAccount({ id: "sub-3", email: "third@example.com" });
    for (const id of [SUB, OTHER.id, "sub-3"]) await signin(id, NOW);
    await admin("delete", EMAIL, "--yes");
    expect((await signins()).map((r) => r.account_id)).toEqual([OTHER.id, "sub-3"]);
    await admin("ban", OTHER.email, "--yes");
    expect((await signins()).map((r) => r.account_id)).toEqual(["sub-3"]);
  });

  it("a ban or a delete whose sign-in rows cannot be removed (no table before migration 0004) still finishes: every account, and the notice", async () => {
    /** An io whose signins statements fail as wrangler does for a missing table, recording the notices. */
    const without = () => {
      const o = io();
      const sql = o.sql;
      o.notified = [];
      o.notify = async (kind, email) => void o.notified.push([kind, email]);
      o.sql = async (text) => {
        if (/\bsignins\b/.test(text)) {
          o.ran.push(text);
          throw new AdminError(`wrangler d1 execute failed:\nno such table: signins: ${text}`);
        }
        return sql(text);
      };
      return o;
    };
    const statuses = async () => (await sql("SELECT id, status FROM accounts ORDER BY id")).map((r) => `${r.id}:${r.status}`);
    // Two accounts hold one address: the first one's failure must not leave the second unbanned.
    await seedAccount();
    await seedAccount({ id: "sub-9", email: EMAIL, status: "pending" });
    await seedAccount(OTHER);
    const ban = without();
    await runAdmin(parseArgs(["ban", EMAIL, "--yes"]), ban);
    expect(await statuses()).toEqual([`${SUB}:banned`, `${OTHER.id}:approved`, "sub-9:banned"]);
    expect(ban.notified).toEqual([["banned", EMAIL]]);
    const said = `the sign-in rows of ${EMAIL} were not removed here (is migration 0004 applied?); the hourly sweep removes them`;
    expect(ban.printed).toEqual([said, said, `banned ${EMAIL}; 0 shares deleted`]);
    expect(ban.ran.filter((t) => t.includes("signins"))).toHaveLength(2);
    // Nothing of wrangler's words (they can repeat the statement) is printed.
    expect(ban.printed.join("\n")).not.toContain("no such table");
    const del = without();
    await runAdmin(parseArgs(["delete", OTHER.email, "--yes"]), del);
    expect(await statuses()).toEqual([`${SUB}:banned`, "sub-9:banned"]);
    expect(del.notified).toEqual([["deleted", OTHER.email]]);
    expect(del.printed).toEqual([said.replace(EMAIL, OTHER.email), `deleted ${OTHER.email}; 0 shares deleted`]);
    // What was left is the sweep's: a banned account's rows, and a deleted one's.
    await signin(SUB, NOW);
    await signin(OTHER.id, NOW);
    await cron();
    expect(await signins()).toEqual([]);
  });

  describe("the admin script's stats and activity", () => {
    const D0 = NOW - (NOW % DAY);
    async function seed() {
      await seedAccount();
      await seedAccount({ ...OTHER, status: "pending" });
      await env.DB.prepare("UPDATE accounts SET created_at = ?1 WHERE id = ?2").bind(D0 - 40 * DAY, OTHER.id).run();
      await signin(SUB, NOW, "site");
      await signin(SUB, NOW - 60, "app");
      await signin(OTHER.id, D0 - DAY + 5, "other");
      await signin(OTHER.id, D0 - 29 * DAY, "site");
      await signin(OTHER.id, D0 - 30 * DAY, "site");
      await download(SUB, "0.1.12", "Manualyst-0.1.12-arm64.dmg", NOW - 30, 1, "site");
      await download(SUB, "0.1.12", "Manualyst-0.1.12-arm64.zip", D0 - DAY + 9, 2, "app");
      await download(OTHER.id, "0.1.12", "Manualyst-0.1.12-x64.dmg", D0 - DAY + 10, 3, null);
      await download(OTHER.id, "0.1.11", "Manualyst-0.1.11-x64.dmg", D0 - 100 * DAY, 4, "site");
    }

    it("stats: accounts by status, each of the last 30 days, the clients, downloads per version", async () => {
      await seed();
      const s = await readStats(sql, NOW);
      expect(s.generatedAt).toBe("2026-12-10T12:00:00Z");
      expect(s.days).toBe(STATS_DAYS);
      expect(s.accounts).toEqual({ total: 2, pending: 1, approved: 1, suspended: 0, banned: 0 });
      expect(s.daily).toHaveLength(30);
      expect(s.daily[0]).toEqual({ day: "2026-12-10", signups: 1, signins: 2, downloads: 1, publicDownloads: 0 });
      expect(s.daily[1]).toEqual({ day: "2026-12-09", signups: 0, signins: 1, downloads: 2, publicDownloads: 0 });
      expect(s.daily[29]).toEqual({ day: "2026-11-11", signups: 0, signins: 1, downloads: 0, publicDownloads: 0 });
      expect(s.daily.slice(2, 29).every((d) => d.signups + d.signins + d.downloads + d.publicDownloads === 0)).toBe(true);
      // The 30 days summed: the sign-in and the sign-up of 30 and 40 days ago are outside them.
      expect(s.totals).toEqual({ signups: 1, signins: { total: 4, site: 2, app: 1, other: 1 }, downloads: { total: 3, site: 1, app: 1, other: 1 }, publicDownloads: { total: 0, site: 0, app: 0, other: 0 } });
      // Per version, over every row still kept.
      expect(s.versions).toEqual([{ version: "0.1.12", downloads: 3, accounts: 2, publicDownloads: 0 }, { version: "0.1.11", downloads: 1, accounts: 1, publicDownloads: 0 }]);
    });

    /** Two account rows and three without an account, of the same two versions. */
    async function seedBoth() {
      await seedAccount();
      await download(SUB, "0.1.15", "Manualyst-0.1.15-arm64.zip", NOW - 60, 1, "app");
      await download(SUB, "0.1.14", "Manualyst-0.1.14-arm64.dmg", D0 - DAY + 9, 2, "site");
      const before = { stats: await readStats(sql, NOW), activity: await readActivity(sql, EMAIL) };
      await publicDownload("0.1.14", "Manualyst-0.1.14-x64.dmg", NOW - 30, "site");
      await publicDownload("0.1.15", "Manualyst-0.1.15-x64.zip", D0 - DAY + 5, "app");
      await publicDownload("0.1.15", "Manualyst-0.1.15-x64.dmg", D0 - 40 * DAY, "other");
      return before;
    }

    it("stats: downloads without an account are counted apart, per day, per client and per version, and no older field moves", async () => {
      const { stats: before } = await seedBoth();
      const s = await readStats(sql, NOW);
      // The one of 40 days ago is outside the 30 days, and still counted under its version.
      expect(s.totals.publicDownloads).toEqual({ total: 2, site: 1, app: 1, other: 0 });
      expect(s.daily.map((d) => d.publicDownloads)).toEqual([1, 1, ...Array(28).fill(0)]);
      expect(s.daily.slice(0, 2).map((d) => d.downloads)).toEqual([1, 1]);
      // 0.1.14 is first by a download without an account: the newest of either kind decides.
      expect(s.versions).toEqual([{ version: "0.1.14", downloads: 1, accounts: 1, publicDownloads: 1 }, { version: "0.1.15", downloads: 1, accounts: 1, publicDownloads: 2 }]);
      expect(before.versions.map((v) => v.version)).toEqual(["0.1.15", "0.1.14"]);
      // Without the three new fields it is the answer of before the three rows, but for that order.
      const { publicDownloads, ...totals } = s.totals;
      const old = { ...s, totals, daily: s.daily.map(({ publicDownloads, ...d }) => d), versions: s.versions.map(({ publicDownloads, ...v }) => v).reverse() };
      const was = { ...before, totals: { ...before.totals }, daily: before.daily.map(({ publicDownloads, ...d }) => d), versions: before.versions.map(({ publicDownloads, ...v }) => v) };
      delete was.totals.publicDownloads;
      expect(old).toEqual(was);
    });

    it("stats: a version that has only downloads without an account is listed, with none and nobody of the older two", async () => {
      await seedBoth();
      await publicDownload("0.1.16", "Manualyst-0.1.16-arm64.zip", NOW - 45, "app");
      // The table holds the client to no list: a word it does not know is other, as for an account's.
      await publicDownload("0.1.17", "Manualyst-0.1.17-arm64.zip", NOW - 90, "browser");
      const s = await readStats(sql, NOW);
      expect(s.versions.map((v) => v.version)).toEqual(["0.1.14", "0.1.16", "0.1.15", "0.1.17"]);
      expect(s.versions[1]).toEqual({ version: "0.1.16", downloads: 0, accounts: 0, publicDownloads: 1 });
      expect(s.totals.publicDownloads).toEqual({ total: 4, site: 1, app: 2, other: 1 });
    });

    it("the stats and downloads commands print both numbers, and only read", async () => {
      await seedBoth();
      await publicDownload("0.1.16", "Manualyst-0.1.16-arm64.zip", NOW - 10, "app");
      const o = await admin("stats");
      expect(o.printed.slice(1, 6)).toEqual([
        "last 30 days: 1 sign-up, sign-ins 0 (0 site, 0 app, 0 other), downloads 2 (1 site, 1 app, 0 other) with an account and 3 (1 site, 2 app, 0 other) without",
        "day         sign-ups  sign-ins  downloads with account  without",
        "2026-12-10         1         0                       1        2",
        "2026-12-09         0         0                       1        1",
        "2026-12-08         0         0                       0        0",
      ]);
      const versions = ["    0  0.1.16  0 accounts; 1 more without an account", "    1  0.1.14  1 account; 1 more without an account", "    1  0.1.15  1 account; 2 more without an account"];
      expect(o.printed.slice(-4)).toEqual(["downloads per version (every row still kept, 12 months):", ...versions]);
      const d = await admin("downloads");
      expect(d.printed).toEqual([...versions, `    2  ${EMAIL}  last 2026-12-10`, "2 downloads with an account, 4 without"]);
      for (const text of [...o.ran, ...d.ran]) expect(text).toMatch(/^SELECT /);
      // One address's are its own: a download without an account belongs to none.
      expect((await admin("downloads", EMAIL)).printed.at(-1)).toBe(`2 downloads by ${EMAIL}`);
    });

    it("activity: is unchanged by downloads without an account, and never reads them", async () => {
      const { activity: before } = await seedBoth();
      expect(before.accounts[0].downloads).toHaveLength(2);
      expect(await readActivity(sql, EMAIL)).toEqual(before);
      expect((await admin("activity", EMAIL)).ran.join("\n")).not.toContain("public_downloads");
    });

    it("the stats command prints those numbers and only reads", async () => {
      await seed();
      const o = await admin("stats");
      expect(o.printed.slice(0, 5)).toEqual([
        "accounts: 2 (1 pending, 1 approved, 0 suspended, 0 banned)",
        "last 30 days: 1 sign-up, sign-ins 4 (2 site, 1 app, 1 other), downloads 3 (1 site, 1 app, 1 other) with an account and 0 (0 site, 0 app, 0 other) without",
        "day         sign-ups  sign-ins  downloads with account  without",
        "2026-12-10         1         2                       1        0",
        "2026-12-09         0         1                       2        0",
      ]);
      expect(o.printed.slice(-3)).toEqual(["downloads per version (every row still kept, 12 months):", "    3  0.1.12  2 accounts; 0 more without an account", "    1  0.1.11  1 account; 0 more without an account"]);
      expect(o.printed).toHaveLength(3 + 30 + 3);
      for (const text of o.ran) expect(text).toMatch(/^SELECT /);
      const err = await runAdmin(parseArgs(["stats", "extra"]), io()).then(() => null, (e) => e);
      expect(err).toBeInstanceOf(AdminError);
      expect(err.exit).toBe(64);
      // An empty database prints zeros, never an error.
      await fresh();
      expect((await admin("stats")).printed.slice(-1)).toEqual(["    none"]);
    });

    it("activity: one address's sign-ins and downloads with their times, newest first, and only reads", async () => {
      await seed();
      expect(await readActivity(sql, EMAIL)).toEqual({
        email: EMAIL,
        accounts: [
          {
            status: "approved",
            createdAt: "2026-12-10T00:00:00Z",
            signins: [{ at: "2026-12-10T12:00:00Z", client: "site" }, { at: "2026-12-10T11:59:00Z", client: "app" }],
            downloads: [
              { at: "2026-12-10T11:59:30Z", version: "0.1.12", file: "Manualyst-0.1.12-arm64.dmg", client: "site" },
              { at: "2026-12-09T00:00:09Z", version: "0.1.12", file: "Manualyst-0.1.12-arm64.zip", client: "app" },
            ],
          },
        ],
      });
      const o = await admin("activity", EMAIL);
      expect(o.printed).toEqual([
        `${EMAIL}: approved, signed up 2026-12-10`,
        "  2 sign-ins",
        "    2026-12-10T12:00Z  site",
        "    2026-12-10T11:59Z  app",
        "  2 downloads",
        "    2026-12-10T11:59Z  site   Manualyst-0.1.12-arm64.dmg",
        "    2026-12-09T00:00Z  app    Manualyst-0.1.12-arm64.zip",
      ]);
      for (const text of o.ran) expect(text).toMatch(/^SELECT /);
      // A download counted before the client was kept reads as other.
      expect((await readActivity(sql, OTHER.email)).accounts[0].downloads[0]).toEqual({ at: "2026-12-09T00:00:10Z", version: "0.1.12", file: "Manualyst-0.1.12-x64.dmg", client: "other" });
      expect((await admin("activity", "nobody@example.com")).printed).toEqual(["No account for nobody@example.com. It appears once that person has signed in."]);
    });

    it("activity: a hostile address never reaches SQL, an apostrophe is data, and stored text cannot drive the terminal", async () => {
      await seed();
      for (const argv of [["activity"], ["activity", "x' OR '1'='1"], ["activity", EMAIL, OTHER.email]]) {
        const o = io();
        const err = await runAdmin(parseArgs(argv), o).then(() => null, (e) => e);
        expect(err, argv.join(" ")).toBeInstanceOf(AdminError);
        expect(err.exit).toBe(64);
        expect(o.ran).toEqual([]);
      }
      await expect(readActivity(sql, "x' OR '1'='1")).rejects.toBeInstanceOf(TypeError);
      expect((await readActivity(sql, "o'brien@example.com")).accounts).toEqual([]);
      await env.DB.prepare("UPDATE downloads SET file = ?1 WHERE account_id = ?2").bind("Manualyst\u001b[2J.dmg\u0007", SUB).run();
      const printed = (await admin("activity", EMAIL)).printed.join("\n");
      expect(printed).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f]/);
      // Two accounts for one address: both are shown.
      await seedAccount({ id: "sub-9", email: EMAIL, status: "pending" });
      expect((await readActivity(sql, EMAIL)).accounts.map((a) => a.status)).toEqual(["approved", "pending"]);
      // No more than ACTIVITY_ROWS of a kind.
      await env.DB.batch(Array.from({ length: ACTIVITY_ROWS + 5 }, (_, i) => env.DB.prepare("INSERT INTO signins (account_id, at, client) VALUES ('sub-9', ?1, 'app')").bind(NOW - i)));
      expect((await readActivity(sql, EMAIL)).accounts[1].signins).toHaveLength(ACTIVITY_ROWS);
    });

    it("the admin routes answer exactly what the commands read", async () => {
      await seed();
      await publicDownload("0.1.16", "Manualyst-0.1.16-arm64.dmg", NOW - 20);
      const stats = await api("/v1/admin/stats", { auth: true, vars: ADMIN });
      expect(stats.status).toBe(200);
      expect(await stats.json()).toEqual(await readStats(sql, NOW));
      const activity = await api(`/v1/admin/activity?email=${encodeURIComponent(OTHER.email)}`, { auth: true, vars: ADMIN });
      expect(activity.status).toBe(200);
      expect(await activity.json()).toEqual(await readActivity(sql, OTHER.email));
    });
  });
});

describe("GET /v1/admin/stats and /v1/admin/activity", () => {
  const FORBIDDEN = { error: "forbidden", message: "Not allowed." };
  const PATHS = ["/v1/admin/stats", `/v1/admin/activity?email=${encodeURIComponent(EMAIL)}`];
  const refusedEverywhere = async (init, why) => {
    for (const path of PATHS) {
      const r = await api(path, init);
      expect(r.status, `${why}: ${path}`).toBe(403);
      expect(await r.json(), `${why}: ${path}`).toEqual(FORBIDDEN);
    }
  };

  it("an admin is listed in ADMIN_EMAILS and approved: both routes answer, never cached, with CORS for the site only", async () => {
    await seedAccount();
    for (const path of PATHS) {
      const r = await api(path, { auth: true, origin: SITE, vars: ADMIN });
      expect(r.status, path).toBe(200);
      expect(r.headers.get("cache-control")).toBe("no-store");
      expect(r.headers.get("access-control-allow-origin")).toBe(SITE);
      expect(r.headers.get("content-type")).toBe("application/json; charset=utf-8");
      await r.text();
    }
    // From the app or a terminal (no Origin) it answers too, with no CORS header; a foreign Origin is refused.
    const plain = await api(PATHS[0], { auth: true, vars: ADMIN });
    expect(plain.status).toBe(200);
    expect(plain.headers.get("access-control-allow-origin")).toBeNull();
    expect((await api(PATHS[0], { auth: true, origin: "https://example.com", vars: ADMIN })).status).toBe(403);
    // The browser's preflight for the Authorization header passes.
    const preflight = await api(PATHS[0], { method: "OPTIONS", origin: SITE, headers: { "access-control-request-method": "GET", "access-control-request-headers": "authorization" } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-headers")).toContain("authorization");
  });

  it("the list is comma separated, takes spaces and capitals, and the token's address is what counts", async () => {
    await seedAccount();
    expect(adminEmails({ ADMIN_EMAILS: ` Other@Example.com , ${EMAIL.toUpperCase()},, not-an-address ` })).toEqual(["other@example.com", EMAIL]);
    expect((await api(PATHS[0], { auth: true, vars: { ADMIN_EMAILS: ` other@example.com , ${EMAIL.toUpperCase()} ` } })).status).toBe(200);
    // The address a request names is never the caller's: an approved stranger asking about the owner is refused.
    await seedAccount(OTHER);
    const stranger = await token({ sub: OTHER.id, email: OTHER.email });
    await refusedEverywhere({ auth: stranger, vars: ADMIN }, "approved but not listed");
  });

  it("403, the Worker's own shape, for everyone else: listed but pending, suspended or banned; approved but not listed; no list", async () => {
    for (const status of ["pending", "suspended", "banned"]) {
      await fresh();
      await seedAccount({ status });
      await refusedEverywhere({ auth: true, vars: ADMIN }, `listed but ${status}`);
    }
    await fresh();
    await seedAccount();
    await refusedEverywhere({ auth: true, vars: { ADMIN_EMAILS: "someone@example.com" } }, "approved but not listed");
    for (const value of [undefined, "", " ", ",", "*", "example.com", "@example.com", 7]) await refusedEverywhere({ auth: true, vars: { ADMIN_EMAILS: value } }, `the var is ${JSON.stringify(value)}`);
    // The committed config names nobody real: with the Worker's own vars the owner's routes are closed.
    expect(env.ADMIN_EMAILS).toBe("owner@example.com");
    await refusedEverywhere({ auth: true }, "the committed placeholder");
    // A first-time caller (no row yet) is pending, so refused.
    await fresh();
    await refusedEverywhere({ auth: true, vars: ADMIN }, "no account row yet");
  });

  it("signed out is 401, and a non-admin learns nothing from a bad request: the 403 comes first", async () => {
    await seedAccount();
    for (const path of PATHS) expect((await api(path, { vars: ADMIN })).status, path).toBe(401);
    for (const path of ["/v1/admin/activity", "/v1/admin/activity?email=nope", "/v1/admin/activity?email=a@example.com&x=1"]) {
      expect((await api(path, { auth: true, vars: { ADMIN_EMAILS: "someone@example.com" } })).status, path).toBe(403);
      expect((await api(path, { auth: true, vars: ADMIN })).status, path).toBe(400);
    }
    // Only GET, and no other path (the accounts list and its buttons are admin-accounts.test.mjs).
    expect((await api("/v1/admin/stats", { method: "POST", auth: true, vars: ADMIN, json: {} })).status).toBe(400);
    expect((await api("/v1/admin/reports", { auth: true, vars: ADMIN })).status).toBe(400);
  });

  it("an address with no account answers an empty list, and an apostrophe in one is data", async () => {
    await seedAccount();
    const r = await api("/v1/admin/activity?email=Nobody%40Example.com", { auth: true, vars: ADMIN });
    expect(await r.json()).toEqual({ email: "nobody@example.com", accounts: [] });
    const quoted = await api(`/v1/admin/activity?email=${encodeURIComponent("o'brien@example.com")}`, { auth: true, vars: ADMIN });
    expect(await quoted.json()).toEqual({ email: "o'brien@example.com", accounts: [] });
    expect(await count("accounts")).toBe(1);
  });

  it("the two routes share one limit per admin account, counted only for an admin", async () => {
    await seedAccount();
    // A refused caller uses up nothing.
    for (let i = 0; i < 3; i++) await api(PATHS[0], { auth: true, vars: { ADMIN_EMAILS: "someone@example.com" } });
    expect(await count("rate_events")).toBe(0);
    for (let i = 0; i < ADMIN_CALLS_PER_HOUR; i++) expect((await api(PATHS[i % 2], { auth: true, vars: ADMIN })).status, `call ${i + 1}`).toBe(200);
    const limited = await api(PATHS[1], { auth: true, vars: ADMIN });
    expect(limited.status).toBe(429);
    expect((await limited.json()).error).toBe("rate_limited");
    advance(3601);
    expect((await api(PATHS[0], { auth: true, vars: ADMIN })).status).toBe(200);
  });

  it("the answers and the logs hold no token, and the logs no address", async () => {
    await seedAccount();
    await signin(SUB, NOW);
    const auth = await token();
    let body = "";
    const logs = await captureLogs(async () => {
      for (const path of PATHS) body += await (await api(path, { auth, vars: ADMIN })).text();
      await api(PATHS[1], { auth, vars: { ADMIN_EMAILS: "someone@example.com" } });
    });
    expect(body.includes(auth)).toBe(false);
    expect(body).not.toContain("download_key");
    expect(logs).toBe("");
  });
});
