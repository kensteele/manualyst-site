// sweep.test.mjs: the hourly Cron Trigger (expired, revoked, read-once and banned accounts' bytes are
// deleted; records go once their day is over; live and kept shares are untouched), reports, and what the
// Worker logs: its own lines only, an id's first 6 characters at most, never a token, an email, a body
// or an IP, on failure paths too.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { short } from "../src/log.mjs";
import { EMAIL, SITE, SUB, advance, api, captureLogs, cron, done, env, fresh, seedAccount, stubUpstream, token, upload } from "./helpers.mjs";

let calls;
beforeEach(async () => {
  calls = await fresh();
});
afterEach(done);

const objects = async () => (await env.SHARES.list()).objects.map((o) => o.key).sort();
const rows = async () => (await env.DB.prepare("SELECT id, revoked_at, bytes_deleted_at FROM shares ORDER BY id").all()).results;

describe("the hourly sweep", () => {
  it("deletes an expired share's bytes at the next run, and its record once its day is over", async () => {
    await seedAccount({ canKeep: 1 });
    const day = await upload({ query: "?expires=1d" });
    const week = await upload();
    const kept = await upload({ query: "?expires=never" });
    await cron();
    expect(await objects()).toEqual([`exp/${day.id}`, `exp/${week.id}`, `keep/${kept.id}`].sort());

    advance(86400);
    await cron();
    expect(await objects()).toEqual([`exp/${week.id}`, `keep/${kept.id}`].sort());
    // Made yesterday (UTC), so its record goes in the same run.
    expect((await rows()).map((r) => r.id).sort()).toEqual([week.id, kept.id].sort());

    advance(30 * 86400);
    await cron();
    expect(await objects()).toEqual([`keep/${kept.id}`]);
    expect((await api(`/v1/shares/${kept.id}`)).status).toBe(200);
  });

  it("keeps a revoked share's record for the rest of its day, so the daily count holds, then removes it", async () => {
    await seedAccount();
    const share = await upload();
    await api(`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": share.deleteToken } });
    await cron();
    expect(await rows()).toHaveLength(1);
    expect((await (await api("/v1/account", { auth: true })).json()).usage.sharesToday).toBe(1);
    advance(12 * 3600);
    await cron();
    expect(await rows()).toEqual([]);
  });

  it("deletes bytes a one-view read or a revoke left behind", async () => {
    await seedAccount();
    const once = await upload({ query: "?once=1" });
    await api(`/v1/shares/${once.id}`);
    // As if the delete after the answer had failed.
    await env.SHARES.put(`exp/${once.id}`, new Uint8Array(40));
    await env.DB.prepare("UPDATE shares SET bytes_deleted_at = NULL").run();
    await cron();
    expect(await objects()).toEqual([]);
    expect((await rows())[0].bytes_deleted_at).not.toBeNull();
  });

  it("deletes a banned account's shares and marks them revoked; other accounts are untouched", async () => {
    await seedAccount({ canKeep: 1 });
    await seedAccount({ id: "other-sub", email: "other@example.com" });
    await upload();
    await upload({ query: "?expires=never" });
    const theirs = await upload({ auth: await token({ sub: "other-sub", email: "other@example.com" }) });
    await env.DB.prepare("UPDATE accounts SET status = 'banned' WHERE id = ?1").bind(SUB).run();
    await cron();
    expect(await objects()).toEqual([`exp/${theirs.id}`]);
    for (const r of await rows()) expect(r.revoked_at === null, r.id).toBe(r.id === theirs.id);
  });

  it("deletes the bytes of a share whose account row is gone, and old limit counters", async () => {
    await seedAccount();
    await upload();
    await api("/v1/auth/code", { method: "POST", json: { email: EMAIL } });
    await env.DB.prepare("DELETE FROM accounts").run();
    await cron();
    expect(await objects()).toEqual([]);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_events").first()).n).toBe(3);
    advance(3600);
    await cron();
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_events").first()).n).toBe(0);
  });

  it("works through more shares than one batch", async () => {
    await seedAccount();
    const t = Math.floor(Date.now() / 1000);
    const ids = Array.from({ length: 620 }, (_, i) => `expired-share-${String(i).padStart(8, "0")}`);
    for (let i = 0; i < ids.length; i += 50) {
      await env.DB.batch(ids.slice(i, i + 50).map((id) => env.DB.prepare("INSERT INTO shares (id, account_id, size, created_at, expires_at, delete_token_hash) VALUES (?1, ?2, 5, ?3, ?4, 'x')").bind(id, SUB, t - 100, t - 1)));
    }
    await env.SHARES.put(`exp/${ids[0]}`, new Uint8Array(5));
    await env.SHARES.put(`exp/${ids[619]}`, new Uint8Array(5));
    await cron();
    expect(await objects()).toEqual([]);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM shares WHERE bytes_deleted_at IS NULL").first()).n).toBe(0);
  });
});

describe("POST /v1/reports", () => {
  const report = (json, init = {}) => api("/v1/reports", { method: "POST", origin: SITE, json, ...init });
  const ID = "q7Xb2LmN9pRtVw3yZa1cEf";

  it("keeps the report with the share's account, and keeps it when the share is unknown", async () => {
    await seedAccount();
    const share = await upload();
    expect((await report({ id: share.id, reason: "malware", details: "It asks for a password.", captchaToken: "t" })).status).toBe(202);
    expect((await report({ id: ID, reason: "other", captchaToken: "t" })).status).toBe(202);
    const kept = (await env.DB.prepare("SELECT share_id, reason, details, account_id FROM reports ORDER BY id").all()).results;
    expect(kept).toEqual([
      { share_id: share.id, reason: "malware", details: "It asks for a password.", account_id: SUB },
      { share_id: ID, reason: "other", details: "", account_id: null },
    ]);
    expect(new URLSearchParams(calls.named("turnstile")[0].body).get("response")).toBe("t");
  });

  it("needs a Turnstile pass: a missing or failed token is captcha_failed and nothing is kept", async () => {
    expect((await report({ id: ID, reason: "abuse" })).status).toBe(403);
    stubUpstream({ turnstile: () => new Response(JSON.stringify({ success: false }), { status: 200 }) });
    const r = await report({ id: ID, reason: "abuse", captchaToken: "t" });
    expect(r.status).toBe(403);
    expect((await r.json()).error).toBe("captcha_failed");
    stubUpstream({ turnstile: () => new Response(JSON.stringify({ success: true, hostname: "manualyst.com", action: "signin" }), { status: 200 }) });
    expect((await report({ id: ID, reason: "abuse", captchaToken: "t" })).status).toBe(403);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM reports").first()).n).toBe(0);
  });

  it("a wrong id, reason or details is bad_request", async () => {
    for (const json of [{ id: "short", reason: "abuse" }, { id: ID, reason: "boring" }, { id: ID }, { id: ID, reason: "abuse", details: "x".repeat(501) }, { id: ID, reason: "abuse", details: 5 }, { reason: "abuse" }]) {
      const r = await report({ ...json, captchaToken: "t" });
      expect(r.status, JSON.stringify(json).slice(0, 50)).toBe(400);
    }
    expect((await report({ id: ID, reason: "abuse", details: "x".repeat(500), captchaToken: "t" })).status).toBe(202);
    expect(calls.named("turnstile")).toHaveLength(1);
  });

  it("5 reports an hour per IP", async () => {
    for (let i = 0; i < 5; i++) expect((await report({ id: ID, reason: "abuse", captchaToken: "t" })).status).toBe(202);
    const r = await report({ id: ID, reason: "abuse", captchaToken: "t" });
    expect(r.status).toBe(429);
    expect((await r.json()).error).toBe("rate_limited");
    expect((await report({ id: ID, reason: "abuse", captchaToken: "t" }, { ip: "198.51.100.5" })).status).toBe(202);
  });
});

describe("logs", () => {
  it("a whole session logs its own lines only: no full id, token, email, IP, body or secret", async () => {
    const ip = "203.0.113.99";
    const secrets = [];
    const text = await captureLogs(async () => {
      await api("/v1/auth/code", { method: "POST", json: { email: EMAIL }, ip });
      const verified = await (await api("/v1/auth/verify", { method: "POST", json: { email: EMAIL, code: "123456" }, ip })).json();
      await env.DB.prepare("UPDATE accounts SET status = 'approved'").run();
      const auth = verified.session.accessToken;
      secrets.push(auth, verified.session.refreshToken);
      const a = await upload({ auth });
      const b = await upload({ auth, query: "?once=1" });
      secrets.push(a.id, a.deleteToken, b.id, b.deleteToken);
      await api(`/v1/shares/${a.id}`, { ip });
      await api(`/v1/shares/${b.id}`, { ip });
      await api(`/v1/shares/${b.id}`, { ip });
      await api("/v1/shares", { auth, ip });
      await api(`/v1/shares/${a.id}`, { method: "DELETE", headers: { "x-delete-token": "x".repeat(43) }, ip });
      await api(`/v1/shares/${a.id}`, { method: "DELETE", headers: { "x-delete-token": a.deleteToken }, ip });
      await api("/v1/reports", { method: "POST", json: { id: a.id, reason: "abuse", details: "private details here", captchaToken: "captcha-token-value" }, ip });
      await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: verified.session.refreshToken }, ip });
      await api("/v1/auth/logout", { method: "POST", auth, ip });
      await cron();
      await api("/v1/account", { method: "DELETE", auth, headers: { "x-confirm": "delete" }, ip });
      // What a log line may carry of an id.
      expect(short(a.id)).toHaveLength(6);
      secrets.push("private details here", "captcha-token-value");
    });
    expect(text).toContain('"event":"share.create"');
    expect(text).toContain('"event":"share.burn"');
    expect(text).toContain('"event":"share.revoke"');
    expect(text).toContain('"event":"sweep"');
    expect(text).toContain(`"id":"${secrets[2].slice(0, 6)}"`);
    for (const s of [...secrets, EMAIL, "example.com", "203.0.113.99", SUB, env.SUPABASE_SECRET_KEY, env.TURNSTILE_SECRET, env.SUPABASE_PUBLISHABLE_KEY, "refresh-token", "123456"]) {
      expect(text.includes(s), `logged: ${String(s).slice(0, 12)}`).toBe(false);
    }
    for (const line of text.split("\n")) {
      const parsed = JSON.parse(line);
      if (parsed.id !== undefined) expect(parsed.id.length).toBeLessThanOrEqual(6);
    }
  });

  it("failures log where and what kind, never the error's message: a D1 error, an R2 error, a Supabase error that repeats the address", async () => {
    await seedAccount();
    const auth = await token();
    const share = await upload({ auth });
    const marker = `secret detail for ${EMAIL} ${share.id}`;
    const brokenDb = { prepare: () => { throw new Error(marker); }, batch: () => { throw new Error(marker); } };
    const brokenBucket = { put: () => { throw new Error(marker); }, get: () => { throw new Error(marker); }, delete: () => { throw new Error(marker); } };
    let statuses;
    const text = await captureLogs(async () => {
      stubUpstream({ otp: () => new Response(JSON.stringify({ msg: marker }), { status: 500 }), verify: () => new Response(JSON.stringify({ msg: marker }), { status: 403 }) });
      statuses = [
        (await api("/v1/account", { auth, vars: { DB: brokenDb } })).status,
        (await api(`/v1/shares/${share.id}`, { vars: { DB: brokenDb } })).status,
        (await api("/v1/shares", { method: "POST", auth, headers: { "content-type": "application/octet-stream" }, body: new Uint8Array(64), vars: { SHARES: brokenBucket } })).status,
        (await api(`/v1/shares/${share.id}`, { vars: { SHARES: brokenBucket } })).status,
        (await api("/v1/auth/code", { method: "POST", json: { email: EMAIL } })).status,
        (await api("/v1/auth/verify", { method: "POST", json: { email: EMAIL, code: "123456" } })).status,
      ];
    });
    expect(statuses).toEqual([500, 500, 500, 500, 502, 400]);
    expect(text).toContain('"event":"error"');
    expect(text).toContain('"where":"fetch"');
    expect(text).toContain('"where":"share.put"');
    for (const s of [marker, "secret detail", EMAIL, share.id, auth]) expect(text.includes(s), s.slice(0, 12)).toBe(false);
    // The failed upload left no record behind.
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM shares").first()).n).toBe(1);
  });

  it("a sweep that fails is logged by its own line, never by an uncaught error's message", async () => {
    const marker = `sweep failure detail ${EMAIL}`;
    const worker = (await import("../src/index.mjs")).default;
    const { createExecutionContext, createScheduledController, waitOnExecutionContext } = await import("cloudflare:test");
    const text = await captureLogs(async () => {
      const ctx = createExecutionContext();
      await worker.scheduled(createScheduledController({ scheduledTime: Date.now(), cron: "0 * * * *" }), { ...env, DB: { prepare: () => { throw new Error(marker); } } }, ctx);
      // Resolves: the failure was caught, so nothing is left for the platform to log.
      await waitOnExecutionContext(ctx);
    });
    // Two pieces of work, each caught by itself: the shares' sweep, and the 12 months of the stats' rows (#203).
    expect(text.split("\n")).toEqual(['{"event":"error","where":"sweep","kind":"Error"}', '{"event":"error","where":"sweep.stats","kind":"Error"}']);
    expect(text).not.toContain("detail");
  });

  it("a 500 answers the contract's server_error and nothing of the cause", async () => {
    const r = await api("/v1/account", { auth: true, vars: { DB: { prepare: () => { throw new Error("no such table: secret_name"); } } } });
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({ error: "server_error", message: "Something went wrong." });
  });
});
