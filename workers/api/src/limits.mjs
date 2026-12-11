// limits.mjs: exact sliding-window limits kept in D1 (codes per address and per IP, uploads per minute,
// reports). The contract allows D1 counters in place of the Rate Limiting binding, which is approximate
// and counts per location. What is counted (an address, an IP) is stored only as a SHA-256.
import { ApiError } from "./errors.mjs";
import { sha256Hex } from "./util.mjs";

/**
 * Counts one event against `limit` per `windowSeconds`. The count and the insert are one statement, so
 * parallel requests cannot pass the limit together. Throws rate_limited with the seconds until the
 * oldest counted event leaves the window.
 */
export async function hit(db, kind, value, limit, windowSeconds, now) {
  const key = await sha256Hex(`${kind}:${value}`);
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
