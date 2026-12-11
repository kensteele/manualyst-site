// sweep.mjs: the hourly Cron Trigger's work, and the real expiry (the bucket's lifecycle rule is only a
// backstop). It deletes the bytes of every share that no longer opens (expired, revoked, read once, its
// account banned or gone), then the records whose day is over, then old limit counters, and last the
// sign-in and download rows that are 12 months old (#203).
import { deleteObjects, objectKey } from "./accounts.mjs";
import { sweepEvents } from "./limits.mjs";
import { log, logError } from "./log.mjs";
import { sweepStats } from "./stats.mjs";
import { dayStart, nowSeconds } from "./util.mjs";

const BATCH = 500;
// 5,000 shares an hour; what is left waits for the next run. Each round is three D1 queries (a batch
// counts as one), so a full run stays under the 50 queries an invocation gets on the free plan.
const MAX_BATCHES = 10;

export async function sweep(env) {
  const now = nowSeconds();
  // A banned account's shares count as revoked from here on: their bytes are deleted below, so a later
  // unban gives the account back, never its shares.
  await env.DB.prepare("UPDATE shares SET revoked_at = ?1 WHERE revoked_at IS NULL AND account_id IN (SELECT id FROM accounts WHERE status = 'banned')").bind(now).run();

  let deleted = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const rows = await env.DB.prepare(
      `SELECT id, kept FROM shares
       WHERE bytes_deleted_at IS NULL
         AND (revoked_at IS NOT NULL OR burned_at IS NOT NULL OR (expires_at IS NOT NULL AND expires_at <= ?1)
              OR account_id NOT IN (SELECT id FROM accounts))
       LIMIT ${BATCH}`,
    )
      .bind(now)
      .all();
    if (rows.results.length === 0) break;
    await deleteObjects(env, rows.results.map(objectKey));
    await env.DB.batch(rows.results.map((r) => env.DB.prepare("UPDATE shares SET bytes_deleted_at = ?2 WHERE id = ?1").bind(r.id, now)));
    deleted += rows.results.length;
    if (rows.results.length < BATCH) break;
  }

  // A record stays until its day is over, so the daily count holds after a revoke; then it goes.
  await env.DB.prepare("DELETE FROM shares WHERE bytes_deleted_at IS NOT NULL AND created_at < ?1").bind(dayStart(now)).run();
  await sweepEvents(env.DB, now);
  // A deleted account's id is kept two hours: an access token lives one, with room to spare.
  await env.DB.prepare("DELETE FROM deleted_accounts WHERE deleted_at <= ?1").bind(now - 7200).run();
  // Last, and caught: the shares' part above is the real expiry and must never wait on these rows. What
  // a failed run leaves is deleted by the next hour's.
  await sweepStats(env.DB, now).catch((err) => logError("sweep.stats", err));
  log("sweep", { count: deleted });
  return deleted;
}
