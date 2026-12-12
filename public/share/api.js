// api.js: the one place the site names the sharing and sign-in service (the contract on #190, section 6), and
// what the site says for each of its errors (section 7). The base URL is a constant on purpose: nothing in a
// page's address, storage or markup can point these pages at another host. Tests answer for the host in the
// browser, or pass `fetchImpl` to `call` in Node; no page passes it.

export const API_BASE = "https://api.manualyst.com/v1";

/** What the site says per error code. `bad_request` shows the service's own sentence, as the contract has it. */
export const MESSAGES = {
  throwaway_email: "Use an address you keep.",
  captcha_failed: "The check did not pass. Try again.",
  code_invalid: "That code is wrong or has expired.",
  unauthorized: "Sign in again.",
  pending_approval: "Your account is waiting for approval.",
  suspended: "Sharing is paused for this account.",
  banned: "This account can no longer share.",
  keep_not_allowed: "Links from this account expire.",
  forbidden: "Not allowed.",
  gone: "This link has expired or was removed.",
  too_large: "The page is too large to share.",
  rate_limited: "Too many tries. Try again later.",
  quota_exceeded: "This account's sharing limit is reached.",
  upstream_error: "Sign-in is unavailable. Try again later.",
  server_error: "Something went wrong.",
  not_implemented: "Not available yet.",
};

/**
 * The codes only the owner's page gets (app issue #208): no other route answers them, so the contract's table
 * above does not have them, and admin-accounts.js has its own words for them.
 */
export const OWNER_CODES = Object.freeze(["code_too_old", "protected_account", "mail_not_set"]);
const named = (code) => code === "bad_request" || Object.hasOwn(MESSAGES, code) || OWNER_CODES.includes(code);

/** The service could not be reached at all: no code of the contract covers it. */
export const UNREACHABLE = "The service could not be reached. Check your connection and try again.";

/** An answer that was an error, or no answer (code "unreachable"). */
export class ApiError extends Error {
  constructor(code, { status = 0, message = "", retryAfter = null } = {}) {
    super(message || code);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.serverMessage = message;
    this.retryAfter = retryAfter;
  }
}

/** The one plain sentence to show for an error. Always text for `textContent`, never markup. */
export function errorText(err) {
  if (!(err instanceof ApiError)) return MESSAGES.server_error;
  if (err.code === "unreachable") return UNREACHABLE;
  if (err.code === "bad_request") return err.serverMessage || "That request is not valid.";
  if (err.code === "rate_limited" && Number.isFinite(err.retryAfter) && err.retryAfter > 0) {
    const minutes = Math.max(1, Math.ceil(err.retryAfter / 60));
    return `Too many tries. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
  }
  return MESSAGES[err.code] ?? MESSAGES.server_error;
}

/** An error answer as an ApiError: the body's code when it is one this file names, else by status. */
export async function errorFrom(res) {
  let body = null;
  try {
    body = await res.json();
  } catch {}
  const code = typeof body?.error === "string" && named(body.error) ? body.error : res.status === 404 ? "gone" : "server_error";
  const header = Number(res.headers.get("retry-after"));
  const retryAfter = Number.isFinite(body?.retryAfter) ? body.retryAfter : Number.isFinite(header) && header > 0 ? header : null;
  return new ApiError(code, { status: res.status, message: typeof body?.message === "string" ? body.message : "", retryAfter });
}

/**
 * One JSON call to the service. Returns the parsed body (null for 204); throws ApiError otherwise.
 * No cookies and no referrer ever go with it.
 * `confirm` is the word the service wants repeated before it destroys something (`X-Confirm: delete`).
 * @param {{ body?: object, token?: string, confirm?: string, fetchImpl?: typeof fetch }} [opts]
 */
export async function call(method, path, { body, token, confirm, fetchImpl = fetch } = {}) {
  const headers = {};
  if (confirm) headers["x-confirm"] = confirm;
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetchImpl(API_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    throw new ApiError("unreachable");
  }
  if (!res.ok) throw await errorFrom(res);
  if (res.status === 204) return null;
  try {
    return await res.json();
  } catch {
    throw new ApiError("server_error", { status: res.status });
  }
}
