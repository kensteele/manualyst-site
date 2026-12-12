// notice-mail.mjs: the one request that sends an account notice (#201) through Resend's HTTP API, the same
// whether the admin script makes it or the Worker does for the owner's page (#208): the address, the sender,
// the Reply-To, the User-Agent and the 30-second limit are here once, and so is what counts as sent.
// Nothing of the mail service's answer but its HTTP status is ever read.
import { FROM } from "../emails/notices.mjs";

/** Where an account notice is sent. A constant: no flag, variable or request moves it. */
export const RESEND_EMAILS = "https://api.resend.com/emails";
/** Where a reply to a notice goes: the support mailbox, read by a person. (The script's NOTICE_REPLY_TO can say otherwise.) */
export const DEFAULT_REPLY_TO = "support@manualyst.com";
const NOTICE_TIMEOUT_MS = 30_000;

/** The POST's headers, body and limit for `notice` ({subject, html, text}) to the address `to`. */
export function noticeRequest({ key, to, notice, replyTo }) {
  const { subject, html, text } = notice;
  return {
    // The service refuses a request with no User-Agent (its 403, code 1010).
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "user-agent": "manualyst-admin" },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
    // A send that hangs must not hold the caller after the change is made.
    signal: AbortSignal.timeout(NOTICE_TIMEOUT_MS),
  };
}

/**
 * Runs `send` (the fetch) and answers { outcome } of "sent"; "refused", with the HTTP `status`;
 * "unreachable"; or "timeout": cut off while waiting for the answer, so the request may have been taken and
 * "not sent" would be a guess. Never throws: by now the account is changed, and the caller has to say so.
 */
export async function outcomeOf(send) {
  let r;
  try {
    r = await send();
  } catch (err) {
    return { outcome: err && (err.name === "TimeoutError" || err.name === "AbortError") ? "timeout" : "unreachable" };
  }
  // Unread and let go: a body left open holds one of the Worker's connections.
  await r.body?.cancel().catch(() => {});
  return r.ok ? { outcome: "sent" } : { outcome: "refused", status: r.status };
}
