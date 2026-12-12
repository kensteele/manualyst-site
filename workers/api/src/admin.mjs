// admin.mjs: who is an admin, and the owner's two read-only routes (#203): GET /v1/admin/stats and
// GET /v1/admin/activity?email=, the same data as the admin script's `stats` and `activity` (stats.mjs
// reads both). The accounts list and the routes that change an account are in admin-accounts.mjs (#208),
// behind the same check. An admin is a signed-in caller whose token's confirmed address is in the var
// ADMIN_EMAILS (comma separated) and whose account is approved; anyone else gets the same 403 as every other
// refusal, before anything of the request is read. With the var unset or empty nobody is an admin.
import { accountFor } from "./accounts.mjs";
import { ApiError } from "./errors.mjs";
import { verifyAccessToken } from "./jwt.mjs";
import { hit } from "./limits.mjs";
import { readActivity, readStats } from "./stats.mjs";
import { bearer, normalEmail, nowSeconds } from "./util.mjs";

/** Every admin route shares one count per account, as the release routes do. */
export const ADMIN_CALLS_PER_HOUR = 120;
const HOUR = 3600;
const JSON_TYPE = "application/json; charset=utf-8";

/** The addresses the var names, each held to an address's shape; anything else in it names nobody. */
export function adminEmails(env) {
  return typeof env.ADMIN_EMAILS === "string" ? env.ADMIN_EMAILS.split(",").map(normalEmail).filter(Boolean) : [];
}

/**
 * The signed-in admin's { account, claims }, or 403. The address is the token's (confirmed by the emailed
 * code: jwt.mjs), never one the request names, and the status is read from D1 now, so a suspended or banned
 * owner account is no admin. The limit is counted only for an admin. A route that changes something must
 * also ask `freshCode` of the claims: this alone says who it is, not how long ago they proved it.
 */
export async function requireAdmin(request, env) {
  const claims = await verifyAccessToken(bearer(request), env);
  const account = await accountFor(env, claims);
  const email = normalEmail(claims.email);
  if (!email || account.status !== "approved" || !adminEmails(env).includes(email)) throw new ApiError("forbidden");
  await hit(env.DB, "admin", account.id, ADMIN_CALLS_PER_HOUR, HOUR, nowSeconds());
  return { account, claims };
}

const sqlOf = (env) => async (text) => (await env.DB.prepare(text).all()).results;
export const answer = (value) => new Response(JSON.stringify(value), { headers: { "content-type": JSON_TYPE } });

/** GET /v1/admin/stats: accounts by status, the last 30 days by day, downloads per version. */
export async function adminStats(request, env) {
  await requireAdmin(request, env);
  return answer(await readStats(sqlOf(env), nowSeconds()));
}

/** GET /v1/admin/activity?email=: that address's sign-ins and downloads with their times. */
export async function adminActivity(request, env, url) {
  await requireAdmin(request, env);
  const email = normalEmail(url.searchParams.get("email"));
  if (!email || [...url.searchParams.keys()].length !== 1) throw new ApiError("bad_request");
  return answer(await readActivity(sqlOf(env), email));
}
