// errors.mjs: the one table of error codes the API answers with (the contract's section 7; the shared
// fixture's "errors" list pins it in a test), the few codes of the owner's own routes beside it, and the
// error type handlers throw to answer with one.

/** code -> [HTTP status, the default one-sentence message]. */
export const ERRORS = Object.freeze({
  bad_request: [400, "That request is not valid."],
  throwaway_email: [400, "Use an address you keep."],
  captcha_failed: [403, "The check did not pass. Try again."],
  code_invalid: [400, "That code is wrong or has expired."],
  unauthorized: [401, "Sign in again."],
  pending_approval: [403, "Your account is waiting for approval."],
  suspended: [403, "Sharing is paused for this account."],
  banned: [403, "This account can no longer share."],
  keep_not_allowed: [403, "Links from this account expire."],
  forbidden: [403, "Not allowed."],
  gone: [404, "This link has expired or was removed."],
  too_large: [413, "The page is too large to share."],
  rate_limited: [429, "Too many tries. Try again later."],
  quota_exceeded: [429, "This account's sharing limit is reached."],
  upstream_error: [502, "Sign-in is unavailable. Try again later."],
  server_error: [500, "Something went wrong."],
  // Kept because the share fixture's table lists it; nothing answers it since the #192 routes were built.
  not_implemented: [501, "Not available yet."],
});

/**
 * The codes only the owner's own routes answer (#208, admin-accounts.mjs), and only to an admin. Apart from
 * the table above because that one is the contract the app and the site's public pages are built on, pinned
 * to the shared fixture.
 */
export const ADMIN_ERRORS = Object.freeze({
  code_too_old: [403, "Enter a new code to change an account."],
  protected_account: [403, "The owner's account cannot be paused here."],
  mail_not_set: [503, "Nothing was changed: the service has no mail key, so the person could not be told."],
});

const known = (code) => Object.hasOwn(ERRORS, code) || Object.hasOwn(ADMIN_ERRORS, code);

/** Thrown anywhere in a handler; the outermost wrapper turns it into the JSON answer. */
export class ApiError extends Error {
  constructor(code, { message, retryAfter } = {}) {
    super(code);
    this.code = known(code) ? code : "server_error";
    this.publicMessage = message;
    this.retryAfter = Number.isFinite(retryAfter) ? Math.max(1, Math.ceil(retryAfter)) : undefined;
  }
}

/** The JSON answer for a code: {error, message}, plus retryAfter and its header when given. */
export function errorResponse(code, { message, retryAfter } = {}) {
  const error = known(code) ? code : "server_error";
  const [status, fallback] = ERRORS[error] || ADMIN_ERRORS[error];
  const body = { error, message: message || fallback };
  const headers = { "content-type": "application/json; charset=utf-8" };
  if (retryAfter !== undefined) {
    body.retryAfter = retryAfter;
    headers["retry-after"] = String(retryAfter);
  }
  return new Response(JSON.stringify(body), { status, headers });
}
