// accounts.mjs: the account rows in D1, keyed by the access token's sub: statuses, the sharing mode,
// quotas with their per-account overrides, usage, and deleting an account. The row is read on every
// request, so a suspension or a ban holds before the access token expires.
import { ApiError } from "./errors.mjs";
import { verifyAccessToken } from "./jwt.mjs";
import { deleteUser } from "./supabase.mjs";
import { isThrowaway } from "./throwaway.mjs";
import { bearer, dayStart, iso, nowSeconds, randomToken } from "./util.mjs";

/** The quotas an account has unless its row overrides one (the admin script's `quota`). */
export const DEFAULTS = Object.freeze({ maxShareBytes: 3145728, sharesPerDay: 100, maxTotalBytes: 500000000, uploadsPerMinute: 10 });

export const shareMode = (env) => (env.SHARE_MODE === "open" ? "open" : "approved-only");

export function quota(row) {
  return {
    maxShareBytes: row.max_share_bytes ?? DEFAULTS.maxShareBytes,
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

export async function accountFor(env, claims) {
  const email = claims.email.trim().toLowerCase();
  let row = await env.DB.prepare("SELECT * FROM accounts WHERE id = ?1").bind(claims.sub).first();
  if (!row) {
    if (isThrowaway(email)) throw new ApiError("throwaway_email");
    await env.DB.prepare("INSERT OR IGNORE INTO accounts (id, email, status, download_key, created_at) VALUES (?1, ?2, 'pending', ?3, ?4)")
      .bind(claims.sub, email, randomToken(16), nowSeconds())
      .run();
    row = await env.DB.prepare("SELECT * FROM accounts WHERE id = ?1").bind(claims.sub).first();
  } else if (row.email !== email) {
    // The approval list shows the address the person signs in with now; a throwaway one is refused
    // here as it would be for a new row.
    if (isThrowaway(email)) throw new ApiError("throwaway_email");
    await env.DB.prepare("UPDATE accounts SET email = ?2 WHERE id = ?1").bind(claims.sub, email).run();
    row.email = email;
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

/**
 * Deletes an account: the Supabase user first (if that fails nothing has changed and the person can
 * try again), then its shares' bytes, then its shares' records and its row.
 */
export async function deleteAccount(env, row) {
  await deleteUser(env, row.id);
  const shares = await env.DB.prepare("SELECT id, kept FROM shares WHERE account_id = ?1 AND bytes_deleted_at IS NULL").bind(row.id).all();
  await deleteObjects(env, shares.results.map(objectKey));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM shares WHERE account_id = ?1").bind(row.id),
    env.DB.prepare("DELETE FROM accounts WHERE id = ?1").bind(row.id),
  ]);
}
