// accounts.test.mjs: the account object (statuses, the mode, quotas and overrides, usage), deleting an
// account, and the admin commands (scripts/admin-core.mjs) run against the same local D1 and R2 the
// Worker uses, so a ban or a takedown is checked through the Worker's own answers.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdminError, MAX_SHARE_BYTES, parseArgs, quote, runAdmin } from "../scripts/admin-core.mjs";
import { HOLD_SQL } from "../src/accounts.mjs";
import { burn } from "../src/shares.mjs";
import { sha256Hex } from "../src/util.mjs";
import { EMAIL, SUB, advance, api, cron, done, env, fixture, fresh, seedAccount, stubUpstream, token, upload } from "./helpers.mjs";

let calls;
beforeEach(async () => {
  calls = await fresh();
});
afterEach(done);

const account = async (init = {}) => (await api("/v1/account", { auth: true, ...init })).json();
const objects = async () => (await env.SHARES.list()).objects.map((o) => o.key).sort();

describe("GET /v1/account", () => {
  it("makes the row on the first call: pending, with the default quotas, the address in lower case", async () => {
    const a = await (await api("/v1/account", { auth: await token({ email: "Person@Example.com" }) })).json();
    expect(a).toEqual({
      id: SUB, email: EMAIL, status: "pending", mode: "approved-only", canShare: false, canKeep: false, canDownload: true,
      quota: { maxShareBytes: 3145728, sharesPerDay: 100, maxTotalBytes: 500000000 },
      usage: { sharesToday: 0, liveShares: 0, totalBytes: 0 },
      createdAt: "2026-12-10T12:00:00Z",
    });
    advance(100);
    expect((await account()).createdAt).toBe("2026-12-10T12:00:00Z");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM accounts").first()).n).toBe(1);
  });

  it("statuses and the mode decide canShare and canDownload as the contract's table says", async () => {
    await seedAccount({ status: "pending" });
    const table = { pending: [false, true, true], approved: [true, true, true], suspended: [false, false, true], banned: [false, false, false] };
    expect(Object.keys(fixture.statuses)).toEqual(Object.keys(table));
    for (const [status, [approvedOnly, open, download]] of Object.entries(table)) {
      await env.DB.prepare("UPDATE accounts SET status = ?1").bind(status).run();
      expect(await account(), status).toMatchObject({ status, mode: "approved-only", canShare: approvedOnly, canDownload: download });
      expect(await account({ vars: { SHARE_MODE: "open" } }), status).toMatchObject({ status, mode: "open", canShare: open, canDownload: download });
    }
  });

  it("shows the account's overrides and canKeep", async () => {
    await seedAccount({ canKeep: 1, maxShareBytes: 1000, sharesPerDay: 5, maxTotalBytes: 9000 });
    expect(await account()).toMatchObject({ canKeep: true, quota: { maxShareBytes: 1000, sharesPerDay: 5, maxTotalBytes: 9000 } });
  });

  it("usage counts today's uploads and the live shares' bytes", async () => {
    await seedAccount();
    const a = await upload({ size: 100 });
    await upload({ size: 200, query: "?once=1" });
    await upload({ size: 300, query: "?expires=1d" });
    expect((await account()).usage).toEqual({ sharesToday: 3, liveShares: 3, totalBytes: 600 });
    await api(`/v1/shares/${a.id}`, { method: "DELETE", headers: { "x-delete-token": a.deleteToken } });
    expect((await account()).usage).toEqual({ sharesToday: 3, liveShares: 2, totalBytes: 500 });
    advance(86400);
    expect((await account()).usage).toEqual({ sharesToday: 0, liveShares: 1, totalBytes: 200 });
  });

  it("a changed address replaces the kept one, unless the new one is a throwaway", async () => {
    await seedAccount();
    expect((await account({ auth: await token({ email: "New.Name@example.com" }) })).email).toBe("new.name@example.com");
    expect((await env.DB.prepare("SELECT email FROM accounts").first()).email).toBe("new.name@example.com");
    const r = await api("/v1/account", { auth: await token({ email: "x@mailinator.com" }) });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toBe("throwaway_email");
    expect((await env.DB.prepare("SELECT email FROM accounts").first()).email).toBe("new.name@example.com");
  });

  it("needs a token", async () => {
    const r = await api("/v1/account");
    expect(r.status).toBe(401);
  });
});

describe("DELETE /v1/account", () => {
  it("without X-Confirm: delete nothing happens", async () => {
    await seedAccount();
    await upload();
    for (const headers of [{}, { "x-confirm": "yes" }]) {
      const r = await api("/v1/account", { method: "DELETE", auth: true, headers });
      expect(r.status).toBe(400);
    }
    expect(await objects()).toHaveLength(1);
    expect(calls.named("adminDelete")).toHaveLength(0);
    expect((await api("/v1/account", { method: "DELETE", headers: { "x-confirm": "delete" } })).status).toBe(401);
  });

  it("deletes the shares' bytes and records, the row, and the Supabase user (with the secret key)", async () => {
    await seedAccount({ canKeep: 1 });
    await seedAccount({ id: "other-sub", email: "other@example.com" });
    const mine = [await upload(), await upload({ query: "?expires=never" }), await upload({ query: "?once=1" })];
    const theirs = await upload({ auth: await token({ sub: "other-sub", email: "other@example.com" }) });
    const r = await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" } });
    expect(r.status).toBe(204);
    expect(await objects()).toEqual([`exp/${theirs.id}`]);
    expect((await env.DB.prepare("SELECT id FROM accounts").all()).results).toEqual([{ id: "other-sub" }]);
    expect((await env.DB.prepare("SELECT id FROM shares").all()).results).toEqual([{ id: theirs.id }]);
    const [del] = calls.named("adminDelete");
    expect(del.method).toBe("DELETE");
    expect(del.path).toBe(`/auth/v1/admin/users/${SUB}`);
    expect(del.headers.apikey).toBe(env.SUPABASE_SECRET_KEY);
    for (const s of mine) expect((await api(`/v1/shares/${s.id}`)).status).toBe(404);
    expect((await api(`/v1/shares/${theirs.id}`)).status).toBe(200);
  });

  const remove = (init = {}) => api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" }, ...init });
  const count = async (table) => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n;

  it("when Supabase cannot delete the user the account stays, its shares already revoked; a user already gone there is fine", async () => {
    await seedAccount();
    const share = await upload();
    stubUpstream({ adminDelete: () => new Response("{}", { status: 500 }) });
    expect((await remove()).status).toBe(502);
    expect(await count("accounts")).toBe(1);
    expect(await count("deleted_accounts")).toBe(0);
    // The shares stopped opening before Supabase was asked, and the sweep deletes their bytes.
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(404);
    expect(await objects()).toHaveLength(1);
    await cron();
    expect(await objects()).toEqual([]);
    stubUpstream({ adminDelete: () => new Response("{}", { status: 404 }) });
    expect((await remove()).status).toBe(204);
    expect(await count("accounts")).toBe(0);
  });

  it("when R2 fails after the sign-in is gone, the records stay revoked with no account, and the sweep finishes the job", async () => {
    await seedAccount();
    const share = await upload();
    const broken = { delete: () => { throw new Error("r2 down"); } };
    expect((await remove({ vars: { SHARES: broken } })).status).toBe(500);
    expect(await count("accounts")).toBe(0);
    expect(calls.named("adminDelete")).toHaveLength(1);
    const row = await env.DB.prepare("SELECT revoked_at, bytes_deleted_at FROM shares").first();
    expect(row.revoked_at).not.toBeNull();
    expect(row.bytes_deleted_at).toBeNull();
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(404);
    expect(await objects()).toHaveLength(1);
    await cron();
    expect(await objects()).toEqual([]);
  });

  it("a deleted account's token cannot make the row again; its id is forgotten after two hours", async () => {
    await seedAccount();
    // The longest-lived token the Worker accepts: an hour (plus the 30 s of leeway).
    const auth = await token({ exp: Math.floor(Date.now() / 1000) + 3630 });
    expect((await remove({ auth })).status).toBe(204);
    for (const [path, init] of [["/v1/account", {}], ["/v1/shares", {}], ["/v1/shares", { method: "POST", headers: { "content-type": "application/octet-stream" }, body: new Uint8Array(64) }], ["/v1/account", { method: "DELETE", headers: { "x-confirm": "delete" } }]]) {
      const r = await api(path, { auth, ...init });
      expect(r.status, `${init.method || "GET"} ${path}`).toBe(401);
      expect((await r.json()).error).toBe("unauthorized");
    }
    expect(await count("accounts")).toBe(0);
    expect(await count("deleted_accounts")).toBe(1);
    // Another person is not affected.
    expect((await api("/v1/account", { auth: await token({ sub: "someone-else", email: "else@example.com" }) })).status).toBe(200);
    advance(7199);
    await cron();
    expect(await count("deleted_accounts")).toBe(1);
    advance(1);
    await cron();
    expect(await count("deleted_accounts")).toBe(0);
    // With the id forgotten the old token is long past its hour, so it still cannot make the row; and
    // a token made to last longer than an hour is never accepted in the first place (jwt.test.mjs).
    expect((await api("/v1/account", { auth })).status).toBe(401);
    expect((await api("/v1/account", { auth: await token({ iat: Math.floor(Date.now() / 1000) - 7200, exp: Math.floor(Date.now() / 1000) + 600 }) })).status).toBe(401);
    expect(await count("accounts")).toBe(1); // only "someone-else"
  });

  it("a ban outlives a self-delete: the address is kept only as a hash, a new account for it starts banned, and it gets no code", async () => {
    await seedAccount({ status: "banned" });
    expect((await remove()).status).toBe(204);
    const kept = (await env.DB.prepare("SELECT hash, status FROM held_addresses").all()).results;
    expect(kept).toEqual([{ hash: await sha256Hex(EMAIL), status: "banned" }]);
    // Signing up again gives a new Supabase user, so a new sub: it starts banned.
    const again = await token({ sub: "new-sub-after-delete", email: " Person@Example.com" });
    expect(await (await api("/v1/account", { auth: again })).json()).toMatchObject({ status: "banned", canShare: false, canDownload: false });
    expect((await api("/v1/shares", { method: "POST", auth: again, vars: { SHARE_MODE: "open" }, headers: { "content-type": "application/octet-stream" }, body: new Uint8Array(64) })).status).toBe(403);
    const code = await api("/v1/auth/code", { method: "POST", json: { email: "PERSON@example.com" } });
    expect(code.status).toBe(403);
    expect(await code.json()).toEqual({ error: "banned", message: "This account can no longer share." });
    expect(calls.named("otp")).toHaveLength(0);
    expect((await api("/v1/auth/code", { method: "POST", json: { email: "other@example.com" } })).status).toBe(202);
  });

  it("deleting an approved or pending account remembers no address", async () => {
    await seedAccount();
    expect((await remove()).status).toBe(204);
    expect(await count("held_addresses")).toBe(0);
    expect(await (await api("/v1/account", { auth: await token({ sub: "new-sub" }) })).json()).toMatchObject({ status: "pending" });
  });

  it("a suspension outlives a self-delete too: a new account for the address starts suspended, and still gets its code", async () => {
    await seedAccount({ status: "suspended" });
    expect((await remove()).status).toBe(204);
    expect((await env.DB.prepare("SELECT hash, status FROM held_addresses").all()).results).toEqual([{ hash: await sha256Hex(EMAIL), status: "suspended" }]);
    const again = await token({ sub: "new-sub-after-delete" });
    expect(await (await api("/v1/account", { auth: again })).json()).toMatchObject({ status: "suspended", canShare: false, canDownload: true });
    const refused = await api("/v1/shares", { method: "POST", auth: again, vars: { SHARE_MODE: "open" }, headers: { "content-type": "application/octet-stream" }, body: new Uint8Array(64) });
    expect((await refused.json()).error).toBe("suspended");
    // A suspended person may sign in: only a ban stops the code.
    expect((await api("/v1/auth/code", { method: "POST", json: { email: EMAIL } })).status).toBe(202);
  });

  it("a ban held for an address is never weakened to a suspension", async () => {
    await env.DB.prepare(HOLD_SQL).bind(await sha256Hex(EMAIL), "banned", 1).run();
    await env.DB.prepare(HOLD_SQL).bind(await sha256Hex(EMAIL), "suspended", 2).run();
    expect((await env.DB.prepare("SELECT status FROM held_addresses").first()).status).toBe("banned");
    await env.DB.prepare(HOLD_SQL).bind(await sha256Hex("other@example.com"), "suspended", 1).run();
    await env.DB.prepare(HOLD_SQL).bind(await sha256Hex("other@example.com"), "banned", 2).run();
    expect((await env.DB.prepare("SELECT status FROM held_addresses WHERE hash = ?1").bind(await sha256Hex("other@example.com")).first()).status).toBe("banned");
  });

  it("an account that moves to a banned address is banned, in D1 and on its next request", async () => {
    await seedAccount();
    await env.DB.prepare(HOLD_SQL).bind(await sha256Hex("bad@example.com"), "banned", 1).run();
    expect(await (await api("/v1/account", { auth: await token({ email: "bad@example.com" }) })).json()).toMatchObject({ email: "bad@example.com", status: "banned" });
    // Stored, not only said in that one answer.
    expect(await env.DB.prepare("SELECT email, status FROM accounts").first()).toEqual({ email: "bad@example.com", status: "banned" });
    const refused = await api("/v1/shares", { method: "POST", auth: await token({ email: "bad@example.com" }), vars: { SHARE_MODE: "open" }, headers: { "content-type": "application/octet-stream" }, body: new Uint8Array(64) });
    expect(refused.status).toBe(403);
    expect((await refused.json()).error).toBe("banned");
  });

  it("an account that moves to a suspended address is suspended, unless it is banned already", async () => {
    await seedAccount();
    await env.DB.prepare(HOLD_SQL).bind(await sha256Hex("paused@example.com"), "suspended", 1).run();
    await api("/v1/account", { auth: await token({ email: "paused@example.com" }) });
    expect((await env.DB.prepare("SELECT status FROM accounts").first()).status).toBe("suspended");
    await env.DB.prepare("UPDATE accounts SET status = 'banned', email = ?1").bind(EMAIL).run();
    await api("/v1/account", { auth: await token({ email: "paused@example.com" }) });
    expect((await env.DB.prepare("SELECT status FROM accounts").first()).status).toBe("banned");
  });

  describe("an account whose address changes while the owner changes it (app #213)", () => {
    const MOVED = "moved@example.com";
    /** A database in which `first` happens just before the request stores the account's new address. */
    const overtaken = (first) => {
      let done = false;
      const before = async () => {
        if (!done) await first();
        done = true;
      };
      const wrap = (stmt) => ({
        bind: (...values) => wrap(stmt.bind(...values)),
        ...Object.fromEntries(["first", "all", "run"].map((how) => [how, async (...args) => (await before(), stmt[how](...args))])),
      });
      return { prepare: (text) => (text.startsWith("UPDATE accounts SET email") ? wrap(env.DB.prepare(text)) : env.DB.prepare(text)), batch: (s) => env.DB.batch(s) };
    };
    const set = (status) => () => env.DB.prepare("UPDATE accounts SET status = ?1").bind(status).run();
    const hold = (status) => async () => env.DB.prepare(HOLD_SQL).bind(await sha256Hex(MOVED), status, 1).run();
    const stored = () => env.DB.prepare("SELECT email, status FROM accounts").first();
    const move = async (DB, path = "/v1/account", init = {}) => api(path, { ...init, auth: await token({ email: MOVED }), vars: { DB, ...init.vars } });

    it("a pause or a ban that lands after the account was read stays, and this very request is answered as paused or banned", async () => {
      for (const status of ["suspended", "banned"]) {
        await fresh();
        await seedAccount();
        expect(await (await move(overtaken(set(status)))).json(), status).toMatchObject({ email: MOVED, status, canShare: false });
        expect(await stored(), status).toEqual({ email: MOVED, status });
        // An upload is refused, not only the account said to be paused.
        await fresh();
        await seedAccount();
        const r = await move(overtaken(set(status)), "/v1/shares", { method: "POST", vars: { SHARE_MODE: "open" }, headers: { "content-type": "application/octet-stream" }, body: new Uint8Array(64) });
        expect([r.status, (await r.json()).error], status).toEqual([403, status]);
      }
    });

    it("so does an approval or a resume, and a hold put on the new address just then is taken along, never weakening a ban", async () => {
      await fresh();
      await seedAccount({ status: "pending" });
      expect(await (await move(overtaken(set("approved")))).json()).toMatchObject({ email: MOVED, status: "approved" });
      for (const [from, held, want] of [["approved", "suspended", "suspended"], ["approved", "banned", "banned"], ["suspended", "banned", "banned"], ["banned", "suspended", "banned"]]) {
        await fresh();
        await seedAccount({ status: from });
        expect(await (await move(overtaken(hold(held)))).json(), `${from} / ${held}`).toMatchObject({ status: want });
        expect(await stored(), `${from} / ${held}`).toEqual({ email: MOVED, status: want });
      }
    });

    it("an address that is not held leaves every status as it is; an account deleted just then is signed out, not made again", async () => {
      for (const status of ["pending", "approved", "suspended", "banned"]) {
        await fresh();
        await seedAccount({ status });
        expect(await (await move(env.DB)).json(), status).toMatchObject({ email: MOVED, status });
      }
      await fresh();
      await seedAccount();
      expect((await move(overtaken(() => env.DB.prepare("DELETE FROM accounts").run()))).status).toBe(401);
      expect(await stored()).toBeNull();
    });
  });

  it("a share made while Supabase is being asked does not outlive the delete,and a share with no account is gone", async () => {
    await seedAccount();
    const before = await upload();
    let during;
    stubUpstream({
      adminDelete: async () => {
        // The first revoke has run; the account row is still there, so this upload succeeds.
        during = await upload();
        return new Response("{}", { status: 200 });
      },
    });
    // R2 fails afterwards, so the records are still there to look at.
    expect((await remove({ vars: { SHARES: { delete: () => { throw new Error("r2 down"); } } } })).status).toBe(500);
    expect(during.id).toBeTruthy();
    const left = (await env.DB.prepare("SELECT id, revoked_at IS NOT NULL AS revoked FROM shares ORDER BY created_at, id").all()).results;
    expect(left.map((r) => r.id).sort()).toEqual([before.id, during.id].sort());
    expect(left.map((r) => r.revoked)).toEqual([1, 1]);
    for (const s of [before, during]) expect((await api(`/v1/shares/${s.id}`)).status).toBe(404);
    await cron();
    expect(await objects()).toEqual([]);

    // Even a record left behind, not revoked, with its bytes, answers gone once its account is gone.
    const t = Math.floor(Date.now() / 1000);
    for (const [id, once] of [["orphan-share-00000000A", 0], ["orphan-share-00000000B", 1]]) {
      // A real id's shape, so it is the missing account that makes it gone, not the id.
      expect(id).toMatch(new RegExp(fixture.link.idPattern));
      await env.DB.prepare("INSERT INTO shares (id, account_id, size, once, created_at, expires_at, delete_token_hash) VALUES (?1, 'no-such-account', 40, ?2, ?3, ?4, 'x')").bind(id, once, t, t + 86400).run();
      await env.SHARES.put(`exp/${id}`, new Uint8Array(40));
      expect((await api(`/v1/shares/${id}`)).status, id).toBe(404);
    }
    // The burn statement by itself refuses it too.
    expect(await burn(env.DB, "orphan-share-00000000B", t)).toBeNull();
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM shares WHERE burned_at IS NOT NULL").first()).n).toBe(0);
    expect(await objects()).toHaveLength(2);
  });

  it("a token whose email is not an address's shape is refused, and nothing is stored", async () => {
    for (const email of ["not an address", "a@b", "<script>@example.com", `${"a".repeat(70)}@example.com`]) {
      const r = await api("/v1/account", { auth: await token({ email, sub: "odd-sub" }) });
      expect(r.status, email).toBe(401);
    }
    expect(await count("accounts")).toBe(0);
  });
});

describe("the admin commands", () => {
  /** admin-core's io on the test's own D1 and R2, recording what was printed and deleted. */
  function io({ failR2 = false, failNotify = false } = {}) {
    const out = { printed: [], ran: [], deletedUsers: [], r2: [], ready: [], notified: [] };
    // What the accounts of an address are at this moment: a notice is recorded with it, to show that
    // the check comes before the change and the notice after it.
    const statuses = async (email) => (await env.DB.prepare("SELECT status FROM accounts WHERE email = ?1 ORDER BY id").bind(email).all()).results.map((r) => r.status).join(",");
    return Object.assign(out, {
      // Records how many changing statements had run when the command asked whether a notice can go.
      notifyReady: () => {
        out.ready.push(out.ran.filter((sql) => !sql.startsWith("SELECT")).length);
      },
      notify: async (kind, email) => {
        out.notified.push([kind, email, await statuses(email), out.printed.length]);
        if (failNotify) throw new AdminError("the notice was not sent", 4);
      },
      now: () => Math.floor(Date.now() / 1000),
      print: (line) => out.printed.push(line),
      sql: async (sql) => {
        out.ran.push(sql);
        return (await env.DB.prepare(sql).all()).results;
      },
      r2Delete: async (key) => {
        out.r2.push(key);
        if (failR2) throw new AdminError("wrangler r2 object delete failed");
        await env.SHARES.delete(key);
      },
      deleteUser: async (sub) => {
        out.deletedUsers.push(sub);
      },
    });
  }
  const admin = async (...argv) => {
    const o = io();
    await runAdmin(parseArgs(argv), o);
    return o;
  };
  const fails = async (exit, ...argv) => {
    const o = io();
    const err = await (async () => runAdmin(parseArgs(argv), o))().then(() => null, (e) => e);
    expect(err, argv.join(" ")).toBeInstanceOf(AdminError);
    expect(err.exit, argv.join(" ")).toBe(exit);
    return { err, o };
  };
  const status = async () => (await env.DB.prepare("SELECT status FROM accounts WHERE id = ?1").bind(SUB).first())?.status;

  it("approve: only an account that has signed in once; then it may share", async () => {
    await fails(1, "approve", EMAIL);
    await api("/v1/account", { auth: true });
    expect((await account()).canShare).toBe(false);
    const o = await admin("approve", " Person@Example.com ");
    expect(o.printed).toEqual([`approved ${EMAIL} (was pending)`]);
    expect((await account()).canShare).toBe(true);
    expect((await upload()).id).toBeTruthy();
  });

  it("suspend and unsuspend: sharing pauses, shares stay", async () => {
    await seedAccount();
    const share = await upload();
    await admin("suspend", EMAIL);
    expect(await status()).toBe("suspended");
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(200);
    await admin("unsuspend", EMAIL);
    expect(await status()).toBe("approved");
    await fails(1, "unsuspend", EMAIL);
  });

  it("ban: needs --yes; then the account is banned and its shares' bytes are deleted at once", async () => {
    await seedAccount({ canKeep: 1 });
    await seedAccount({ id: "other-sub", email: "other@example.com" });
    const mine = [await upload(), await upload({ query: "?expires=never" })];
    const theirs = await upload({ auth: await token({ sub: "other-sub", email: "other@example.com" }) });
    const { err } = await fails(3, "ban", EMAIL);
    expect(err.message).toContain("--yes");
    expect(await status()).toBe("approved");
    expect(await objects()).toHaveLength(3);

    const o = await admin("ban", EMAIL, "--yes");
    expect(o.printed).toEqual([`banned ${EMAIL}; 2 shares deleted`]);
    expect(await status()).toBe("banned");
    expect(await objects()).toEqual([`exp/${theirs.id}`]);
    expect(o.r2.sort()).toEqual([`exp/${mine[0].id}`, `keep/${mine[1].id}`].sort());
    for (const s of mine) expect((await api(`/v1/shares/${s.id}`)).status).toBe(404);
    expect((await api("/v1/shares", { method: "POST", auth: true, headers: { "content-type": "application/octet-stream" }, body: new Uint8Array(64) })).status).toBe(403);
    // A ban is final.
    await fails(1, "approve", EMAIL);
    await fails(1, "suspend", EMAIL);
  });

  it("a notice (#201): one for each real change of status, as the command's last step; none on a repeat, without --yes, or when no account changed", async () => {
    await api("/v1/account", { auth: true });
    // [kind, address, the account's status when the notice goes, lines printed by then]
    let o = await admin("approve", EMAIL);
    expect(o.notified).toEqual([["approved", EMAIL, "approved", 1]]);
    // The check that a notice can be sent comes before any statement that changes something.
    expect(o.ready).toEqual([0]);
    o = await admin("approve", EMAIL);
    expect(o.notified).toEqual([]);
    expect(o.ready).toEqual([]);
    expect(o.printed).toEqual([`${EMAIL} was approved already: nothing was changed and no notice was sent; use \`npm run admin -- notice approved ${EMAIL} --yes\` if one is owed`]);

    o = await admin("suspend", EMAIL);
    expect(o.notified).toEqual([["suspended", EMAIL, "suspended", 1]]);
    expect(o.ready).toEqual([0]);
    expect((await fails(1, "suspend", EMAIL)).o.notified).toEqual([]);
    // approve is not a way out of a suspension: it would leave the address held as suspended, to come
    // back after a delete. It refuses, changes nothing, and points to unsuspend.
    const refused = await fails(1, "approve", EMAIL);
    expect(refused.err.message).toContain("`unsuspend` it instead");
    expect(refused.o.ran.filter((sql) => !sql.startsWith("SELECT"))).toEqual([]);
    expect(refused.o.notified).toEqual([]);
    expect(await status()).toBe("suspended");
    expect((await env.DB.prepare("SELECT status FROM held_addresses").all()).results).toEqual([{ status: "suspended" }]);
    o = await admin("unsuspend", EMAIL);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM held_addresses").first()).n).toBe(0);
    expect(o.notified).toEqual([["unsuspended", EMAIL, "approved", 1]]);
    expect(o.ready).toEqual([0]);
    expect((await fails(1, "unsuspend", EMAIL)).o.notified).toEqual([]);

    const share = await upload();
    expect((await fails(3, "ban", EMAIL)).o.notified).toEqual([]);
    o = await admin("ban", EMAIL, "--yes");
    // After the shares are deleted, and a ban never waits on whether mail can be sent.
    expect(o.notified).toEqual([["banned", EMAIL, "banned", 1]]);
    expect(o.r2).toEqual([`exp/${share.id}`]);
    expect(o.ready).toEqual([]);
    o = await admin("ban", EMAIL, "--yes");
    expect(o.notified).toEqual([]);
    // The rerun says that no notice went and how to send one by hand.
    expect(o.printed).toEqual([`banned ${EMAIL}; 0 shares deleted`, `no notice was sent: ${EMAIL} was banned already; use \`npm run admin -- notice banned ${EMAIL} --yes\` if one is owed`]);
    // An address with no account: nobody to tell. An unban sends nothing either.
    o = await admin("ban", "nobody@example.com", "--yes");
    expect(o.printed).toHaveLength(1);
    expect(o.notified).toEqual([]);
    expect((await admin("unban", EMAIL)).notified).toEqual([]);
    expect((await admin("quota", EMAIL, "--shares-per-day", "5")).notified).toEqual([]);

    expect((await fails(3, "delete", EMAIL)).o.notified).toEqual([]);
    o = await admin("delete", EMAIL, "--yes");
    expect(o.notified).toEqual([["deleted", EMAIL, "", 1]]);
    expect(o.ready).toEqual([0]);
    expect(o.deletedUsers).toEqual([SUB]);
    // A rerun of the delete finds no account, and says how to send the notice if it is still owed.
    const again = await fails(1, "delete", EMAIL, "--yes");
    expect(again.err.message).toContain(`no notice was sent; if this account was deleted by a run that failed partway, use \`npm run admin -- notice deleted ${EMAIL} --yes\``);
    expect(again.o.notified).toEqual([]);
  });

  it("a notice by hand (#201): `notice <kind> <email> --yes` asks for that notice and touches no table", async () => {
    await seedAccount();
    for (const kind of ["approved", "suspended", "unsuspended", "banned", "deleted"]) {
      // For an account as it is, and for an address with none (a deleted account has no row).
      for (const email of [EMAIL, "gone@example.com"]) {
        const o = await admin("notice", kind, email, "--yes");
        expect(o.notified, kind).toEqual([[kind, email, email === EMAIL ? "approved" : "", 0]]);
        expect(o.ready, kind).toEqual([0]);
        expect(o.ran, kind).toEqual([]);
      }
    }
    expect((await fails(3, "notice", "banned", EMAIL)).o.notified).toEqual([]);
    expect((await fails(64, "notice", "unbanned", EMAIL, "--yes")).o.notified).toEqual([]);
    expect((await fails(64, "notice", "banned", EMAIL, "--yes", "--no-email")).o.notified).toEqual([]);
    expect(await status()).toBe("approved");
    // A failed send is the io's error, as for any notice.
    const o = io({ failNotify: true });
    const err = await runAdmin(parseArgs(["notice", "banned", EMAIL, "--yes"]), o).then(() => null, (e) => e);
    expect(err.exit).toBe(4);
  });

  it("a notice (#201): a suspension lifted for an address with no account tells nobody, and two banned accounts get one notice", async () => {
    await seedAccount();
    await admin("suspend", EMAIL);
    await admin("delete", EMAIL, "--yes");
    const o = await admin("unsuspend", EMAIL);
    expect(o.printed[0]).toContain("no account now");
    expect(o.notified).toEqual([]);
    expect(o.ready).toEqual([]);
    await seedAccount({ id: "sub-a", email: "two@example.com" });
    await seedAccount({ id: "sub-b", email: "two@example.com", status: "pending" });
    expect((await admin("ban", "two@example.com", "--yes")).notified).toEqual([["banned", "two@example.com", "banned,banned", 1]]);
  });

  it("a notice (#201) that fails leaves the change made", async () => {
    await api("/v1/account", { auth: true });
    for (const [argv, after] of [[["approve", EMAIL], "approved"], [["suspend", EMAIL], "suspended"], [["unsuspend", EMAIL], "approved"], [["ban", EMAIL, "--yes"], "banned"], [["delete", EMAIL, "--yes"], undefined]]) {
      const o = io({ failNotify: true });
      const err = await runAdmin(parseArgs(argv), o).then(() => null, (e) => e);
      expect(err, argv[0]).toBeInstanceOf(AdminError);
      expect(err.exit, argv[0]).toBe(4);
      expect(o.notified, argv[0]).toHaveLength(1);
      expect(await status(), argv[0]).toBe(after);
      // The command had said what it did before the notice was tried.
      expect(o.printed, argv[0]).toHaveLength(1);
    }
  });

  it("delete: needs --yes; deletes the Supabase user, the shares and the row", async () => {
    await seedAccount();
    const share = await upload();
    await fails(3, "delete", EMAIL);
    expect(await status()).toBe("approved");
    const o = await admin("delete", EMAIL, "--yes");
    expect(o.deletedUsers).toEqual([SUB]);
    expect(await status()).toBeUndefined();
    expect(await objects()).toEqual([]);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM shares").first()).n).toBe(0);
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(404);
  });

  /** Download rows as the Worker writes them (#192): one per signed link that was fetched. */
  const countDownload = (accountId, version, file, at, exp) =>
    env.DB.prepare("INSERT INTO downloads (account_id, version, file, at, exp) VALUES (?1, ?2, ?3, ?4, ?5)").bind(accountId, version, file, at, exp).run();
  const DAY1 = Math.floor(Date.parse("2026-12-10T12:00:00Z") / 1000);

  it("downloads: the counts per version and per account, or one address's by file", async () => {
    await seedAccount();
    await seedAccount({ id: "sub-2", email: "other@example.com", status: "pending" });
    expect((await admin("downloads")).printed).toEqual(["0 downloads with an account, 0 without"]);
    await countDownload(SUB, "0.1.11", "Manualyst-0.1.11-arm64.dmg", DAY1, 1);
    await countDownload(SUB, "0.1.12", "Manualyst-0.1.12-arm64.zip", DAY1 + 86400, 2);
    await countDownload(SUB, "0.1.12", "Manualyst-0.1.12-arm64.zip", DAY1 + 2 * 86400, 3);
    await countDownload("sub-2", "0.1.12", "Manualyst-0.1.12-x64.dmg", DAY1 + 86400, 4);
    expect((await admin("downloads")).printed).toEqual([
      "    3  0.1.12  2 accounts; 0 more without an account",
      "    1  0.1.11  1 account; 0 more without an account",
      `    3  ${EMAIL}  last 2026-12-12`,
      "    1  other@example.com  last 2026-12-11",
      "4 downloads with an account, 0 without",
    ]);
    expect((await admin("downloads", EMAIL)).printed).toEqual(["    2  Manualyst-0.1.12-arm64.zip  last 2026-12-12", "    1  Manualyst-0.1.11-arm64.dmg  last 2026-12-10", `3 downloads by ${EMAIL}`]);
    expect((await admin("downloads", "other@example.com")).printed).toEqual(["    1  Manualyst-0.1.12-x64.dmg  last 2026-12-11", "1 download by other@example.com"]);
    expect((await admin("downloads", "nobody@example.com")).printed).toEqual(["0 downloads by nobody@example.com"]);
    // It only reads, and a hostile address is refused before any SQL.
    const o = await admin("downloads", EMAIL);
    for (const sql of o.ran) expect(sql).toMatch(/^SELECT /);
    const { o: refused } = await fails(64, "downloads", "x' OR '1'='1");
    expect(refused.ran).toEqual([]);
    await fails(64, "downloads", EMAIL, "other@example.com");
    await fails(64, "downloads", EMAIL, "--id", SUB);
    // An address is a stored value like the rest: one that somehow holds control characters cannot drive the terminal.
    await env.DB.prepare("UPDATE accounts SET email = ?1 WHERE id = 'sub-2'").bind("o\u001b[2Jther@example.com\u0007").run();
    const listed = (await admin("downloads")).printed;
    expect(listed[3]).toBe("    1  o [2Jther@example.com   last 2026-12-11");
    expect(listed.join("\n")).not.toMatch(/[\u0000-\u0008\u000b-\u001f\u007f]/);
  });

  it("delete: the account's download counts go with it, and only its own", async () => {
    await seedAccount();
    await seedAccount({ id: "sub-2", email: "other@example.com" });
    await countDownload(SUB, "0.1.12", "Manualyst-0.1.12-arm64.dmg", DAY1, 1);
    await countDownload("sub-2", "0.1.12", "Manualyst-0.1.12-arm64.dmg", DAY1, 1);
    await admin("delete", EMAIL, "--yes");
    expect((await env.DB.prepare("SELECT account_id FROM downloads").all()).results).toEqual([{ account_id: "sub-2" }]);
  });

  it("quota: sets and resets each override and canKeep, and the Worker follows", async () => {
    await seedAccount();
    let o = await admin("quota", EMAIL);
    expect(o.printed).toEqual([`${EMAIL}: max-share-bytes default, shares-per-day default, max-total-bytes default, uploads-per-minute default, can-keep no`]);
    o = await admin("quota", EMAIL, "--max-share-bytes", "1000", "--shares-per-day", "7", "--max-total-bytes", "5000", "--uploads-per-minute", "3", "--can-keep", "yes");
    expect(o.printed[0]).toContain("max-share-bytes 1000, shares-per-day 7, max-total-bytes 5000, uploads-per-minute 3, can-keep yes");
    expect(await account()).toMatchObject({ canKeep: true, quota: { maxShareBytes: 1000, sharesPerDay: 7, maxTotalBytes: 5000 } });
    await admin("quota", EMAIL, "--shares-per-day", "default", "--can-keep", "no");
    expect(await account()).toMatchObject({ canKeep: false, quota: { maxShareBytes: 1000, sharesPerDay: 100 } });
    for (const bad of [["--shares-per-day", "0"], ["--shares-per-day", "-1"], ["--shares-per-day", "1; DROP TABLE accounts"], ["--can-keep", "maybe"], ["--max-share-bytes", "1e9"]]) {
      await fails(64, "quota", EMAIL, ...bad);
    }
  });

  it("reports: lists what was reported with the account it leads to, even after the share is gone", async () => {
    await seedAccount();
    const share = await upload();
    await api("/v1/reports", { method: "POST", json: { id: share.id, reason: "abuse", details: "Spam.\u001b[31m", captchaToken: "t" } });
    await api("/v1/reports", { method: "POST", json: { id: "q7Xb2LmN9pRtVw3yZa1cEf", reason: "other", captchaToken: "t" } });
    const o = await admin("reports");
    expect(o.printed).toHaveLength(4);
    expect(o.printed.join("\n")).toContain(`${share.id} ${EMAIL} (approved)`);
    expect(o.printed.join("\n")).toContain("q7Xb2LmN9pRtVw3yZa1cEf (account unknown)");
    expect(o.printed.join("\n")).not.toContain("\u001b");
    expect(o.printed.at(-1)).toBe("2 reports");
    await fails(64, "reports", "--limit", "0; DELETE FROM reports");
  });

  it("takedown: needs --yes; deletes one share's bytes at once, with or without a record", async () => {
    await seedAccount();
    const share = await upload();
    const other = await upload();
    await fails(3, "takedown", share.id);
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(200);
    await admin("takedown", share.id, "--yes");
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(404);
    expect(await objects()).toEqual([`exp/${other.id}`]);
    const stray = "q7Xb2LmN9pRtVw3yZa1cEf";
    await env.SHARES.put(`keep/${stray}`, new Uint8Array(40));
    const o = await admin("takedown", stray, "--yes");
    expect(o.r2).toEqual([`exp/${stray}`, `keep/${stray}`]);
    expect(await objects()).toEqual([`exp/${other.id}`]);
    for (const bad of ["short", "../../etc/passwd", "x' OR '1'='1", `${stray}x`]) await fails(64, "takedown", bad, "--yes");
  });

  it("accounts: the approval list, by status", async () => {
    await seedAccount({ status: "pending" });
    await seedAccount({ id: "b", email: "b@example.com", status: "approved", canKeep: 1 });
    expect((await admin("accounts")).printed.at(-1)).toBe("2 accounts");
    expect((await admin("accounts", "pending")).printed).toEqual([`pending   2026-12-10 ${EMAIL}`, "1 account"]);
    expect((await admin("accounts", "approved")).printed[0]).toContain("b@example.com (may keep)");
    await fails(64, "accounts", "x' OR '1'='1");
  });

  it("a hostile email, id or option never reaches SQL; quote doubles quotes", async () => {
    await seedAccount();
    for (const email of ["x'; DROP TABLE accounts;--@example.com", "a@example.com' OR '1'='1", "a b@example.com", "", "not-an-address"]) {
      for (const command of ["approve", "suspend", "unsuspend", "ban", "delete", "quota"]) {
        const { o } = await fails(64, command, email, "--yes");
        expect(o.ran).toEqual([]);
      }
    }
    await fails(64, "approve");
    await fails(64, "approve", EMAIL, "extra@example.com");
    await fails(64, "nonsense");
    await fails(64, "approve", EMAIL, "--force");
    expect(() => parseArgs(["quota", EMAIL, "--shares-per-day"])).toThrow(AdminError);
    expect(quote("it's")).toBe("'it''s'");
    expect(quote("a'; DROP TABLE x;--")).toBe("'a''; DROP TABLE x;--'");
    expect(await status()).toBe("approved");
  });

  it("an apostrophe is legal in an address: it is quoted as data, and cannot end the string", async () => {
    await seedAccount();
    await env.DB.prepare("INSERT INTO accounts (id, email, status, download_key, created_at) VALUES ('q', ?1, 'pending', 'dk-q', 1)").bind("o'brien@example.com").run();
    const o = await admin("approve", "o'brien@example.com");
    expect(o.ran[0]).toBe("SELECT id, email, status, created_at FROM accounts WHERE email = 'o''brien@example.com' ORDER BY created_at, id");
    expect((await env.DB.prepare("SELECT status FROM accounts WHERE id = 'q'").first()).status).toBe("approved");
    // A legal address shaped like an injection finds no account and changes nothing.
    const { o: hostile } = await fails(1, "approve", "x'--@example.com");
    expect(hostile.ran).toEqual(["SELECT id, email, status, created_at FROM accounts WHERE email = 'x''--@example.com' ORDER BY created_at, id"]);
    expect(await status()).toBe("approved");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM accounts").first()).n).toBe(2);
  });

  it("an id or an address that starts with -- is still the id or the address, and -- ends the options", async () => {
    const id = "--Xb2LmN9pRtVw3yZa1cEf";
    expect(parseArgs(["takedown", id, "--yes"])).toMatchObject({ command: "takedown", args: [id], yes: true });
    expect(parseArgs(["approve", "--dash@example.com"])).toMatchObject({ command: "approve", args: ["--dash@example.com"] });
    expect(parseArgs(["takedown", "--yes", "--", "--yes"])).toMatchObject({ args: ["--yes"], yes: true });
    expect(parseArgs(["approve", "--", "--local"])).toMatchObject({ args: ["--local"], local: false });
    // What is neither an option, an id nor an address is still refused.
    expect(() => parseArgs(["approve", "--force"])).toThrow(AdminError);
    expect(() => parseArgs(["takedown", `${id}x`])).toThrow(AdminError);
    // And the command works with such an id, end to end.
    await seedAccount();
    await env.DB.prepare("INSERT INTO shares (id, account_id, size, created_at, expires_at, delete_token_hash) VALUES (?1, ?2, 40, ?3, ?4, 'x')").bind(id, SUB, 1, 4102444800).run();
    await env.SHARES.put(`exp/${id}`, new Uint8Array(40));
    const o = await admin("takedown", id, "--yes");
    expect(o.r2).toEqual([`exp/${id}`]);
    expect(await objects()).toEqual([]);
    expect((await api(`/v1/shares/${id}`)).status).toBe(404);
  });

  it("two accounts with one address: the command lists them and takes --id, never refusing everything", async () => {
    await seedAccount({ status: "pending" });
    await seedAccount({ id: "second-sub", status: "pending" });
    const { err, o } = await fails(1, "approve", EMAIL);
    expect(err.message).toContain(`2 accounts hold ${EMAIL}`);
    expect(err.message).toContain(SUB);
    expect(err.message).toContain("second-sub");
    expect(err.message).toContain("--id");
    expect(o.ran).toHaveLength(1);
    await admin("approve", EMAIL, "--id", "second-sub");
    expect((await env.DB.prepare("SELECT id, status FROM accounts ORDER BY id").all()).results).toEqual([{ id: SUB, status: "pending" }, { id: "second-sub", status: "approved" }]);
    await fails(1, "approve", EMAIL, "--id", "no-such-sub");
    await fails(64, "approve", EMAIL, "--id", "x' OR '1'='1");
    // A ban is for the address: it takes every account that holds it.
    await admin("ban", EMAIL, "--yes");
    expect((await env.DB.prepare("SELECT DISTINCT status FROM accounts").all()).results).toEqual([{ status: "banned" }]);
  });

  it("ban remembers the address by its hash, so a delete and a new sign-up do not lift it; unban forgets it", async () => {
    await seedAccount();
    await admin("ban", EMAIL, "--yes");
    expect((await env.DB.prepare("SELECT hash, status FROM held_addresses").all()).results).toEqual([{ hash: await sha256Hex(EMAIL), status: "banned" }]);
    expect((await api("/v1/auth/code", { method: "POST", json: { email: EMAIL } })).status).toBe(403);
    await admin("delete", EMAIL, "--yes");
    expect(await (await api("/v1/account", { auth: await token({ sub: "came-back" }) })).json()).toMatchObject({ status: "banned" });
    await fails(1, "approve", EMAIL);

    const o = await admin("unban", EMAIL);
    expect(o.printed).toEqual([`unbanned ${EMAIL}; 1 account back to pending`]);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM held_addresses").first()).n).toBe(0);
    expect(await (await api("/v1/account", { auth: await token({ sub: "came-back" }) })).json()).toMatchObject({ status: "pending", canShare: false });
    expect((await api("/v1/auth/code", { method: "POST", json: { email: EMAIL } })).status).toBe(202);

    // An address with no account yet can be banned ahead of time.
    const ahead = await admin("ban", "spammer@example.com", "--yes");
    expect(ahead.printed[0]).toContain("no account yet");
    expect(await (await api("/v1/account", { auth: await token({ sub: "spammer-sub", email: "spammer@example.com" }) })).json()).toMatchObject({ status: "banned" });
  });

  it("ban and unban are for the address and take no --id; --id is refused wherever it would be ignored, and needs a real value", async () => {
    await seedAccount();
    for (const argv of [["ban", EMAIL, "--id", SUB, "--yes"], ["unban", EMAIL, "--id", SUB], ["accounts", "--id", SUB], ["reports", "--id", SUB], ["takedown", "q7Xb2LmN9pRtVw3yZa1cEf", "--id", SUB, "--yes"]]) {
      const { err, o } = await fails(64, ...argv);
      expect(err.message, argv[0]).toContain("does not take --id");
      expect(o.ran, argv[0]).toEqual([]);
    }
    expect((await fails(64, "ban", EMAIL, "--id", SUB, "--yes")).err.message).toContain("a ban is for the address");
    // "--id --yes" must not take --yes as the id (and so drop the confirmation).
    expect(() => parseArgs(["delete", EMAIL, "--id", "--yes"])).toThrow(AdminError);
    expect(() => parseArgs(["approve", EMAIL, "--id"])).toThrow(AdminError);
    expect(parseArgs(["approve", EMAIL, "--id", SUB]).id).toBe(SUB);
    expect(await status()).toBe("approved");
  });

  it("ban holds the address before it reads the accounts, so an account made in between is banned too", async () => {
    await seedAccount();
    const o = io();
    const sql = o.sql;
    o.sql = async (text) => {
      const rows = await sql(text);
      // A sign-up lands right after the hold is written (it would start banned through the Worker;
      // this one is put in as pending to stand for one that slipped in just before).
      if (text.startsWith("INSERT INTO held_addresses")) await seedAccount({ id: "slipped-in", status: "pending" });
      return rows;
    };
    await runAdmin(parseArgs(["ban", EMAIL, "--yes"]), o);
    expect(o.ran[0]).toMatch(/^INSERT INTO held_addresses/);
    expect(o.ran[1]).toMatch(/^SELECT id, email, status, created_at FROM accounts/);
    expect((await env.DB.prepare("SELECT id, status FROM accounts ORDER BY id").all()).results).toEqual([{ id: SUB, status: "banned" }, { id: "slipped-in", status: "banned" }]);
  });

  it("the admin delete of a banned or suspended account holds its address, even when nothing held it yet", async () => {
    for (const [held, sub] of [["banned", "came-back-1"], ["suspended", "came-back-2"]]) {
      await env.DB.batch(["accounts", "held_addresses", "deleted_accounts"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
      await seedAccount({ status: held });
      await admin("delete", EMAIL, "--yes");
      expect((await env.DB.prepare("SELECT hash, status FROM held_addresses").all()).results, held).toEqual([{ hash: await sha256Hex(EMAIL), status: held }]);
      expect(await (await api("/v1/account", { auth: await token({ sub }) })).json(), held).toMatchObject({ status: held });
    }
    // An approved account's delete holds nothing.
    await env.DB.batch(["accounts", "held_addresses"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
    await seedAccount({ id: "plain-sub" });
    await admin("delete", EMAIL, "--yes");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM held_addresses").first()).n).toBe(0);
  });

  it("suspend holds the address and unsuspend lifts it, with or without an account left", async () => {
    await seedAccount();
    await admin("suspend", EMAIL);
    expect((await env.DB.prepare("SELECT status FROM held_addresses").first()).status).toBe("suspended");
    await admin("unsuspend", EMAIL);
    expect(await status()).toBe("approved");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM held_addresses").first()).n).toBe(0);

    // Suspended, then the person deletes the account: the suspension is still held, and can be lifted.
    await admin("suspend", EMAIL);
    await admin("delete", EMAIL, "--yes");
    const o = await admin("unsuspend", EMAIL);
    expect(o.printed[0]).toContain("no account now");
    expect(await (await api("/v1/account", { auth: await token({ sub: "fresh-sub" }) })).json()).toMatchObject({ status: "pending" });
    // unsuspend never lifts a ban.
    await admin("ban", EMAIL, "--yes");
    await fails(1, "unsuspend", EMAIL);
    expect((await env.DB.prepare("SELECT status FROM held_addresses").first()).status).toBe("banned");
  });

  it("unban says plainly when the address was not banned, and never demotes an account", async () => {
    await seedAccount();
    const o = await admin("unban", EMAIL);
    expect(o.printed).toEqual([`${EMAIL} was not banned; nothing was changed`]);
    expect(o.ran.every((s) => s.startsWith("SELECT"))).toBe(true);
    expect(await status()).toBe("approved");
    // Two accounts, one banned: only that one goes back to pending.
    await seedAccount({ id: "second-sub", status: "banned" });
    expect((await admin("unban", EMAIL)).printed).toEqual([`unbanned ${EMAIL}; 1 account back to pending`]);
    expect((await env.DB.prepare("SELECT id, status FROM accounts ORDER BY id").all()).results).toEqual([{ id: SUB, status: "approved" }, { id: "second-sub", status: "pending" }]);
    // A suspension held for the address is not a ban: unban leaves it.
    await admin("suspend", EMAIL, "--id", SUB);
    expect((await admin("unban", EMAIL)).printed[0]).toContain("was not banned");
    expect((await env.DB.prepare("SELECT status FROM held_addresses").first()).status).toBe("suspended");
  });

  it("an account deleted by the admin cannot be made again by its old token", async () => {
    await seedAccount();
    const auth = await token();
    await admin("delete", EMAIL, "--yes");
    expect((await api("/v1/account", { auth })).status).toBe(401);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM accounts").first()).n).toBe(0);
  });

  it("suspend is for an approved account only: a pending one could otherwise be approved by suspend then unsuspend", async () => {
    await seedAccount({ status: "pending" });
    const { err } = await fails(1, "suspend", EMAIL);
    expect(err.message).toContain("approve it first, then suspend it");
    expect(await status()).toBe("pending");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM held_addresses").first()).n).toBe(0);
    await fails(1, "unsuspend", EMAIL);
    expect(await status()).toBe("pending");
  });

  it("takedown marks the bytes gone only after R2 deleted them; a failed delete is left revoked for the sweep", async () => {
    await seedAccount();
    const share = await upload();
    const o = io({ failR2: true });
    await expect(runAdmin(parseArgs(["takedown", share.id, "--yes"]), o)).rejects.toBeInstanceOf(AdminError);
    const row = await env.DB.prepare("SELECT revoked_at, bytes_deleted_at FROM shares").first();
    expect(row.revoked_at).not.toBeNull();
    expect(row.bytes_deleted_at).toBeNull();
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(404);
    expect(await objects()).toHaveLength(1);
    await cron();
    expect(await objects()).toEqual([]);
    const sql = (await admin("takedown", share.id, "--yes")).ran.map((s) => s.split(" ").slice(0, 4).join(" "));
    expect(sql).toEqual(["SELECT id, kept FROM", "UPDATE shares SET revoked_at", "UPDATE shares SET bytes_deleted_at"]);
  });

  it("the size cap can be lowered for an account, never raised past the contract's 3 MiB", async () => {
    await seedAccount();
    expect(MAX_SHARE_BYTES).toBe(fixture.envelope.maxBytes);
    await fails(64, "quota", EMAIL, "--max-share-bytes", String(MAX_SHARE_BYTES + 1));
    await admin("quota", EMAIL, "--max-share-bytes", String(MAX_SHARE_BYTES));
    // A row that holds more anyway (set by hand) is still held to the cap by the Worker.
    await env.DB.prepare("UPDATE accounts SET max_share_bytes = 9000000").run();
    expect((await account()).quota.maxShareBytes).toBe(MAX_SHARE_BYTES);
    const big = new Uint8Array(MAX_SHARE_BYTES + 1).fill(1);
    expect((await api("/v1/shares", { method: "POST", auth: true, headers: { "content-type": "application/octet-stream" }, body: big })).status).toBe(413);
  });
});
