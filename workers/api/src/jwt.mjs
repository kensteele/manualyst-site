// jwt.mjs: checks a Supabase access token with WebCrypto, no JWT library: ES256 only, the key found by
// kid in the project's JWKS (cached), and every claim the contract's section 5 lists. Any failure is
// unauthorized, with nothing about why: the client's answer is the same, refresh once and sign in again.
import { ApiError } from "./errors.mjs";
import { fromBase64url } from "./util.mjs";

const JWKS_TTL_MS = 10 * 60 * 1000; // the JWKS is cached for 10 minutes
const REFETCH_GAP_MS = 60 * 1000; // an unknown kid refetches it, at most once a minute
const LEEWAY_SECONDS = 30;
/** The longest an access token may live: Supabase's default JWT expiry, which the project must keep. */
export const MAX_LIFETIME_SECONDS = 3600;

/**
 * The sign-in methods (the token's amr) that prove the address was confirmed: an emailed code. This is
 * the one place that decides it. user_metadata.email_verified is not used: a signed-in person can
 * rewrite their own user_metadata at Supabase. To be checked against a real token at setup.
 */
export const CONFIRMING_METHODS = Object.freeze(["otp"]);

// Public keys only, the same for every request: a cache, not request state.
const cache = { keys: new Map(), fetchedAt: 0 };

/** For tests: forget the cached keys. */
export function resetJwks() {
  cache.keys = new Map();
  cache.fetchedAt = 0;
}

async function fetchJwks(env) {
  let jwks;
  try {
    const r = await fetch(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error("jwks");
    jwks = await r.json();
  } catch {
    throw new ApiError("upstream_error");
  }
  const keys = new Map();
  for (const jwk of Array.isArray(jwks && jwks.keys) ? jwks.keys : []) {
    if (!jwk || jwk.kty !== "EC" || jwk.crv !== "P-256" || typeof jwk.kid !== "string") continue;
    if (jwk.alg && jwk.alg !== "ES256") continue;
    try {
      const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      keys.set(jwk.kid, key);
    } catch {
      // A key that does not import is left out; a token signed with it is then unauthorized.
    }
  }
  cache.keys = keys;
  cache.fetchedAt = Date.now();
}

async function keyFor(env, kid) {
  const age = Date.now() - cache.fetchedAt;
  if (cache.fetchedAt === 0 || age >= JWKS_TTL_MS) await fetchJwks(env);
  else if (!cache.keys.has(kid) && age >= REFETCH_GAP_MS) await fetchJwks(env);
  return cache.keys.get(kid) || null;
}

function part(text) {
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fromBase64url(text)));
}

/** True when the token's sign-in proves a confirmed address (see CONFIRMING_METHODS). */
export function emailConfirmed(claims) {
  return Array.isArray(claims.amr) && claims.amr.some((m) => m && CONFIRMING_METHODS.includes(typeof m === "string" ? m : m.method));
}

/** How old the emailed code behind a token may be for a request that changes someone's account (#208). */
export const FRESH_CODE_SECONDS = 600;

/**
 * True when the newest emailed code behind these claims was typed at most FRESH_CODE_SECONDS before `now`.
 * Supabase writes each amr entry as {method, timestamp}, the time that method was last used in Unix seconds,
 * and a refresh copies the stored entries unchanged: a session kept alive by refreshing never becomes fresh
 * again, while its token's iat does. An entry without such a time, or one further in the future than the
 * leeway iat has (Supabase's clock and ours may differ), is not fresh: a claim that is not understood must
 * not open anything. A token with a phone is never fresh: a code sent to a phone is marked `otp` too, and
 * whoever holds a copied session could add a phone of their own. Supabase writes "" when there is none.
 */
export function freshCode(claims, now) {
  if ((claims.phone ?? "") !== "") return false;
  const entries = Array.isArray(claims.amr) ? claims.amr : [];
  const times = entries.filter((m) => m && typeof m === "object" && CONFIRMING_METHODS.includes(m.method)).map((m) => m.timestamp);
  if (times.length === 0 || !times.every((t) => Number.isSafeInteger(t) && t > 0)) return false;
  const age = now - Math.max(...times);
  return age >= -LEEWAY_SECONDS && age <= FRESH_CODE_SECONDS;
}

/** The token's claims when everything holds; otherwise throws unauthorized. */
export async function verifyAccessToken(token, env) {
  const no = () => new ApiError("unauthorized");
  const pieces = String(token).split(".");
  if (pieces.length !== 3) throw no();
  let header, claims, signature;
  try {
    header = part(pieces[0]);
    claims = part(pieces[1]);
    signature = fromBase64url(pieces[2]);
  } catch {
    throw no();
  }
  if (!header || header.alg !== "ES256" || typeof header.kid !== "string" || !claims || typeof claims !== "object") throw no();
  const key = await keyFor(env, header.kid);
  if (!key) throw no();
  const signed = new TextEncoder().encode(`${pieces[0]}.${pieces[1]}`);
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, signature, signed);
  if (!ok) throw no();

  const now = Date.now() / 1000;
  if (claims.iss !== `${env.SUPABASE_URL}/auth/v1`) throw no();
  if (claims.aud !== "authenticated" || claims.role !== "authenticated") throw no();
  if (typeof claims.exp !== "number" || claims.exp <= now - LEEWAY_SECONDS) throw no();
  if (typeof claims.iat !== "number" || claims.iat > now + LEEWAY_SECONDS) throw no();
  // No token may live longer than an hour: a deleted account's id is remembered for two (sweep.mjs),
  // and that only keeps the account deleted if every token issued before the delete has run out.
  if (claims.exp - claims.iat > MAX_LIFETIME_SECONDS + LEEWAY_SECONDS) throw no();
  if (claims.is_anonymous === true) throw no();
  if (typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 64) throw no();
  if (typeof claims.email !== "string" || !claims.email || claims.email.length > 254) throw no();
  if (!emailConfirmed(claims)) throw no();
  return claims;
}
