// turnstile.mjs: the server side of the site's Turnstile check (sign-in codes asked from the site, and
// reports). A token is redeemed once at siteverify; anything but a clear pass fails closed with
// captcha_failed, including siteverify being unreachable.
import { ApiError } from "./errors.mjs";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The site's host names a token may come from: the TURNSTILE_HOSTNAMES var, comma separated. */
function hostnames(env) {
  return new Set(String(env.TURNSTILE_HOSTNAMES || "").split(",").map((h) => h.trim()).filter(Boolean));
}

/**
 * Passes only when siteverify says success for one of the site's host names. `action` is the surface
 * the token was made for ("signin", "report"): a token whose widget named another action is refused,
 * so a token from one form cannot be spent on the other. A widget that names no action passes.
 */
export async function checkCaptcha(env, token, { action, ip } = {}) {
  const allowed = hostnames(env);
  if (typeof token !== "string" || token.length === 0 || token.length > 2048 || allowed.size === 0) throw new ApiError("captcha_failed");
  let result;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
    if (ip) body.set("remoteip", ip);
    const r = await fetch(SITEVERIFY, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });
    if (!r.ok) throw new Error("siteverify");
    result = await r.json();
  } catch {
    throw new ApiError("captcha_failed");
  }
  if (!result || result.success !== true) throw new ApiError("captcha_failed");
  if (!allowed.has(result.hostname)) throw new ApiError("captcha_failed");
  if (result.action && action && result.action !== action) throw new ApiError("captcha_failed");
}
