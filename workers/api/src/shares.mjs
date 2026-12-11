// shares.mjs: making, reading, revoking and listing shares. The Worker only ever holds ciphertext: the
// envelope goes to R2 as it came, and the key never leaves the link's fragment. Every way a share can be
// unavailable (missing, expired, revoked, read once already, its account banned) answers the same gone.
import { ApiError } from "./errors.mjs";
import { live, objectKey, quota, requireAccount, shareMode, shareRefusal } from "./accounts.mjs";
import { hit } from "./limits.mjs";
import { log, logError } from "./log.mjs";
import { ID_PATTERN, TOKEN_PATTERN, dayStart, iso, nowSeconds, randomToken, readCapped, sameSecret, sha256Hex } from "./util.mjs";

const VIEWER = "https://manualyst.com/s/";
const EXPIRES = Object.freeze({ "1d": 86400, "7d": 7 * 86400, "30d": 30 * 86400, never: null });
const DEFAULT_EXPIRES = "7d";
// Version byte, IV and tag with nothing between them: a shorter body cannot be an envelope.
const MIN_ENVELOPE = 1 + 12 + 16;

const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json; charset=utf-8" } });

/** POST /v1/shares?expires=1d|7d|30d|never&once=0|1, the envelope as the body. */
export async function createShare(request, env, url) {
  const account = await requireAccount(request, env);
  const refusal = shareRefusal(account, shareMode(env));
  if (refusal) throw new ApiError(refusal);

  const expires = url.searchParams.get("expires") ?? DEFAULT_EXPIRES;
  const onceParam = url.searchParams.get("once") ?? "0";
  // hasOwn, not `in`: "toString" or "constructor" is on every object, and would become the expiry.
  if (!Object.hasOwn(EXPIRES, expires) || (onceParam !== "0" && onceParam !== "1")) throw new ApiError("bad_request");
  if (expires === "never" && account.can_keep !== 1) throw new ApiError("keep_not_allowed");
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/octet-stream")) throw new ApiError("bad_request");

  const q = quota(account);
  if (Number(request.headers.get("content-length") || 0) > q.maxShareBytes) throw new ApiError("too_large");
  const bytes = await readCapped(request.body, q.maxShareBytes);
  if (bytes === null) throw new ApiError("too_large");
  if (bytes.byteLength <= MIN_ENVELOPE) throw new ApiError("bad_request");

  const now = nowSeconds();
  await hit(env.DB, "upload", account.id, q.uploadsPerMinute, 60, now);

  const share = {
    id: randomToken(16),
    kept: expires === "never" ? 1 : 0,
    once: onceParam === "1" ? 1 : 0,
    size: bytes.byteLength,
    expiresAt: EXPIRES[expires] === null ? null : now + EXPIRES[expires],
  };
  const deleteToken = randomToken(32);
  // The quota check and the insert are one statement: parallel uploads cannot pass a quota together.
  // The account must still be there in that statement: it may have been deleted since it was read.
  const made = await env.DB.prepare(
    `INSERT INTO shares (id, account_id, size, kept, once, created_at, expires_at, delete_token_hash)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8
     WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?2)
       AND (SELECT COUNT(*) FROM shares WHERE account_id = ?2 AND created_at >= ?9) < ?10
       AND (SELECT COALESCE(SUM(size), 0) FROM shares WHERE account_id = ?2 AND ${live("?6")}) + ?3 <= ?11`,
  )
    .bind(share.id, account.id, share.size, share.kept, share.once, now, share.expiresAt, await sha256Hex(deleteToken), dayStart(now), q.sharesPerDay, q.maxTotalBytes)
    .run();
  if (made.meta.changes === 0) {
    const still = await env.DB.prepare("SELECT 1 AS found FROM accounts WHERE id = ?1").bind(account.id).first();
    throw new ApiError(still ? "quota_exceeded" : "unauthorized");
  }

  try {
    await env.SHARES.put(objectKey(share), bytes);
  } catch (err) {
    // No bytes, so no share: the record goes and the upload counts for nothing.
    await env.DB.prepare("DELETE FROM shares WHERE id = ?1").bind(share.id).run();
    logError("share.put", err);
    throw new ApiError("server_error");
  }
  // An account deleted while the bytes were on their way has lost its row, and its delete may already
  // have listed its shares: this object would belong to no one, so it goes now.
  const kept = await env.DB.prepare("SELECT 1 AS found FROM shares s JOIN accounts a ON a.id = s.account_id WHERE s.id = ?1").bind(share.id).first();
  if (!kept) {
    await env.SHARES.delete(objectKey(share));
    await env.DB.prepare("DELETE FROM shares WHERE id = ?1").bind(share.id).run();
    throw new ApiError("unauthorized");
  }
  log("share.create", { id: share.id, size: share.size, once: share.once === 1 });
  return json(
    { id: share.id, url: VIEWER + share.id, deleteToken, expiresAt: share.expiresAt === null ? null : iso(share.expiresAt), once: share.once === 1, size: share.size },
    201,
  );
}

/**
 * Marks a one-view share read, in the statement that finds it: of two parallel reads only one gets a
 * row back. Null means it is not there to read (already read, revoked, expired or its account banned).
 */
export async function burn(db, id, now) {
  return db
    .prepare(
      `UPDATE shares SET burned_at = ?2
       WHERE id = ?1 AND once = 1 AND burned_at IS NULL AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?2)
         AND account_id NOT IN (SELECT id FROM accounts WHERE status = 'banned')
       RETURNING id, kept, once, expires_at`,
    )
    .bind(id, now)
    .first();
}

/** GET /v1/shares/:id: the envelope, for anyone holding the id. */
export async function readShare(request, env, ctx, id) {
  // A sandboxed shared page cannot read the answer (CORS), but a no-cors fetch from it would still be
  // served, and would use up a one-view share. Browsers mark such a request cross-site; the viewer on
  // manualyst.com is same-site, and the app sends no such header.
  if (request.headers.get("sec-fetch-site") === "cross-site") throw new ApiError("forbidden");
  if (!ID_PATTERN.test(id)) throw new ApiError("gone");
  const now = nowSeconds();
  let share = await env.DB.prepare(
    `SELECT id, kept, once, expires_at FROM shares
     WHERE id = ?1 AND ${live("?2")} AND account_id NOT IN (SELECT id FROM accounts WHERE status = 'banned')`,
  )
    .bind(id, now)
    .first();
  if (share && share.once === 1) share = await burn(env.DB, id, now);
  if (!share) throw new ApiError("gone");

  const object = await env.SHARES.get(objectKey(share));
  if (!object) throw new ApiError("gone");
  const headers = {
    "content-type": "application/octet-stream",
    "content-length": String(object.size),
    "x-share-expires-at": share.expires_at === null ? "never" : iso(share.expires_at),
    "x-share-once": share.once === 1 ? "1" : "0",
  };
  if (share.once !== 1) return new Response(object.body, { status: 200, headers });

  // One view: the bytes are held in memory (3 MiB at most) so they can be deleted while the answer is
  // still on its way. A transfer that breaks halfway has still used the one view.
  const bytes = await object.arrayBuffer();
  ctx.waitUntil(removeBytes(env, share, now));
  log("share.burn", { id });
  return new Response(bytes, { status: 200, headers });
}

async function removeBytes(env, share, now) {
  try {
    await env.SHARES.delete(objectKey(share));
    await env.DB.prepare("UPDATE shares SET bytes_deleted_at = ?2 WHERE id = ?1").bind(share.id, now).run();
  } catch (err) {
    // The hourly sweep deletes what this missed.
    logError("share.remove", err);
  }
}

/** DELETE /v1/shares/:id with X-Delete-Token: works signed out. The bytes go at once, not at the sweep. */
export async function revokeShare(request, env, id) {
  if (!ID_PATTERN.test(id)) throw new ApiError("gone");
  const now = nowSeconds();
  // A banned account's share is gone for everyone, its delete token's holder included.
  const share = await env.DB.prepare(`SELECT id, kept, delete_token_hash FROM shares WHERE id = ?1 AND ${live("?2")} AND account_id NOT IN (SELECT id FROM accounts WHERE status = 'banned')`)
    .bind(id, now)
    .first();
  if (!share) throw new ApiError("gone");
  const token = request.headers.get("x-delete-token") || "";
  if (!TOKEN_PATTERN.test(token) || !sameSecret(await sha256Hex(token), share.delete_token_hash)) throw new ApiError("forbidden");
  await env.SHARES.delete(objectKey(share));
  await env.DB.prepare("UPDATE shares SET revoked_at = ?2, bytes_deleted_at = ?2 WHERE id = ?1").bind(id, now).run();
  log("share.revoke", { id });
  return new Response(null, { status: 204 });
}

/**
 * GET /v1/shares: the account's shares that are neither revoked nor expired, newest first. A one-view
 * share that was read stays listed, with burned true, for the rest of the UTC day it was made (the sweep
 * then removes its record) or until it expires, whichever is first. Delete tokens are never listed.
 */
export async function listShares(request, env) {
  const account = await requireAccount(request, env);
  const rows = await env.DB.prepare(
    `SELECT id, size, created_at, expires_at, once, burned_at FROM shares
     WHERE account_id = ?1 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?2)
     ORDER BY created_at DESC, id LIMIT 1000`,
  )
    .bind(account.id, nowSeconds())
    .all();
  return json({
    shares: rows.results.map((r) => ({
      id: r.id,
      size: r.size,
      createdAt: iso(r.created_at),
      expiresAt: r.expires_at === null ? null : iso(r.expires_at),
      once: r.once === 1,
      burned: r.burned_at !== null,
    })),
  });
}
