// jwt.test.mjs: the access token check (ES256 against the cached JWKS, every claim of the contract's
// section 5), with a key pair made here. Each case goes through GET /v1/account, so it is the check a
// real request meets.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CONFIRMING_METHODS, MAX_LIFETIME_SECONDS, resetJwks } from "../src/jwt.mjs";
import { base64url } from "../src/util.mjs";
import { advance, api, done, env, fresh, makeKey, seedAccount, state, stubUpstream, token } from "./helpers.mjs";

let calls;
beforeEach(async () => {
  calls = await fresh();
  await seedAccount();
});
afterEach(done);

const status = async (t) => (await api("/v1/account", { auth: t })).status;
const now = () => Math.floor(Date.now() / 1000);

describe("the token's signature and header", () => {
  it("a good token passes", async () => {
    expect(await status(await token())).toBe(200);
  });

  it("any alg but ES256 is refused: HS256, none, RS256", async () => {
    for (const alg of ["HS256", "none", "RS256", "es256", undefined]) expect(await status(await token({}, { header: { alg } })), String(alg)).toBe(401);
    const [h, p] = (await token()).split(".");
    const none = `${base64url(new TextEncoder().encode(JSON.stringify({ alg: "none", kid: "test-key-1" })))}.${p}.`;
    expect((await api("/v1/account", { headers: { authorization: `Bearer ${none}` } })).status).toBe(401);
    expect(h).toBeTruthy();
  });

  it("a token signed by another key under the known kid is refused, and so is a changed payload", async () => {
    const other = await makeKey("test-key-1");
    expect(await status(await token({}, { key: other }))).toBe(401);
    const [h, , s] = (await token()).split(".");
    const [, p2] = (await token({ email: "someone-else@example.com" }, { key: other })).split(".");
    expect(await status(`${h}.${p2}.${s}`)).toBe(401);
  });

  it("malformed tokens are unauthorized, never a crash", async () => {
    for (const auth of ["Bearer", "Bearer a.b", "Bearer a.b.c", "Bearer !!!.###.$$$", "Basic abc", `Bearer ${"e30"}.${"e30"}.${"AAAA"}`, ""]) {
      const r = await api("/v1/account", { headers: auth ? { authorization: auth } : {} });
      expect(r.status, auth).toBe(401);
      expect(await r.json()).toEqual({ error: "unauthorized", message: "Sign in again." });
    }
  });
});

describe("the JWKS cache", () => {
  it("is fetched once and kept for 10 minutes", async () => {
    for (let i = 0; i < 5; i++) expect(await status(await token())).toBe(200);
    expect(calls.named("jwks")).toHaveLength(1);
    expect(calls.named("jwks")[0].url).toBe(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`);
    advance(599);
    expect(await status(await token())).toBe(200);
    expect(calls.named("jwks")).toHaveLength(1);
    advance(2);
    expect(await status(await token())).toBe(200);
    expect(calls.named("jwks")).toHaveLength(2);
  });

  it("an unknown kid refetches it, at most once a minute", async () => {
    expect(await status(await token())).toBe(200);
    const rotated = await makeKey("test-key-2");
    // Within a minute of the last fetch: no refetch, so the new key is not known yet.
    expect(await status(await token({}, { key: rotated }))).toBe(401);
    expect(calls.named("jwks")).toHaveLength(1);
    state.jwks = [state.key.jwk, rotated.jwk];
    advance(61);
    expect(await status(await token({}, { key: rotated }))).toBe(200);
    expect(calls.named("jwks")).toHaveLength(2);
    // A flood of unknown kids cannot make the Worker hammer Supabase.
    const stranger = await makeKey("test-key-3");
    for (let i = 0; i < 5; i++) expect(await status(await token({}, { key: stranger }))).toBe(401);
    expect(calls.named("jwks")).toHaveLength(2);
    advance(61);
    expect(await status(await token({}, { key: stranger }))).toBe(401);
    expect(calls.named("jwks")).toHaveLength(3);
  });

  it("only an EC key on P-256 with a kid is taken from the JWKS: a key of another type or curve is left out", async () => {
    const good = state.key.jwk;
    const variants = {
      "kty RSA": { ...good, kty: "RSA" },
      "kty OKP": { ...good, kty: "OKP", crv: "Ed25519" },
      "crv P-384": { ...good, crv: "P-384" },
      "no kid": { ...good, kid: undefined },
      "alg ES384": { ...good, alg: "ES384" },
      "a broken point": { ...good, x: "AAAA" },
    };
    for (const [name, jwk] of Object.entries(variants)) {
      resetJwks();
      state.jwks = [jwk];
      expect(await status(await token()), name).toBe(401);
    }
    // A JWKS that mixes them still yields the good key, and one with no alg at all is fine.
    resetJwks();
    state.jwks = [variants["kty RSA"], variants["crv P-384"], { ...good, alg: undefined }];
    expect(await status(await token())).toBe(200);
    resetJwks();
    state.jwks = "not a list";
    expect(await status(await token())).toBe(401);
  });

  it("a key that is not ES256 on P-256 is never used; an unreachable JWKS is upstream_error", async () => {
    state.jwks = [{ ...state.key.jwk, alg: "RS256" }];
    expect(await status(await token())).toBe(401);
    done();
    await fresh();
    stubUpstream({ jwks: () => new Response("down", { status: 503 }) });
    const r = await api("/v1/account", { auth: await token() });
    expect(r.status).toBe(502);
    expect((await r.json()).error).toBe("upstream_error");
  });
});

describe("the claims", () => {
  it("iss, aud and role must be this project's authenticated user", async () => {
    for (const over of [{ iss: "https://other.supabase.test/auth/v1" }, { iss: `${env.SUPABASE_URL}/auth/v1/` }, { iss: undefined }, { aud: "anon" }, { aud: ["authenticated"] }, { aud: undefined }, { role: "anon" }, { role: "service_role" }, { role: undefined }]) {
      expect(await status(await token(over)), JSON.stringify(over)).toBe(401);
    }
  });

  it("exp must be in the future with 30 s of leeway, and iat not in the future", async () => {
    expect(await status(await token({ exp: now() - 10 }))).toBe(200);
    expect(await status(await token({ exp: now() - 31 }))).toBe(401);
    expect(await status(await token({ exp: undefined }))).toBe(401);
    expect(await status(await token({ exp: String(now() + 100) }))).toBe(401);
    expect(await status(await token({ iat: now() + 10 }))).toBe(200);
    expect(await status(await token({ iat: now() + 120 }))).toBe(401);
    expect(await status(await token({ iat: undefined }))).toBe(401);
    const t = await token();
    advance(3600 + 31);
    expect(await status(t)).toBe(401);
  });

  it("a token made to live longer than an hour is refused, however fresh: a deleted account's id is only remembered for two", async () => {
    expect(MAX_LIFETIME_SECONDS).toBe(3600);
    expect(await status(await token({ exp: now() + 3600 }))).toBe(200);
    expect(await status(await token({ exp: now() + 3630 }))).toBe(200);
    expect(await status(await token({ exp: now() + 3631 }))).toBe(401);
    expect(await status(await token({ exp: now() + 4 * 3600 }))).toBe(401);
    // Issued two hours ago and still running: longer than an hour, so refused though not expired.
    expect(await status(await token({ iat: now() - 7200, exp: now() + 60 }))).toBe(401);
    expect(await status(await token({ iat: now() - 3500, exp: now() + 100 }))).toBe(200);
  });

  it("an anonymous user, or one without sub or email, is refused", async () => {
    for (const over of [{ is_anonymous: true }, { sub: undefined }, { sub: "" }, { email: undefined }, { email: "" }]) {
      expect(await status(await token(over)), JSON.stringify(over)).toBe(401);
    }
    expect(await status(await token({ is_anonymous: undefined }))).toBe(200);
  });

  it("the email is confirmed only by an emailed-code sign-in (amr), never by user_metadata the person can edit", async () => {
    expect([...CONFIRMING_METHODS]).toEqual(["otp"]);
    expect(await status(await token({ amr: [{ method: "password", timestamp: 1 }, { method: "otp", timestamp: 2 }] }))).toBe(200);
    expect(await status(await token({ amr: ["otp"] }))).toBe(200);
    for (const amr of [undefined, [], [{ method: "password", timestamp: 1 }], [{ method: "anonymous" }], "otp", [null]]) {
      expect(await status(await token({ amr, user_metadata: { email_verified: true } })), JSON.stringify(amr)).toBe(401);
    }
  });
});
