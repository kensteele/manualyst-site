// util.mjs: the small shared pieces: base64url, hashing, random ids, the clock in seconds, timestamps
// in the contract's format, and reading a request's JSON or bearer token.
import { ApiError } from "./errors.mjs";

export const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** An account's id: the token's sub, which Supabase makes as a UUID. */
export const ACCOUNT_ID = /^[A-Za-z0-9-]{1,64}$/;
/** The site's own origins: the only ones CORS answers, and what "the site" means where a client is noted (#203). */
export const SITE_ORIGINS = Object.freeze(["https://manualyst.com", "https://www.manualyst.com"]);

/** Unix seconds. Every time in D1 and every comparison goes through this, so tests can move the clock. */
export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** The start of the UTC day holding `seconds`: the daily share count runs from here. */
export const dayStart = (seconds) => seconds - (seconds % 86400);

/** Second-precision ISO time ("2026-12-10T00:00:00Z"), as the contract's examples have it. */
export const iso = (seconds) => new Date(seconds * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");

export function base64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64url(text) {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** `n` random bytes from the CSPRNG, base64url: 16 for a share id, 32 for a delete token. */
export function randomToken(n) {
  return base64url(crypto.getRandomValues(new Uint8Array(n)));
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares two strings of the same known format without leaking where they differ. */
export function sameSecret(a, b) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.byteLength !== y.byteLength) return false;
  return crypto.subtle.timingSafeEqual(x, y);
}

/** The request's JSON object, read with a cap so a body can never be large. Anything else: bad_request. */
export async function readJson(request, maxBytes = 4096) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new ApiError("bad_request");
  const bytes = await readCapped(request.body, maxBytes);
  if (bytes === null) throw new ApiError("bad_request");
  let value;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new ApiError("bad_request");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError("bad_request");
  return value;
}

/** A body's bytes, or null once it passes `maxBytes`: the rest is never read. */
export async function readCapped(body, maxBytes) {
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** The access token of `Authorization: Bearer <token>`, or unauthorized. */
export function bearer(request) {
  const m = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get("authorization") || "");
  if (!m) throw new ApiError("unauthorized");
  return m[1];
}

/**
 * The caller's network address. Cloudflare sets this header itself; a client cannot forge it through the
 * edge. Requests without one are counted together as "unknown", never let past a limit uncounted.
 */
export const clientIp = (request) => request.headers.get("cf-connecting-ip") || "unknown";

/**
 * What a per-IP limit counts for this client address. An IPv4 address counts as itself. One IPv6
 * customer usually holds a whole /64 and can use any address in it, so an IPv6 address counts as its
 * /64 (its first four groups); an IPv4 address written inside IPv6 counts as the IPv4 address.
 */
export function limitKeyForIp(ip) {
  const text = String(ip).trim().toLowerCase();
  if (!text.includes(":")) return text;
  const tail = text.slice(text.lastIndexOf(":") + 1);
  if (tail.includes(".")) return tail;
  const [head, rest] = text.split("::");
  const left = head ? head.split(":") : [];
  const right = rest ? rest.split(":") : [];
  // "::" stands for as many zero groups as it takes to make eight.
  const groups = rest === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return text;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** A trimmed, lower-case email address, or null when it does not have an address's shape. */
export function normalEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254) return null;
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email) ? email : null;
}
