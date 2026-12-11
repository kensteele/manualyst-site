// contract.test.mjs: the Worker against the shared fixture (share-contract-v1.json): the error table,
// the shape of every endpoint's example answer, the common headers on every class of answer, CORS for
// the site's origins and the refusal of every other Origin, and the reserved #192 routes.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ERRORS } from "../src/errors.mjs";
import { DEFAULTS } from "../src/accounts.mjs";
import { ALLOWED_ORIGINS } from "../src/index.mjs";
import { EMAIL, SITE, api, done, env, envelope, fixture, fresh, seedAccount, token, upload } from "./helpers.mjs";

let calls;
beforeEach(async () => {
  calls = await fresh();
});
afterEach(done);

const ISO_SECONDS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/** The same keys, and the same type under each, all the way down; arrays compare their first items. */
function sameShape(actual, expected, at = "$") {
  if (expected === null) return; // a nullable field: the example for the other case pins its type
  if (Array.isArray(expected)) {
    expect(Array.isArray(actual), at).toBe(true);
    if (expected.length && actual.length) sameShape(actual[0], expected[0], `${at}[0]`);
    return;
  }
  expect(typeof actual, at).toBe(typeof expected);
  if (typeof expected !== "object") return;
  expect(Object.keys(actual).sort(), at).toEqual(Object.keys(expected).sort());
  for (const k of Object.keys(expected)) sameShape(actual[k], expected[k], `${at}.${k}`);
}
const example = (name) => fixture.api.examples.find((e) => e.name === name);

describe("the error table", () => {
  it("has exactly the fixture's codes, statuses and messages", () => {
    for (const e of fixture.errors) expect(ERRORS[e.code], e.code).toEqual([e.status, e.message]);
    expect(Object.keys(ERRORS).sort()).toEqual(fixture.errors.map((e) => e.code).sort());
  });

  it("the Worker's constants match the fixture's quotas, origins and patterns", () => {
    expect(DEFAULTS).toEqual({ maxShareBytes: fixture.quotas.maxShareBytes, sharesPerDay: fixture.quotas.sharesPerDay, maxTotalBytes: fixture.quotas.maxTotalBytes, uploadsPerMinute: fixture.quotas.uploadsPerMinute });
    expect([...ALLOWED_ORIGINS]).toEqual(fixture.api.allowedOrigins);
    expect(fixture.envelope.maxBytes).toBe(DEFAULTS.maxShareBytes);
  });
});

describe("each example in the fixture", () => {
  it("auth.code", async () => {
    const e = example("auth.code");
    const r = await api(e.path, { method: e.method, json: e.body, origin: SITE });
    expect(r.status).toBe(e.status);
    expect(await r.json()).toEqual(e.response);
  });

  it("auth.verify", async () => {
    const e = example("auth.verify");
    const r = await api(e.path, { method: e.method, json: e.body });
    expect(r.status).toBe(e.status);
    const body = await r.json();
    sameShape(body, e.response);
    expect(body.account.createdAt).toMatch(ISO_SECONDS);
    expect(body.account.email).toBe(EMAIL);
  });

  it("auth.refresh", async () => {
    const e = example("auth.refresh");
    const r = await api(e.path, { method: e.method, json: { refreshToken: "refresh-token-1" } });
    expect(r.status).toBe(e.status);
    sameShape(await r.json(), e.response);
  });

  it("auth.logout", async () => {
    const e = example("auth.logout");
    const r = await api(e.path, { method: e.method, auth: true });
    expect(r.status).toBe(e.status);
    expect(await r.text()).toBe("");
  });

  it("account.get, approved and pending", async () => {
    await seedAccount();
    await upload({ size: 1234 });
    const e = example("account.get");
    const r = await api(e.path, { auth: true });
    expect(r.status).toBe(e.status);
    expect(await r.json()).toEqual(e.response);

    await env.DB.prepare("UPDATE accounts SET status = 'pending'").run();
    const p = example("account.get.pending");
    expect(await (await api(p.path, { auth: true })).json()).toEqual(p.response);
  });

  it("account.delete", async () => {
    await seedAccount();
    const e = example("account.delete");
    const r = await api(e.path, { method: e.method, auth: true, headers: e.headers });
    expect(r.status).toBe(e.status);
  });

  it("shares.create, shares.create.never, shares.read, shares.list, shares.delete and its refusals", async () => {
    await seedAccount({ canKeep: 1 });
    const c = example("shares.create");
    const made = await api(c.path, { method: c.method, auth: true, headers: { "content-type": c.contentType }, body: envelope(1234) });
    expect(made.status).toBe(c.status);
    const share = await made.json();
    sameShape(share, c.response);
    expect(share.id).toMatch(new RegExp(fixture.link.idPattern));
    expect(share.deleteToken).toMatch(new RegExp(fixture.link.deleteTokenPattern));
    expect(share.url).toBe(fixture.link.viewerBase + share.id);
    expect(share.url).not.toContain("#");
    expect(share.expiresAt).toBe("2026-12-17T12:00:00Z");
    expect(share).toMatchObject({ once: false, size: 1234 });

    const n = example("shares.create.never");
    const never = await api(n.path, { method: n.method, auth: true, headers: { "content-type": n.contentType }, body: envelope(1234) });
    expect(never.status).toBe(n.status);
    const kept = await never.json();
    expect(Object.keys(kept).sort()).toEqual(Object.keys(n.response).sort());
    expect(kept.expiresAt).toBeNull();

    const rd = example("shares.read");
    const read = await api(`/v1/shares/${share.id}`);
    expect(read.status).toBe(rd.status);
    expect(read.headers.get("content-type")).toBe(rd.contentType);
    expect(read.headers.get("x-share-expires-at")).toBe("2026-12-17T12:00:00Z");
    expect(read.headers.get("x-share-once")).toBe(rd.responseHeaders["x-share-once"]);
    expect(new Uint8Array(await read.arrayBuffer())).toEqual(envelope(1234));
    expect((await api(`/v1/shares/${kept.id}`)).headers.get("x-share-expires-at")).toBe("never");

    const l = example("shares.list");
    const list = await api(l.path, { auth: true });
    expect(list.status).toBe(l.status);
    const listed = await list.json();
    sameShape({ shares: listed.shares.filter((s) => s.id === share.id) }, l.response);
    expect(listed.shares.map((s) => s.id).sort()).toEqual([share.id, kept.id].sort());
    expect(JSON.stringify(listed)).not.toContain(share.deleteToken);
    for (const s of listed.shares) expect(s.createdAt).toMatch(ISO_SECONDS);

    const w = example("shares.delete.wrong");
    const wrong = await api(`/v1/shares/${share.id}`, { method: w.method, headers: w.headers });
    expect(wrong.status).toBe(w.status);
    expect(await wrong.json()).toEqual(w.response);

    const d = example("shares.delete");
    const gone = await api(`/v1/shares/${share.id}`, { method: d.method, headers: { "X-Delete-Token": share.deleteToken } });
    expect(gone.status).toBe(d.status);

    const g = example("shares.read.gone");
    const after = await api(`/v1/shares/${share.id}`);
    expect(after.status).toBe(g.status);
    expect(await after.json()).toEqual(g.response);
  });

  it("reports.create", async () => {
    const e = example("reports.create");
    const r = await api(e.path, { method: e.method, json: e.body, origin: SITE });
    expect(r.status).toBe(e.status);
    expect(await r.json()).toEqual(e.response);
  });

  it("covers every example the fixture lists", () => {
    expect(fixture.api.examples.map((e) => e.name).sort()).toEqual(
      ["account.delete", "account.get", "account.get.pending", "auth.code", "auth.logout", "auth.refresh", "auth.verify", "reports.create", "shares.create", "shares.create.never", "shares.delete", "shares.delete.wrong", "shares.list", "shares.read", "shares.read.gone"].sort(),
    );
  });
});

describe("headers on every class of answer", () => {
  async function answers() {
    await seedAccount();
    const share = await upload();
    return {
      json: await api("/v1/account", { auth: true, origin: SITE }),
      bytes: await api(`/v1/shares/${share.id}`, { origin: SITE }),
      empty: await api("/v1/auth/logout", { method: "POST", auth: true, origin: SITE }),
      error: await api("/v1/account", { origin: SITE }),
      preflight: await api("/v1/shares", { method: "OPTIONS", origin: SITE, headers: { "access-control-request-method": "POST" } }),
      release: await api("/v1/releases/latest", { origin: SITE }),
      unknown: await api("/v1/nothing", { origin: SITE }),
      foreign: await api("/v1/account", { auth: true, origin: "https://evil.example" }),
      crash: await api("/v1/account", { auth: true, origin: SITE, vars: { DB: null } }),
    };
  }

  it("the four common headers are on all of them, with the fixture's values", async () => {
    const all = await answers();
    expect(all.crash.status).toBe(500);
    for (const [name, r] of Object.entries(all)) {
      for (const [k, v] of Object.entries(fixture.api.commonHeaders)) expect(r.headers.get(k), `${name}: ${k}`).toBe(v);
    }
  });

  it("CORS names the site's origin exactly, exposes the fixture's headers, and is absent for anyone else", async () => {
    const all = await answers();
    for (const name of ["json", "bytes", "empty", "error", "preflight", "release", "unknown", "crash"]) {
      expect(all[name].headers.get("access-control-allow-origin"), name).toBe(SITE);
    }
    expect(all.bytes.headers.get("access-control-expose-headers").split(", ")).toEqual(fixture.api.exposedHeaders);
    expect(all.preflight.status).toBe(204);
    expect(all.preflight.headers.get("access-control-allow-headers").split(", ")).toEqual(fixture.api.allowedRequestHeaders);
    expect(all.preflight.headers.get("access-control-allow-methods")).toContain("DELETE");
    // X-Confirm is what lets the site delete an account: without it the browser's preflight fails.
    expect(all.preflight.headers.get("access-control-allow-headers")).toContain("x-confirm");
    expect(all.foreign.headers.get("access-control-allow-origin")).toBeNull();
    const www = await api("/v1/account", { auth: true, origin: "https://www.manualyst.com" });
    expect(www.headers.get("access-control-allow-origin")).toBe("https://www.manualyst.com");
    const app = await api("/v1/account", { auth: true });
    expect(app.status).toBe(200);
    expect(app.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("refuses a foreign Origin and the null Origin of a sandboxed page, on every method, before anything else", async () => {
    await seedAccount();
    const share = await upload();
    for (const origin of ["null", "https://evil.example", "http://manualyst.com", "https://manualyst.com.evil.example", "https://sub.manualyst.com"]) {
      for (const [path, init] of [
        [`/v1/shares/${share.id}`, {}],
        ["/v1/account", { auth: await token() }],
        ["/v1/shares", { method: "OPTIONS" }],
        ["/v1/auth/code", { method: "POST", json: { email: EMAIL } }],
        [`/v1/shares/${share.id}`, { method: "DELETE", headers: { "x-delete-token": share.deleteToken } }],
      ]) {
        const r = await api(path, { ...init, origin });
        expect(r.status, `${origin} ${path}`).toBe(403);
        expect(await r.json()).toEqual({ error: "forbidden", message: "Not allowed." });
      }
    }
    expect((await api(`/v1/shares/${share.id}`)).status).toBe(200);
    expect(calls.named("otp")).toHaveLength(0);
  });

  it("errors are {error, message} JSON; an unknown route or method is bad_request", async () => {
    for (const [path, method] of [["/v1/nothing", "GET"], ["/", "GET"], ["/v1/account", "PUT"], ["/v1/shares/abc/def", "GET"]]) {
      const r = await api(path, { method });
      expect(r.status, path).toBe(400);
      expect(r.headers.get("content-type")).toContain("application/json");
      expect(await r.json()).toEqual({ error: "bad_request", message: "That request is not valid." });
    }
  });

  it("the #192 download routes are built: none answers the reserved 501 any more, though the code stays in the table", async () => {
    expect(fixture.api.reserved192).toHaveLength(3);
    // The share fixture still lists not_implemented, so the table keeps it (the errors test above).
    expect(fixture.errors.map((e) => e.code)).toContain("not_implemented");
    // Signed in, with an empty bucket: no release yet; a made-up link is refused. (releases.test.mjs has the rest.)
    const expected = { "/v1/releases/latest": [404, "gone"], "/v1/releases/0.1.11/feed/arm64": [404, "gone"], "/v1/dl/0.1.11/Manualyst.zip?e=1&a=x&s=y": [403, "forbidden"] };
    for (const [path, [status, code]] of Object.entries(expected)) {
      const r = await api(path, { auth: true });
      expect(r.status, path).toBe(status);
      expect((await r.json()).error, path).toBe(code);
    }
  });
});
