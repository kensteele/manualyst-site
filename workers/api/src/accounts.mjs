// accounts.mjs: the account rows in D1, keyed by the access token's sub: statuses, the sharing mode,
// quotas with their per-account overrides, usage, and deleting an account. The row is read on every
// request, so a suspension or a ban holds before the access token expires.
import { ApiError } from "./errors.mjs";
import { verifyAccessToken } from "./jwt.mjs";
import { logError } from "./log.mjs";
import { HOLD_SQL } from "./status.mjs";
import { deleteUser } from "./supabase.mjs";
import { isThrowaway } from "./throwaway.mjs";
import { bearer, dayStart, iso, normalEmail, nowSeconds, randomToken, sha256Hex } from "./util.mjs";

export { HOLD_SQL };

/** The quotas an account has unless its row overrides one (the admin script's `quota`). */
export const DEFAULTS = Object.freeze({ maxShareBytes: 3145728, sharesPerDay: 100, maxTotalBytes: 500000000, uploadsPerMinute: 10 });

export const shareMode = (env) => (env.SHARE_MODE === "open" ? "open" : "approved-only");

export function quota(row) {
  return {
    // An override can lower the size cap, never raise it: 3 MiB is the envelope's limit in the contract.
    maxShareBytes: Math.min(row.max_share_bytes ?? DEFAULTS.maxShareBytes, DEFAULTS.maxShareBytes),
    sharesPerDay: row.shares_per_day ?? DEFAULTS.sharesPerDay,
    maxTotalBytes: row.max_total_bytes ?? DEFAULTS.maxTotalBytes,
    uploadsPerMinute: row.uploads_per_minute ?? DEFAULTS.uploadsPerMinute,
  };
}

/** Why this account may not share now (an error code), or null when it may. */
export function shareRefusal(row, mode) {
  if (row.status === "banned") return "banned";
  if (row.status === "suspended") return "suspended";
  if (row.status === "pending" && mode !== "open") return "pending_approval";
  return null;
}

/** SQL for a share that still opens (not revoked, not read once, not expired); `now` is the bound parameter's name. */
export const live = (now) => `revoked_at IS NULL AND burned_at IS NULL AND (expires_at IS NULL OR expires_at > ${now})`;

/**
 * The signed-in account for this request: checks the token, then reads the row, making it on the first
 * call. A new row is refused for a throwaway address, whatever let the sign-up through.
 */
export async function requireAccount(request, env) {
  const claims = await verifyAccessToken(bearer(request), env);
  return accountFor(env, claims);
}

/** The status held for this address (lower case, trimmed), "banned" or "suspended", or null. Only its hash is kept. */
export async function heldStatus(db, email) {
  const row = await db.prepare("SELECT status FROM held_addresses WHERE hash = ?1").bind(await sha256Hex(email)).first();
  return row ? row.status : null;
}

/**
 * Stores an account's new address, with the status that is held for that address, and answers with the row as
 * it is afterwards. One statement reads both the hold and the account's status: the owner may pause or ban
 * the account while this request runs, and a status read before this would undo that (app #213).
 */
const MOVE_SQL = `UPDATE accounts SET email = ?2, status = CASE (SELECT h.status FROM held_addresses h WHERE h.hash = ?3)
    WHEN 'banned' THEN 'banned'
    WHEN 'suspended' THEN CASE status WHEN 'banned' THEN 'banned' ELSE 'suspended' END
    ELSE status END
  WHERE id = ?1 RETURNING *`;

export async function accountFor(env, claims) {
  // The token is Supabase's, but what is stored and compared is held to an address's shape here.
  const email = normalEmail(claims.email);
  if (!email) throw new ApiError("unauthorized");
  let row = await env.DB.prepare("SELECT * FROM accounts WHERE id = ?1").bind(claims.sub).first();
  if (!row) {
    // A deleted account's token still verifies for up to an hour: it must not make the row again.
    const deleted = await env.DB.prepare("SELECT 1 AS found FROM deleted_accounts WHERE id = ?1").bind(claims.sub).first();
    if (deleted) throw new ApiError("unauthorized");
    if (isThrowaway(email)) throw new ApiError("throwaway_email");
    // A banned or suspended address that signs up again starts where it was left.
    const status = (await heldStatus(env.DB, email)) || "pending";
    await env.DB.prepare("INSERT OR IGNORE INTO accounts (id, email, status, download_key, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(claims.sub, email, status, randomToken(16), nowSeconds())
      .run();
    row = await env.DB.prepare("SELECT * FROM accounts WHERE id = ?1").bind(claims.sub).first();
  } else if (row.email !== email) {
    // The approval list shows the address the person signs in with now. A throwaway one is refused
    // as it would be for a new row, and moving to a banned or suspended address brings that along
    // (a ban always; a suspension unless the account is banned already).
    if (isThrowaway(email)) throw new ApiError("throwaway_email");
    row = await env.DB.prepare(MOVE_SQL).bind(claims.sub, email, await sha256Hex(email)).first();
    // Deleted since it was read: as for a deleted account above.
    if (!row) throw new ApiError("unauthorized");
  }
  return row;
}

async function usage(env, row, now) {
  const u = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM shares WHERE account_id = ?1 AND created_at >= ?3) AS today,
            (SELECT COUNT(*) FROM shares WHERE account_id = ?1 AND ${live("?2")}) AS live,
            (SELECT COALESCE(SUM(size), 0) FROM shares WHERE account_id = ?1 AND ${live("?2")}) AS bytes`,
  )
    .bind(row.id, now, dayStart(now))
    .first();
  return { sharesToday: u.today, liveShares: u.live, totalBytes: u.bytes };
}

/** The contract's Account object. */
export async function accountJson(env, row) {
  const mode = shareMode(env);
  const q = quota(row);
  return {
    id: row.id,
    email: row.email,
    status: row.status,
    mode,
    canShare: shareRefusal(row, mode) === null,
    canKeep: row.can_keep === 1,
    canDownload: row.status !== "banned",
    quota: { maxShareBytes: q.maxShareBytes, sharesPerDay: q.sharesPerDay, maxTotalBytes: q.maxTotalBytes },
    usage: await usage(env, row, nowSeconds()),
    createdAt: iso(row.created_at),
  };
}

/** The R2 key of a share's bytes: exp/ is covered by the bucket's lifecycle rule, keep/ is not. */
export const objectKey = (share) => `${share.kept ? "keep" : "exp"}/${share.id}`;

/** Deletes R2 objects 1,000 at a time (the binding's cap for one call). */
export async function deleteObjects(env, keys) {
  for (let i = 0; i < keys.length; i += 1000) await env.SHARES.delete(keys.slice(i, i + 1000));
}

/** Deletes an account: its shares, its sign-in at Supabase, its row. The order is what makes a failure safe. */
export async function deleteAccount(env, row) {
  const now = nowSeconds();
  // 1. The shares stop opening, whatever fails after this: the sweep deletes a revoked share's bytes.
  //    A banned or suspended account's address is remembered with that status, so deleting the
  //    account and signing up again does not lift it.
  const revoke = () => env.DB.prepare("UPDATE shares SET revoked_at = COALESCE(revoked_at, ?2) WHERE account_id = ?1").bind(row.id, now);
  const first = [revoke()];
  if (row.status === "banned" || row.status === "suspended") first.push(env.DB.prepare(HOLD_SQL).bind(await sha256Hex(row.email), row.status, now));
  await env.DB.batch(first);
  // 2. The sign-in. If Supabase fails here the account is still there and the person can try again.
  await deleteUser(env, row.id);
  // 3. The row goes and its id is remembered: a token issued before now cannot make it again, and an
  //    upload still in flight finds no account (shares.mjs checks after its put). A share made while
  //    Supabase was being asked is revoked here, in the same batch that removes the row.
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO deleted_accounts (id, deleted_at) VALUES (?1, ?2)").bind(row.id, now),
    revoke(),
    env.DB.prepare("DELETE FROM accounts WHERE id = ?1").bind(row.id),
    // The download counts go with the account (#192). A download still being counted finds no account
    // and writes nothing (releases.mjs).
    env.DB.prepare("DELETE FROM downloads WHERE account_id = ?1").bind(row.id),
  ]);
  // 4. The sign-in rows go with the account too (#203). By themselves and caught, not in the batch
  //    above: by then the sign-in at Supabase is gone, so nothing new may stop the row from going.
  //    Rows this leaves have no account, and the sweep deletes those.
  await env.DB.prepare("DELETE FROM signins WHERE account_id = ?1").bind(row.id).run().catch((err) => logError("account.signins", err));
  // 5. The bytes, then the records. If R2 fails the records stay, revoked and without an account, and
  //    the sweep finishes the job.
  const shares = await env.DB.prepare("SELECT id, kept FROM shares WHERE account_id = ?1 AND bytes_deleted_at IS NULL").bind(row.id).all();
  await deleteObjects(env, shares.results.map(objectKey));
  await env.DB.prepare("DELETE FROM shares WHERE account_id = ?1").bind(row.id).run();
}
