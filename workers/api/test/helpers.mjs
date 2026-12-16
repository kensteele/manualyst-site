// helpers.mjs: what every Worker test shares: a clean local D1 and R2, a clock that can be moved, a test
// ES256 key pair and tokens signed with it, a stand-in for every outside service the Worker calls
// (Supabase Auth, Turnstile siteverify and Resend, through a stubbed global fetch), and a way to call the Worker.
// Nothing here reaches a real service.
import { createExecutionContext, createScheduledController, env, waitOnExecutionContext } from "cloudflare:test";
import { vi } from "vitest";
import worker from "../src/index.mjs";
import { resetJwks } from "../src/jwt.mjs";
import { base64url } from "../src/util.mjs";

export { env };
export const fixture = JSON.parse(env.TEST_FIXTURE);
/** The #192 fixture (sign in to download), the same bytes in the app and the site. */
export const downloadFixture = JSON.parse(env.TEST_DOWNLOAD_FIXTURE);
export const BASE = "https://api.manualyst.com";
export const SITE = "https://manualyst.com";
export const SUB = "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f";
export const EMAIL = "person@example.com";
/** The clock every test starts at: noon UTC, so an hour either way stays in the same day. */
export const T0 = Date.parse("2026-12-10T12:00:00Z");

const encode = (value) => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** A fresh ES256 key pair with its public JWK, as Supabase publishes one. */
export async function makeKey(kid) {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { kid, privateKey: pair.privateKey, jwk: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, kid, alg: "ES256", use: "sig" } };
}

export const state = { key: null, jwks: [] };

/** The claims of a good access token from an emailed-code sign-in; `over` replaces or (undefined) removes. */
export function claims(over = {}) {
  const now = Math.floor(Date.now() / 1000);
  const c = {
    iss: `${env.SUPABASE_URL}/auth/v1`,
    aud: "authenticated",
    role: "authenticated",
    exp: now + 3600,
    iat: now,
    sub: SUB,
    email: EMAIL,
    is_anonymous: false,
    amr: [{ method: "otp", timestamp: now }],
    ...over,
  };
  for (const k of Object.keys(c)) if (c[k] === undefined) delete c[k];
  return c;
}

/** A signed token. `header` overrides header fields; `key` signs with another key. */
export async function token(over = {}, { key = state.key, header = {} } = {}) {
  const head = encode({ alg: "ES256", typ: "JWT", kid: key.kid, ...header });
  const body = encode(claims(over));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${base64url(sig)}`;
}

const jsonResponse = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });

/**
 * Replaces global fetch with stand-ins for Supabase Auth, Turnstile and Resend, and returns the list of
 * calls made (url, method, path, headers, body). `handlers` overrides one by name: jwks, otp, verify, token,
 * logout, adminDelete, turnstile, resend. Any other URL throws, so a test can never reach the network.
 */
export function stubUpstream(handlers = {}) {
  const calls = [];
  const defaults = {
    jwks: () => jsonResponse({ keys: state.jwks }),
    otp: () => jsonResponse({}),
    verify: async (call) => jsonResponse({ access_token: await token({ email: JSON.parse(call.body).email }), refresh_token: "refresh-token-1", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: {} }),
    token: async () => jsonResponse({ access_token: await token(), refresh_token: "refresh-token-2", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600 }),
    logout: () => new Response(null, { status: 204 }),
    adminDelete: () => jsonResponse({}),
    turnstile: () => jsonResponse({ success: true, hostname: "manualyst.com", action: "" }),
    resend: () => jsonResponse({ id: "email-1" }),
  };
  const pick = (url, method) => {
    if (url.origin === "https://challenges.cloudflare.com" && url.pathname === "/turnstile/v0/siteverify") return "turnstile";
    if (url.href === "https://api.resend.com/emails" && method === "POST") return "resend";
    if (url.origin !== env.SUPABASE_URL) return null;
    const p = url.pathname;
    if (p === "/auth/v1/.well-known/jwks.json") return "jwks";
    if (p === "/auth/v1/otp") return "otp";
    if (p === "/auth/v1/verify") return "verify";
    if (p === "/auth/v1/token") return "token";
    if (p === "/auth/v1/logout") return "logout";
    if (p.startsWith("/auth/v1/admin/users/") && method === "DELETE") return "adminDelete";
    return null;
  };
  vi.stubGlobal("fetch", async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const name = pick(url, request.method);
    const call = { name, url: request.url, method: request.method, path: url.pathname + url.search, headers: Object.fromEntries(request.headers), body: request.body ? new TextDecoder().decode(await request.arrayBuffer()) : "" };
    calls.push(call);
    if (!name) throw new Error(`unexpected fetch in a test: ${request.method} ${request.url}`);
    return (handlers[name] || defaults[name])(call);
  });
  calls.named = (name) => calls.filter((c) => c.name === name);
  return calls;
}

/** Before each test: an empty database and bucket, the clock at T0, a new signing key, no cached JWKS. */
export async function fresh() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  await env.DB.batch(["shares", "accounts", "reports", "rate_events", "downloads", "public_downloads", "signins", "deleted_accounts", "held_addresses"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
  for (const bucket of [env.SHARES, env.RELEASES]) {
    for (;;) {
      const listed = await bucket.list();
      if (listed.objects.length === 0) break;
      await bucket.delete(listed.objects.map((o) => o.key));
    }
  }
  resetJwks();
  state.key = await makeKey("test-key-1");
  state.jwks = [state.key.jwk];
  return stubUpstream();
}

export function done() {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
}

/** Moves the clock forward. */
export const advance = (seconds) => vi.setSystemTime(Date.now() + seconds * 1000);

/**
 * Calls the Worker and waits for its waitUntil work. `auth` is a token (or true for a good one),
 * `vars` overrides the Worker's vars for this call, `ip` is the client address Cloudflare would set.
 */
export async function api(path, { method = "GET", auth, headers = {}, body, json, origin, vars = {}, ip = "203.0.113.7" } = {}) {
  const h = new Headers(headers);
  if (auth) h.set("authorization", `Bearer ${auth === true ? await token() : auth}`);
  if (origin !== undefined) h.set("origin", origin);
  if (ip) h.set("cf-connecting-ip", ip);
  if (json !== undefined) {
    h.set("content-type", "application/json");
    body = JSON.stringify(json);
  }
  const ctx = createExecutionContext();
  const response = await worker.fetch(new Request(BASE + path, { method, headers: h, body }), { ...env, ...vars }, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

/** Runs the Cron Trigger's handler and waits for it. */
export async function cron() {
  const ctx = createExecutionContext();
  await worker.scheduled(createScheduledController({ scheduledTime: Date.now(), cron: "0 * * * *" }), env, ctx);
  await waitOnExecutionContext(ctx);
}

/** Puts an account row in place, as the admin script or an earlier sign-in would have. */
export async function seedAccount({ id = SUB, email = EMAIL, status = "approved", canKeep = 0, downloadKey = `dk-${id}`, ...over } = {}) {
  await env.DB.prepare(
    "INSERT INTO accounts (id, email, status, can_keep, max_share_bytes, shares_per_day, max_total_bytes, uploads_per_minute, download_key, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
  )
    .bind(id, email, status, canKeep, over.maxShareBytes ?? null, over.sharesPerDay ?? null, over.maxTotalBytes ?? null, over.uploadsPerMinute ?? null, downloadKey, Math.floor(Date.parse("2026-12-10T00:00:00Z") / 1000))
    .run();
}

/** A stand-in envelope: version byte, then filler. The Worker never looks inside. */
export function envelope(size = 64) {
  const bytes = new Uint8Array(size).fill(7);
  bytes[0] = 1;
  return bytes;
}

/** Uploads a share as the signed-in person and returns the parsed 201 body. */
export async function upload({ query = "", size = 64, auth = true, vars } = {}) {
  const r = await api(`/v1/shares${query}`, { method: "POST", auth, headers: { "content-type": "application/octet-stream" }, body: envelope(size), vars });
  if (r.status !== 201) throw new Error(`upload failed: ${r.status} ${await r.text()}`);
  return r.json();
}

/** Every line the Worker logged while `fn` ran, as one string. */
export async function captureLogs(fn) {
  const lines = [];
  const spies = ["log", "info", "warn", "error", "debug"].map((m) => vi.spyOn(console, m).mockImplementation((...args) => lines.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "))));
  try {
    await fn();
  } finally {
    for (const s of spies) s.mockRestore();
  }
  return lines.join("\n");
}
