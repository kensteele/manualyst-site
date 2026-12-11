// shares.test.mjs: uploading, reading, revoking and listing shares: who may upload (token, status, mode),
// size and rate limits, quotas with per-account overrides, expiry, one-view shares (and the parallel
// race), and that every unavailable share answers the same gone.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { burn } from "../src/shares.mjs";
import { deleteObjects } from "../src/accounts.mjs";
import { readCapped, sha256Hex } from "../src/util.mjs";
import { SUB, advance, api, done, env, envelope, fixture, fresh, seedAccount, token, upload } from "./helpers.mjs";

beforeEach(async () => {
  await fresh();
});
afterEach(done);

const post = (init = {}, query = "") => api(`/v1/shares${query}`, { method: "POST", auth: true, headers: { "content-type": "application/octet-stream" }, body: envelope(64), ...init });
const error = async (r) => (await r.json()).error;
const objects = async () => (await env.SHARES.list()).objects.map((o) => o.key).sort();
const GONE = { error: "gone", message: "This link has expired or was removed." };

describe("upload, read, delete", () => {
  it("stores the envelope as it came under exp/<id>, and only the hash of the delete token", async () => {
    await seedAccount();
    const share = await upload({ size: 300 });
    expect(await objects()).toEqual([`exp/${share.id}`]);
    expect(new Uint8Array(await (await env.SHARES.get(`exp/${share.id}`)).arrayBuffer())).toEqual(envelope(300));
    const row = await env.DB.prepare("SELECT * FROM shares").first();
    expect(row).toMatchObject({ id: share.id, account_id: SUB, size: 300, kept: 0, once: 0 });
    expect(row.delete_token_hash).toBe(await sha256Hex(share.deleteToken));
    expect(JSON.stringify(row)).not.toContain(share.deleteToken);
  });

  it("ids and delete tokens are random: 16 and 32 bytes, never repeated", async () => {
    await seedAccount();
    const made = [];
    for (let i = 0; i < 5; i++) made.push(await upload());
    expect(new Set(made.map((s) => s.id)).size).toBe(5);
    expect(new Set(made.map((s) => s.deleteToken)).size).toBe(5);
    for (const s of made) {
      expect(s.id).toMatch(new RegExp(fixture.link.idPattern));
      expect(s.deleteToken).toMatch(new RegExp(fixture.link.deleteTokenPattern));
    }
  });

  it("a wrong or missing delete token is forbidden and changes nothing; the right one deletes the bytes at once, signed out", async () => {
    await seedAccount();
    const share = await upload();
    for (const headers of [{ "x-delete-token": "x".repeat(43) }, { "x-delete-token": share.deleteToken.slice(0, 42) }, { "x-delete-token": share.id }, {}]) {
      const r = await api(`/v1/shares/${share.id}`, { method: "DELETE", headers });
      expect(r.status).toBe(403);
      expect(await r.json()).toEqual({ error: "forbidden", message: "Not allowed." });
    }
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(200);
    // Another share's token does not open this one.
    const other = await upload();
    expect((await api(`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": other.deleteToken } })).status).toBe(403);

    const r = await api(`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": share.deleteToken } });
    expect(r.status).toBe(204);
    expect(await objects()).toEqual([`exp/${other.id}`]);
    const again = await api(`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": share.deleteToken } });
    expect(again.status).toBe(404);
    expect(await again.json()).toEqual(GONE);
  });

  it("expires: 1d, 7d (the default) and 30d set the time; anything else is bad_request", async () => {
    await seedAccount();
    const t = Math.floor(Date.now() / 1000);
    const iso = (s) => new Date(s * 1000).toISOString().replace(".000Z", "Z");
    expect(fixture.api.expiries).toEqual(["1d", "7d", "30d", "never"]);
    expect((await upload({ query: "?expires=1d" })).expiresAt).toBe(iso(t + 86400));
    expect((await upload()).expiresAt).toBe(iso(t + 7 * 86400));
    expect((await upload({ query: "?expires=30d&once=1" })).expiresAt).toBe(iso(t + 30 * 86400));
    for (const q of ["?expires=2d", "?expires=", "?expires=NEVER", "?once=2", "?once=true", "?once="]) {
      const r = await post({}, q);
      expect(r.status, q).toBe(400);
      expect(await error(r)).toBe("bad_request");
    }
  });

  it("a name every object has (toString, constructor, __proto__) is not an expiry", async () => {
    await seedAccount({ canKeep: 1 });
    for (const name of ["toString", "constructor", "__proto__", "hasOwnProperty", "valueOf"]) {
      const r = await post({}, `?expires=${name}`);
      expect(r.status, name).toBe(400);
      expect(await error(r)).toBe("bad_request");
    }
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM shares").first()).n).toBe(0);
    expect(await objects()).toEqual([]);
    // Every stored expiry is a number or NULL, so the list and the sweep can read it.
    await upload();
    await upload({ query: "?expires=never" });
    expect((await env.DB.prepare("SELECT DISTINCT typeof(expires_at) AS t FROM shares ORDER BY t").all()).results).toEqual([{ t: "integer" }, { t: "null" }]);
    expect((await api("/v1/shares", { auth: true })).status).toBe(200);
  });

  it("a revoked share leaves the account's list at once", async () => {
    await seedAccount();
    const a = await upload();
    const b = await upload();
    await api(`/v1/shares/${a.id}`, { method: "DELETE", headers: { "x-delete-token": a.deleteToken } });
    expect((await (await api("/v1/shares", { auth: true })).json()).shares.map((s) => s.id)).toEqual([b.id]);
  });

  it("revoking a banned account's share answers gone, even with the right token", async () => {
    await seedAccount();
    const share = await upload();
    await env.DB.prepare("UPDATE accounts SET status = 'banned'").run();
    const r = await api(`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": share.deleteToken } });
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual(GONE);
  });

  it("a cross-site read (what a sandboxed page's no-cors fetch is) is refused, and does not use up a one-view share", async () => {
    await seedAccount();
    const once = await upload({ query: "?once=1" });
    const r = await api(`/v1/shares/${once.id}`, { headers: { "sec-fetch-site": "cross-site" } });
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: "forbidden", message: "Not allowed." });
    expect(await objects()).toEqual([`exp/${once.id}`]);
    // The viewer on manualyst.com is same-site; the app and old browsers send no such header.
    expect((await api(`/v1/shares/${once.id}`, { headers: { "sec-fetch-site": "same-site" }, origin: "https://manualyst.com" })).status).toBe(200);
    const plain = await upload();
    for (const site of ["same-origin", "none"]) expect((await api(`/v1/shares/${plain.id}`, { headers: { "sec-fetch-site": site } })).status, site).toBe(200);
    expect((await api(`/v1/shares/${plain.id}`)).status).toBe(200);
  });

  it("an upload that races its account's delete leaves nothing behind: no record, no object", async () => {
    await seedAccount();
    // The account goes after the request has read it and before the share's record is made.
    const dbThatLosesTheAccount = new Proxy(env.DB, {
      get(target, prop) {
        if (prop !== "prepare") return typeof target[prop] === "function" ? target[prop].bind(target) : target[prop];
        return (sql) => {
          const statement = target.prepare(sql);
          if (!sql.trimStart().startsWith("INSERT INTO shares")) return statement;
          return { bind: (...args) => ({ run: async () => (await target.prepare("DELETE FROM accounts").run(), statement.bind(...args).run()) }) };
        };
      },
    });
    let puts = 0;
    const countingBucket = { put: (key, value) => (puts++, env.SHARES.put(key, value)), delete: (key) => env.SHARES.delete(key) };
    const early = await post({ vars: { DB: dbThatLosesTheAccount, SHARES: countingBucket } });
    expect(early.status).toBe(401);
    // Refused by the insert itself: the bytes never reach the bucket.
    expect(puts).toBe(0);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM shares").first()).n).toBe(0);
    expect(await objects()).toEqual([]);

    // The account goes while the bytes are being stored: its delete has already listed its shares.
    await seedAccount();
    const bucketThatLosesTheAccount = {
      put: async (key, value) => {
        await env.SHARES.put(key, value);
        await env.DB.prepare("DELETE FROM accounts").run();
      },
      delete: (key) => env.SHARES.delete(key),
    };
    const late = await post({ vars: { SHARES: bucketThatLosesTheAccount } });
    expect(late.status).toBe(401);
    expect(await error(late)).toBe("unauthorized");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM shares").first()).n).toBe(0);
    expect(await objects()).toEqual([]);
  });

  it("an expired share is gone, for reading, revoking and listing, a second after its time and not before", async () => {
    await seedAccount();
    const share = await upload({ query: "?expires=1d" });
    advance(86399);
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(200);
    advance(1);
    const r = await api(`/v1/shares/${share.id}`);
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual(GONE);
    expect((await api(`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": share.deleteToken } })).status).toBe(404);
    expect((await (await api("/v1/shares", { auth: true })).json()).shares).toEqual([]);
  });

  it("never: only with the account's canKeep, stored under keep/", async () => {
    await seedAccount();
    const r = await post({}, "?expires=never");
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: "keep_not_allowed", message: "Links from this account expire." });
    expect(await objects()).toEqual([]);
    await env.DB.prepare("UPDATE accounts SET can_keep = 1").run();
    const share = await upload({ query: "?expires=never" });
    expect(share.expiresAt).toBeNull();
    expect(await objects()).toEqual([`keep/${share.id}`]);
    advance(400 * 86400);
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(200);
  });
});

describe("one-view shares", () => {
  it("the first read gets it, the second is gone, and the bytes are deleted after the answer", async () => {
    await seedAccount();
    const share = await upload({ query: "?once=1", size: 500 });
    expect(share.once).toBe(true);
    const first = await api(`/v1/shares/${share.id}`);
    expect(first.status).toBe(200);
    expect(first.headers.get("x-share-once")).toBe("1");
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(envelope(500));
    expect(await objects()).toEqual([]);
    const second = await api(`/v1/shares/${share.id}`);
    expect(second.status).toBe(404);
    expect(await second.json()).toEqual(GONE);
    const listed = (await (await api("/v1/shares", { auth: true })).json()).shares;
    expect(listed).toMatchObject([{ id: share.id, once: true, burned: true }]);
    expect((await api(`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": share.deleteToken } })).status).toBe(404);
  });

  it("two parallel reads: exactly one gets the page", async () => {
    await seedAccount();
    for (let round = 0; round < 5; round++) {
      const share = await upload({ query: "?once=1" });
      const answers = await Promise.all([api(`/v1/shares/${share.id}`), api(`/v1/shares/${share.id}`), api(`/v1/shares/${share.id}`)]);
      expect(answers.map((r) => r.status).sort(), `round ${round}`).toEqual([200, 404, 404]);
      advance(61); // stay under the uploads-per-minute limit
    }
  });

  it("the burn statement itself gives the row to one caller only, and never for a revoked, expired or banned share", async () => {
    await seedAccount();
    const t = Math.floor(Date.now() / 1000);
    const a = await upload({ query: "?once=1" });
    const both = await Promise.all([burn(env.DB, a.id, t), burn(env.DB, a.id, t)]);
    expect(both.filter(Boolean)).toHaveLength(1);
    expect(await burn(env.DB, a.id, t)).toBeNull();

    const notOnce = await upload();
    expect(await burn(env.DB, notOnce.id, t)).toBeNull();
    const expired = await upload({ query: "?once=1&expires=1d" });
    expect(await burn(env.DB, expired.id, t + 86400)).toBeNull();
    const banned = await upload({ query: "?once=1" });
    await env.DB.prepare("UPDATE accounts SET status = 'banned'").run();
    expect(await burn(env.DB, banned.id, t)).toBeNull();
  });
});

describe("who may upload", () => {
  it("no token, a bad token or an unconfirmed address: unauthorized, and nothing is stored", async () => {
    await seedAccount();
    for (const auth of [undefined, "a.b.c", await token({ exp: 1 }), await token({ amr: [{ method: "password" }] }), await token({ is_anonymous: true })]) {
      const r = await post({ auth });
      expect(r.status).toBe(401);
      expect(await error(r)).toBe("unauthorized");
    }
    expect(await objects()).toEqual([]);
  });

  it("approved-only mode: approved may, pending waits; open mode: pending may too", async () => {
    await seedAccount({ status: "pending" });
    const r = await post();
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: "pending_approval", message: "Your account is waiting for approval." });
    expect((await post({ vars: { SHARE_MODE: "approved-only" } })).status).toBe(403);
    expect((await post({ vars: { SHARE_MODE: "anything-else" } })).status).toBe(403);
    expect((await post({ vars: { SHARE_MODE: "open" } })).status).toBe(201);
    await env.DB.prepare("UPDATE accounts SET status = 'approved'").run();
    expect((await post()).status).toBe(201);
  });

  it("a first upload from a new account makes its row, pending, and is refused in approved-only mode", async () => {
    const r = await post();
    expect(r.status).toBe(403);
    expect(await error(r)).toBe("pending_approval");
    expect((await env.DB.prepare("SELECT status FROM accounts").first()).status).toBe("pending");
  });

  it("suspended and banned accounts cannot upload in either mode, and it holds on the next request, not at token expiry", async () => {
    await seedAccount();
    const t = await token();
    expect((await post({ auth: t })).status).toBe(201);
    for (const [status, code, message] of [["suspended", "suspended", "Sharing is paused for this account."], ["banned", "banned", "This account can no longer share."]]) {
      await env.DB.prepare("UPDATE accounts SET status = ?1").bind(status).run();
      for (const mode of ["approved-only", "open"]) {
        const r = await post({ auth: t, vars: { SHARE_MODE: mode } });
        expect(r.status, `${status} ${mode}`).toBe(403);
        expect(await r.json()).toEqual({ error: code, message });
      }
    }
  });

  it("a suspended account's shares stay readable; a banned account's are gone at once", async () => {
    await seedAccount();
    const share = await upload();
    await env.DB.prepare("UPDATE accounts SET status = 'suspended'").run();
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(200);
    await env.DB.prepare("UPDATE accounts SET status = 'banned'").run();
    const r = await api(`/v1/shares/${share.id}`);
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual(GONE);
  });
});

describe("limits and quotas", () => {
  it("3 MiB per share: one byte more is too_large, by the body's real size", async () => {
    await seedAccount();
    const max = fixture.envelope.maxBytes;
    expect((await post({ body: envelope(max) })).status).toBe(201);
    const r = await post({ body: envelope(max + 1) });
    expect(r.status).toBe(413);
    expect(await r.json()).toEqual({ error: "too_large", message: "The page is too large to share." });
    // A stream with no declared length is cut off as it passes the cap.
    const chunk = new Uint8Array(1024 * 1024).fill(1);
    let sent = 0;
    const stream = new ReadableStream({
      pull(c) {
        if (sent++ < 8) c.enqueue(chunk);
        else c.close();
      },
    });
    const streamed = await post({ body: stream, headers: { "content-type": "application/octet-stream" } });
    expect(streamed.status).toBe(413);
    expect(sent).toBeLessThan(8);
    expect((await env.SHARES.list()).objects).toHaveLength(1);
  });

  it("the size cap follows the account's override", async () => {
    await seedAccount({ maxShareBytes: 100 });
    expect((await post({ body: envelope(100) })).status).toBe(201);
    expect((await post({ body: envelope(101) })).status).toBe(413);
  });

  it("a body that cannot be an envelope, or the wrong content type, is bad_request", async () => {
    await seedAccount();
    for (const init of [{ body: envelope(29) }, { body: new Uint8Array(0) }, { headers: { "content-type": "application/json" } }, { headers: { "content-type": "multipart/form-data; boundary=x" } }]) {
      const r = await post(init);
      expect(r.status).toBe(400);
      expect(await error(r)).toBe("bad_request");
    }
    expect((await post({ body: envelope(30) })).status).toBe(201);
  });

  it("10 uploads a minute: the 11th is rate_limited with retryAfter, and the minute ends", async () => {
    await seedAccount();
    expect(fixture.quotas.uploadsPerMinute).toBe(10);
    for (let i = 0; i < 10; i++) expect((await post()).status, String(i)).toBe(201);
    advance(20);
    const r = await post();
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: "rate_limited", message: "Too many tries. Try again later.", retryAfter: 40 });
    expect(r.headers.get("retry-after")).toBe("40");
    advance(41);
    expect((await post()).status).toBe(201);
  });

  it("the per-minute limit follows the account's override and is counted per account", async () => {
    await seedAccount({ uploadsPerMinute: 2 });
    await seedAccount({ id: "other-sub", email: "other@example.com" });
    expect((await post()).status).toBe(201);
    expect((await post()).status).toBe(201);
    expect((await post()).status).toBe(429);
    expect((await post({ auth: await token({ sub: "other-sub", email: "other@example.com" }) })).status).toBe(201);
  });

  it("shares a day (UTC): the count holds after a revoke and starts again at midnight", async () => {
    await seedAccount({ sharesPerDay: 2 });
    const first = await upload();
    await upload();
    const r = await post();
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: "quota_exceeded", message: "This account's sharing limit is reached." });
    expect(r.headers.get("retry-after")).toBeNull();
    await api(`/v1/shares/${first.id}`, { method: "DELETE", headers: { "x-delete-token": first.deleteToken } });
    advance(120);
    expect((await post()).status).toBe(429);
    advance(12 * 3600); // past midnight UTC
    expect((await post()).status).toBe(201);
  });

  it("100 shares a day by default", async () => {
    await seedAccount({ uploadsPerMinute: 1000 });
    const t = Math.floor(Date.now() / 1000);
    await env.DB.batch(Array.from({ length: 99 }, (_, i) => env.DB.prepare("INSERT INTO shares (id, account_id, size, created_at, expires_at, revoked_at, bytes_deleted_at, delete_token_hash) VALUES (?1, ?2, 10, ?3, ?4, ?3, ?3, 'x')").bind(`seed-${i}`, SUB, t, t + 86400)));
    expect((await post()).status).toBe(201);
    expect((await post()).status).toBe(429);
  });

  it("total bytes of live shares: a full account is quota_exceeded until a share is revoked or expires", async () => {
    await seedAccount({ maxTotalBytes: 150 });
    const a = await upload({ size: 64, query: "?expires=1d" });
    const b = await upload({ size: 64 });
    expect(await error(await post())).toBe("quota_exceeded");
    expect((await post({ body: envelope(30) })).status).toBe(429);
    await api(`/v1/shares/${b.id}`, { method: "DELETE", headers: { "x-delete-token": b.deleteToken } });
    expect((await post({ body: envelope(86) })).status).toBe(201);
    expect(await error(await post({ body: envelope(30) }))).toBe("quota_exceeded");
    // The one-day share expires: its 64 bytes no longer count.
    advance(86400);
    expect((await api(`/v1/shares/${a.id}`)).status).toBe(404);
    expect((await post({ body: envelope(64) })).status).toBe(201);
  });

  it("readCapped stops at the cap: the rest of the body is never pulled, and the stream is cancelled", async () => {
    let pulled = 0;
    let cancelled = false;
    const body = new ReadableStream(
      {
        pull(c) {
          pulled++;
          c.enqueue(new Uint8Array(1000));
        },
        cancel() {
          cancelled = true;
        },
      },
      { highWaterMark: 0 },
    );
    expect(await readCapped(body, 2500)).toBeNull();
    expect(pulled).toBe(3);
    expect(cancelled).toBe(true);
    const exact = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(2500)); c.close(); } });
    expect((await readCapped(exact, 2500)).byteLength).toBe(2500);
    expect((await readCapped(null, 10)).byteLength).toBe(0);
  });

  it("deleteObjects asks R2 for at most 1,000 keys at a time and misses none", async () => {
    const batches = [];
    const keys = Array.from({ length: 2500 }, (_, i) => `exp/key-${i}`);
    await deleteObjects({ SHARES: { delete: async (batch) => batches.push(batch) } }, keys);
    expect(batches.map((b) => b.length)).toEqual([1000, 1000, 500]);
    expect(batches.flat()).toEqual(keys);
    batches.length = 0;
    await deleteObjects({ SHARES: { delete: async (batch) => batches.push(batch) } }, []);
    expect(batches).toEqual([]);
  });

  it("parallel uploads cannot pass a quota together", async () => {
    await seedAccount({ sharesPerDay: 3 });
    const answers = await Promise.all(Array.from({ length: 6 }, () => post()));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 201, 201, 429, 429, 429]);
    expect((await env.SHARES.list()).objects).toHaveLength(3);
  });
});

describe("gone", () => {
  it("missing, malformed, expired, revoked, read once and banned all answer the same bytes", async () => {
    await seedAccount();
    await seedAccount({ id: "banned-sub", email: "banned@example.com" });
    const expired = await upload({ query: "?expires=1d" });
    const revoked = await upload();
    const once = await upload({ query: "?once=1" });
    const banned = await upload({ auth: await token({ sub: "banned-sub", email: "banned@example.com" }) });
    await api(`/v1/shares/${revoked.id}`, { method: "DELETE", headers: { "x-delete-token": revoked.deleteToken } });
    await api(`/v1/shares/${once.id}`);
    await env.DB.prepare("UPDATE accounts SET status = 'banned' WHERE id = 'banned-sub'").run();
    advance(86400);
    const bodies = new Set();
    for (const id of ["q7Xb2LmN9pRtVw3yZa1cEf", "short", "has.dots.in.it.........", "a".repeat(23), expired.id, revoked.id, once.id, banned.id]) {
      const r = await api(`/v1/shares/${id}`);
      expect(r.status, id).toBe(404);
      bodies.add(`${await r.text()}|${r.headers.get("content-type")}`);
    }
    expect([...bodies]).toEqual([`${JSON.stringify(GONE)}|application/json; charset=utf-8`]);
  });

  it("a record whose bytes are missing is gone too", async () => {
    await seedAccount();
    const share = await upload();
    await env.SHARES.delete(`exp/${share.id}`);
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(404);
  });
});

describe("GET /v1/shares", () => {
  it("lists only the signed-in account's shares, newest first, and needs a token", async () => {
    await seedAccount();
    await seedAccount({ id: "other-sub", email: "other@example.com" });
    const a = await upload();
    advance(5);
    const b = await upload();
    await upload({ auth: await token({ sub: "other-sub", email: "other@example.com" }) });
    const listed = (await (await api("/v1/shares", { auth: true })).json()).shares;
    expect(listed.map((s) => s.id)).toEqual([b.id, a.id]);
    expect(Object.keys(listed[0]).sort()).toEqual(["burned", "createdAt", "expiresAt", "id", "once", "size"]);
    expect((await api("/v1/shares")).status).toBe(401);
  });
});
