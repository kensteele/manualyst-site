// limits.mjs: exact sliding-window limits kept in D1 (codes per address and per IP, uploads per minute,
// reports, links made without an account). The contract allows D1 counters in place of the Rate Limiting
// binding, which is approximate and counts per location. What is counted (an address, an IP) is stored only
// as a hash: a SHA-256, or for `hitIp` an HMAC under a secret, with another key each day.
import { ApiError } from "./errors.mjs";
import { logError } from "./log.mjs";
import { TOKEN_PATTERN, fromBase64url, iso, limitKeyForIp, sha256Hex } from "./util.mjs";

/**
 * Counts one event against `limit` per `windowSeconds`. The count and the insert are one statement, so
 * parallel requests cannot pass the limit together. Throws rate_limited with the seconds until the
 * oldest counted event leaves the window.
 */
export async function hit(db, kind, value, limit, windowSeconds, now) {
  await count(db, await sha256Hex(`${kind}:${value}`), limit, windowSeconds, now);
}

/**
 * `hit` for a network address, which it counts by limitKeyForIp, but with a stored key that only the
 * service's secret could turn back into an address: there are few enough IPv4 addresses to try every one
 * against a plain hash. The key of the hash is made from IP_LIMIT_KEY and the UTC date of `now`, so one day's
 * rows match nothing of the next. The sweep deletes them within about two hours.
 * The price is that a count starts again at 00:00 UTC. Without a good secret it throws server_error and
 * counts nothing: never a hash under a key that anyone could guess.
 */
export async function hitIp(env, kind, ip, limit, windowSeconds, now) {
  const secret = env.IP_LIMIT_KEY;
  // 43 base64url characters are always 32 bytes.
  if (typeof secret !== "string" || !TOKEN_PATTERN.test(secret)) {
    logError("limit.key", new TypeError("no limit key"));
    throw new ApiError("server_error");
  }
  const dayKey = await hmac(fromBase64url(secret), iso(now).slice(0, 10));
  const mac = await hmac(dayKey, `${kind}:${limitKeyForIp(ip)}`);
  const key = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  await count(env.DB, key, limit, windowSeconds, now);
}

/** HMAC-SHA256 of a text under a key of raw bytes. */
async function hmac(keyBytes, text) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
}

/** The statement and the refusal that `hit` and `hitIp` share, for a key already hashed. */
async function count(db, key, limit, windowSeconds, now) {
  const since = now - windowSeconds;
  const r = await db
    .prepare("INSERT INTO rate_events (key, at) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM rate_events WHERE key = ?1 AND at > ?3) < ?4")
    .bind(key, now, since, limit)
    .run();
  if (r.meta.changes > 0) return;
  const oldest = await db.prepare("SELECT MIN(at) AS at FROM rate_events WHERE key = ?1 AND at > ?2").bind(key, since).first();
  const retryAfter = oldest && oldest.at ? oldest.at + windowSeconds - now : windowSeconds;
  throw new ApiError("rate_limited", { retryAfter: Math.max(1, retryAfter) });
}

/**
 * Gives back one event that `hit` counted at `now`, for a limit that counts only some outcomes (wrong
 * sign-in codes): the slot is taken before the outcome is known, so parallel tries cannot pass the
 * limit together, and returned when the outcome turns out not to count.
 */
export async function release(db, kind, value, now) {
  const key = await sha256Hex(`${kind}:${value}`);
  await db.prepare("DELETE FROM rate_events WHERE rowid = (SELECT rowid FROM rate_events WHERE key = ?1 AND at = ?2 LIMIT 1)").bind(key, now).run();
}

/** The hourly sweep's part: events older than the longest window (an hour) no longer count anywhere. */
export async function sweepEvents(db, now) {
  await db.prepare("DELETE FROM rate_events WHERE at <= ?1").bind(now - 3600).run();
}
