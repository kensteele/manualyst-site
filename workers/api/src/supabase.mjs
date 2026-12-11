// supabase.mjs: the Worker's calls to Supabase Auth's REST endpoints, with fetch. Clients never talk to
// Supabase: the publishable key is a var, the secret key a Worker secret. Nothing Supabase answers is
// passed on or logged: a failure becomes one of the contract's codes.
import { ApiError } from "./errors.mjs";

async function call(env, path, { method = "POST", key, bearer, body } = {}) {
  const headers = { apikey: key, authorization: `Bearer ${bearer || key}` };
  if (body !== undefined) headers["content-type"] = "application/json";
  let r;
  try {
    r = await fetch(`${env.SUPABASE_URL}/auth/v1${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiError("upstream_error");
  }
  if (r.status >= 500) {
    await r.body?.cancel();
    throw new ApiError("upstream_error");
  }
  if (r.status === 429) {
    const after = Number(r.headers.get("retry-after"));
    await r.body?.cancel();
    throw new ApiError("rate_limited", { retryAfter: Number.isFinite(after) && after > 0 ? after : 60 });
  }
  let data = null;
  try {
    data = await r.json();
  } catch {
    // No JSON body (a 204, or an error page): the status decides.
  }
  return { status: r.status, ok: r.ok, data };
}

function session(data) {
  if (!data || typeof data.access_token !== "string" || typeof data.refresh_token !== "string") throw new ApiError("upstream_error");
  const expiresAt = Number.isFinite(data.expires_at) ? data.expires_at : Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600);
  return { accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt };
}

/**
 * Asks Supabase to email a 6-digit code. The secret key is what exempts this call from Supabase's own
 * CAPTCHA check (the Worker has done its own); a direct call without it fails there.
 */
export async function requestCode(env, email) {
  const r = await call(env, "/otp", { key: env.SUPABASE_SECRET_KEY, body: { email, create_user: true } });
  if (!r.ok) throw new ApiError(r.status === 422 || r.status === 400 ? "bad_request" : "upstream_error");
}

export async function verifyCode(env, email, code) {
  const r = await call(env, "/verify", { key: env.SUPABASE_PUBLISHABLE_KEY, body: { type: "email", email, token: code } });
  if (!r.ok) throw new ApiError("code_invalid");
  return session(r.data);
}

export async function refreshSession(env, refreshToken) {
  const r = await call(env, "/token?grant_type=refresh_token", { key: env.SUPABASE_PUBLISHABLE_KEY, body: { refresh_token: refreshToken } });
  if (!r.ok) throw new ApiError("unauthorized");
  return session(r.data);
}

/** Revokes this session's refresh token only (scope=local): signing out of the app leaves the site signed in. */
export async function logout(env, accessToken) {
  await call(env, "/logout?scope=local", { key: env.SUPABASE_PUBLISHABLE_KEY, bearer: accessToken });
}

/** Deletes the Supabase user. Already gone counts as done. */
export async function deleteUser(env, sub) {
  const r = await call(env, `/admin/users/${encodeURIComponent(sub)}`, { method: "DELETE", key: env.SUPABASE_SECRET_KEY });
  if (!r.ok && r.status !== 404) throw new ApiError("upstream_error");
}
