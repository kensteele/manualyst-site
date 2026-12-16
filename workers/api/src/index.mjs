// index.mjs: the Worker behind https://api.manualyst.com/v1. It routes the contract's endpoints (sign-in,
// account, shares, reports, and the release and download routes, signed in (#192) and without an account),
// and wraps every answer the same way: a foreign or null Origin is refused, the common headers and CORS go
// on, and an error becomes the contract's {error, message}. It serves JSON, ciphertext and release files
// only, never HTML. The hourly Cron Trigger runs the sweep. A successful sign-in and a served download,
// with an account or without, are noted for the owner's stats (#203). The routes under /v1/admin are the
// owner's alone: those stats, the accounts list, and the approve, suspend and unsuspend of one account
// (#208).
import { ApiError, errorResponse } from "./errors.mjs";
import { accountFor, accountJson, deleteAccount, heldStatus, requireAccount } from "./accounts.mjs";
import { adminAccounts, adminChange } from "./admin-accounts.mjs";
import { adminActivity, adminStats } from "./admin.mjs";
import { verifyAccessToken } from "./jwt.mjs";
import { hit, release } from "./limits.mjs";
import { log, logError } from "./log.mjs";
import { download, latestRelease, publicDownload, publicFeed, publicLatest, releaseFeed } from "./releases.mjs";
import { createShare, listShares, readShare, revokeShare } from "./shares.mjs";
import { recordSignin, signinClient, sweepStats } from "./stats.mjs";
import * as supabase from "./supabase.mjs";
import { sweep } from "./sweep.mjs";
import { isThrowaway } from "./throwaway.mjs";
import { checkCaptcha } from "./turnstile.mjs";
import { ID_PATTERN, SITE_ORIGINS, bearer, clientIp, limitKeyForIp, normalEmail, nowSeconds, readJson } from "./util.mjs";

export const ALLOWED_ORIGINS = SITE_ORIGINS;
const COMMON_HEADERS = Object.freeze({
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
});
const ALLOW_HEADERS = "authorization, content-type, x-delete-token, x-confirm";
const EXPOSE_HEADERS = "x-share-expires-at, x-share-once, retry-after";
const ALLOW_METHODS = "GET, POST, DELETE, OPTIONS";

// The limits the contract fixes (codes), and those it leaves open (verify, refresh, reports).
const HOUR = 3600;
const CODES_PER_ADDRESS = 3;
const CODES_PER_IP = 10;
const WRONG_CODES_PER_ADDRESS = 10;
const VERIFIES_PER_IP = 20;
const REFRESHES_PER_IP = 60;
const REPORTS_PER_IP = 5;
const REPORT_REASONS = Object.freeze(["illegal", "abuse", "malware", "personal", "other"]);

const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json; charset=utf-8" } });
const empty = () => new Response(null, { status: 204 });
// What the per-IP limits count: the address, or its /64 for IPv6.
const limitIp = (request) => limitKeyForIp(clientIp(request));

/** POST /v1/auth/code {email, captchaToken?}: the same 202 whether or not the account exists. */
async function authCode(request, env, origin) {
  const body = await readJson(request);
  const email = normalEmail(body.email);
  if (!email) throw new ApiError("bad_request");
  if (body.captchaToken !== undefined && typeof body.captchaToken !== "string") throw new ApiError("bad_request");
  if (isThrowaway(email)) throw new ApiError("throwaway_email");
  const ip = clientIp(request);
  if (body.captchaToken) {
    await checkCaptcha(env, body.captchaToken, { action: "signin", ip });
  } else if (origin !== null || env.APP_CODE_REQUESTS === "off") {
    // The site always sends a token. The app and the command line may go without one only while
    // APP_CODE_REQUESTS is on; off sends them to the browser step.
    throw new ApiError("captcha_failed");
  }
  const now = nowSeconds();
  await hit(env.DB, "code-ip", limitIp(request), CODES_PER_IP, HOUR, now);
  await hit(env.DB, "code-address", email, CODES_PER_ADDRESS, HOUR, now);
  // A banned address gets no code: the ban outlives the account it was given to. Said only after
  // the captcha and the limits, so asking which addresses are banned is as limited as asking for codes.
  // (A suspended address still gets its code: a suspended person may sign in.)
  if ((await heldStatus(env.DB, email)) === "banned") throw new ApiError("banned");
  await supabase.requestCode(env, email);
  return json({ sent: true }, 202);
}

/**
 * POST /v1/auth/verify {email, code, client?}: the session and the account (made here on the first
 * sign-in). `client` is the app saying it is the app ("app"); the site is known by its Origin.
 */
async function authVerify(request, env, ctx, origin) {
  const body = await readJson(request);
  const email = normalEmail(body.email);
  if (!email || typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) throw new ApiError("bad_request");
  // Six digits can be guessed, so tries are capped here as well as at Supabase. Every try counts
  // against the caller's IP. Against the address only a wrong code counts in the end, but its slot is
  // taken before Supabase is asked, so a burst of parallel guesses cannot pass the cap together; a try
  // that turns out right, or fails for another reason, gives the slot back.
  const now = nowSeconds();
  await hit(env.DB, "verify-ip", limitIp(request), VERIFIES_PER_IP, HOUR, now);
  await hit(env.DB, "wrong-code", email, WRONG_CODES_PER_ADDRESS, HOUR, now);
  const asked = supabase.verifyCode(env, email, body.code);
  // Giving the slot back hangs on the outcome through waitUntil, not on this request staying alive:
  // a caller that hangs up while Supabase is being asked cannot leave slots taken. If giving it back
  // fails, that is logged and nothing else: the answer below is still the outcome's own.
  ctx.waitUntil(
    asked
      .then(() => true, (err) => !(err instanceof ApiError && err.code === "code_invalid"))
      .then((giveBack) => (giveBack ? release(env.DB, "wrong-code", email, now) : undefined))
      .catch((err) => logError("limit.release", err)),
  );
  const session = await asked;
  const claims = await verifyAccessToken(session.accessToken, env);
  const account = await accountFor(env, claims);
  // One row per sign-in for the owner's stats (#203): the account, the time and the client, nothing of
  // the request. After the answer and never in its way: a count that fails is logged, the sign-in stands.
  ctx.waitUntil(recordSignin(env.DB, account.id, signinClient(origin, body.client), nowSeconds()).catch((err) => logError("signin.count", err)));
  return json({ session, account: await accountJson(env, account) });
}

/** POST /v1/auth/refresh {refreshToken}. */
async function authRefresh(request, env) {
  const body = await readJson(request);
  if (typeof body.refreshToken !== "string" || !/^[A-Za-z0-9._-]{1,1024}$/.test(body.refreshToken)) throw new ApiError("bad_request");
  await hit(env.DB, "refresh-ip", limitIp(request), REFRESHES_PER_IP, HOUR, nowSeconds());
  return json({ session: await supabase.refreshSession(env, body.refreshToken) });
}

/** POST /v1/auth/logout: revokes the session's refresh token at Supabase. */
async function authLogout(request, env) {
  const token = bearer(request);
  await verifyAccessToken(token, env);
  await supabase.logout(env, token);
  return empty();
}

/** POST /v1/reports {id, reason, details, captchaToken}: kept even when the share is gone. */
async function createReport(request, env) {
  const body = await readJson(request);
  const details = body.details === undefined ? "" : body.details;
  if (typeof body.id !== "string" || !ID_PATTERN.test(body.id) || !REPORT_REASONS.includes(body.reason) || typeof details !== "string" || details.length > 500) {
    throw new ApiError("bad_request");
  }
  const ip = clientIp(request);
  await checkCaptcha(env, body.captchaToken, { action: "report", ip });
  const now = nowSeconds();
  await hit(env.DB, "report-ip", limitIp(request), REPORTS_PER_IP, HOUR, now);
  // The share's account is noted while it is still known, so a report leads to it.
  const share = await env.DB.prepare("SELECT account_id FROM shares WHERE id = ?1").bind(body.id).first();
  await env.DB.prepare("INSERT INTO reports (share_id, reason, details, account_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(body.id, body.reason, details, share ? share.account_id : null, now)
    .run();
  log("report", { id: body.id, kind: body.reason });
  return json({ received: true }, 202);
}

async function route(request, env, ctx, url, origin) {
  const { pathname } = url;
  const method = request.method;
  const is = (m, p) => method === m && pathname === p;

  if (is("POST", "/v1/auth/code")) return authCode(request, env, origin);
  if (is("POST", "/v1/auth/verify")) return authVerify(request, env, ctx, origin);
  if (is("POST", "/v1/auth/refresh")) return authRefresh(request, env);
  if (is("POST", "/v1/auth/logout")) return authLogout(request, env);

  if (is("GET", "/v1/account")) return json(await accountJson(env, await requireAccount(request, env)));
  if (is("DELETE", "/v1/account")) {
    const account = await requireAccount(request, env);
    if (request.headers.get("x-confirm") !== "delete") throw new ApiError("bad_request");
    await deleteAccount(env, account);
    log("account.delete");
    return empty();
  }

  if (is("POST", "/v1/shares")) return createShare(request, env, url);
  if (is("GET", "/v1/shares")) return listShares(request, env);
  const share = /^\/v1\/shares\/([^/]+)$/.exec(pathname);
  if (share && method === "GET") return readShare(request, env, ctx, share[1]);
  if (share && method === "DELETE") return revokeShare(request, env, share[1]);

  if (is("POST", "/v1/reports")) return createReport(request, env);

  // Sign in to download (#192). The two release routes need the Bearer; a download needs only its
  // signed link, and anything under /v1/dl/ that is not one is refused there, never as an unknown route.
  if (is("GET", "/v1/releases/latest")) return latestRelease(request, env);
  const feed = /^\/v1\/releases\/([^/]+)\/feed\/([^/]+)$/.exec(pathname);
  if (feed && method === "GET") return releaseFeed(request, env, feed[1], feed[2]);
  if ((method === "GET" || method === "HEAD") && pathname.startsWith("/v1/dl/")) return download(request, env, ctx, url);

  // The same release without an account. Only the two that make a link are limited, by network address.
  if (is("GET", "/v1/public/releases/latest")) return publicLatest(request, env);
  const publicDl = /^\/v1\/public\/download\/([^/]+)$/.exec(pathname);
  if (publicDl && (method === "GET" || method === "HEAD")) return publicDownload(request, env, publicDl[1]);
  const publicFeedAt = /^\/v1\/public\/releases\/([^/]+)\/feed\/([^/]+)$/.exec(pathname);
  if (publicFeedAt && method === "GET") return publicFeed(request, env, publicFeedAt[1], publicFeedAt[2]);

  // The owner's stats (#203): a signed-in caller whose address is in ADMIN_EMAILS and whose account is approved.
  if (is("GET", "/v1/admin/stats")) return adminStats(request, env);
  if (is("GET", "/v1/admin/activity")) return adminActivity(request, env, url);
  // The accounts list and its buttons (#208). Any id and any word get in here: which ones are valid is said
  // to an admin only, after the 403 everyone else gets.
  if (is("GET", "/v1/admin/accounts")) return adminAccounts(request, env);
  const change = /^\/v1\/admin\/accounts\/([^/]*)\/([^/]*)$/.exec(pathname);
  if (change && method === "POST") return adminChange(request, env, ctx, url, change[1], change[2]);
  throw new ApiError("bad_request");
}

/** The common headers on every answer, and CORS only for the site's own origins. */
function finish(response, origin) {
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries(COMMON_HEADERS)) out.headers.set(k, v);
  out.headers.append("Vary", "Origin");
  if (origin !== null && ALLOWED_ORIGINS.includes(origin)) {
    out.headers.set("Access-Control-Allow-Origin", origin);
    out.headers.set("Access-Control-Expose-Headers", EXPOSE_HEADERS);
  }
  return out;
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("origin");
    let response;
    try {
      // Any Origin but the site's is refused, "null" included: that is what a sandboxed shared page
      // sends, and it must not reach the API. The app's requests carry no Origin at all.
      if (origin !== null && !ALLOWED_ORIGINS.includes(origin)) throw new ApiError("forbidden");
      if (request.method === "OPTIONS") {
        response = new Response(null, { status: 204 });
        if (origin !== null) {
          response.headers.set("Access-Control-Allow-Methods", ALLOW_METHODS);
          response.headers.set("Access-Control-Allow-Headers", ALLOW_HEADERS);
          response.headers.set("Access-Control-Max-Age", "600");
        }
      } else {
        response = await route(request, env, ctx, new URL(request.url), origin);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        response = errorResponse(err.code, { message: err.publicMessage, retryAfter: err.retryAfter });
      } else {
        logError("fetch", err);
        response = errorResponse("server_error");
      }
    }
    return finish(response, origin);
  },

  async scheduled(controller, env, ctx) {
    // Caught here so a failed sweep is logged by our own line: an uncaught one would be logged by the
    // platform with the error's message. The next hour's run picks up what this one left.
    ctx.waitUntil(sweep(env).catch((err) => logError("sweep", err)));
    // The 12 months of the sign-in and download rows (#203), as work of its own: a throw from R2 or D1
    // in the shares' sweep must not leave old rows kept, and these rows must not hold up the shares.
    // Started in a then, so a throw before its first await is caught here like any other.
    ctx.waitUntil(Promise.resolve().then(() => sweepStats(env.DB, nowSeconds())).catch((err) => logError("sweep.stats", err)));
  },
};
