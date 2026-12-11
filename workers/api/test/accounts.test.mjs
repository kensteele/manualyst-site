// accounts.test.mjs: the account object (statuses, the mode, quotas and overrides, usage), deleting an
// account, and the admin commands (scripts/admin-core.mjs) run against the same local D1 and R2 the
// Worker uses, so a ban or a takedown is checked through the Worker's own answers.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdminError, parseArgs, quote, runAdmin } from "../scripts/admin-core.mjs";
import { EMAIL, SUB, advance, api, done, env, fixture, fresh, seedAccount, stubUpstream, token, upload } from "./helpers.mjs";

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

  it("when Supabase cannot delete the user nothing is deleted, and a user already gone there is fine", async () => {
    await seedAccount();
    await upload();
    stubUpstream({ adminDelete: () => new Response("{}", { status: 500 }) });
    const r = await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" } });
    expect(r.status).toBe(502);
    expect(await objects()).toHaveLength(1);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM accounts").first()).n).toBe(1);
    stubUpstream({ adminDelete: () => new Response("{}", { status: 404 }) });
    expect((await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" } })).status).toBe(204);
    expect(await objects()).toEqual([]);
  });

  it("a banned account can still delete itself", async () => {
    await seedAccount({ status: "banned" });
    expect((await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" } })).status).toBe(204);
  });
});

describe("the admin commands", () => {
  /** admin-core's io on the test's own D1 and R2, recording what was printed and deleted. */
  function io() {
    const out = { printed: [], ran: [], deletedUsers: [], r2: [] };
    return Object.assign(out, {
      now: () => Math.floor(Date.now() / 1000),
      print: (line) => out.printed.push(line),
      sql: async (sql) => {
        out.ran.push(sql);
        return (await env.DB.prepare(sql).all()).results;
      },
      r2Delete: async (key) => {
        out.r2.push(key);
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
    expect(o.ran[0]).toBe("SELECT id, email, status FROM accounts WHERE email = 'o''brien@example.com'");
    expect((await env.DB.prepare("SELECT status FROM accounts WHERE id = 'q'").first()).status).toBe("approved");
    // A legal address shaped like an injection finds no account and changes nothing.
    const { o: hostile } = await fails(1, "ban", "x'--@example.com", "--yes");
    expect(hostile.ran).toEqual(["SELECT id, email, status FROM accounts WHERE email = 'x''--@example.com'"]);
    expect(await status()).toBe("approved");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM accounts").first()).n).toBe(2);
  });
});
