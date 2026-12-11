// view.js: what the viewer at /s/<id> decides, without a DOM: which id and key a link carries, one read of the
// share from the service, and the state to show (the contract on #190, section 8). viewer.js draws the result.
// The share is asked for once and never again: a second request would spend a one-view share, so a link that
// cannot open (no id, no key) is settled before anything is fetched.
import { API_BASE, ApiError, errorFrom, errorText } from "./api.js";
import { EnvelopeError, ID_RE, KEY_RE, openEnvelope } from "./envelope.js";

/** What each state says. Text for `textContent`. */
export const STATES = {
  loading: { title: "Opening the shared page...", text: "" },
  gone: { title: "This link has expired or was removed.", text: "" },
  incomplete: { title: "This link is incomplete.", text: "Ask for the whole link." },
  newer: { title: "This link was made by a newer Manualyst.", text: "" },
  broken: { title: "This link allowed one view, and that view did not finish.", text: "The page is gone. Ask for a new link." },
  error: { title: "The page could not be opened.", text: "" },
};

export const BANNER = "Shared from Manualyst. Made by AI from the owner's documents; check the cited pages.";
export const ONCE_NOTE = "This link allowed one view. The page is gone once this tab closes.";

/** The id and key of a viewer address: /s/<id>#k=<key>. Either is null when missing or not of its shape. */
export function linkParts({ pathname, hash }) {
  const m = /^\/s\/([^/]+)\/?$/.exec(pathname ?? "");
  const id = m && ID_RE.test(m[1]) ? m[1] : null;
  // URLSearchParams, as the contract says, so the fragment can carry more parameters later.
  const k = new URLSearchParams((hash ?? "").replace(/^#/, "")).get("k");
  return { id, key: k && KEY_RE.test(k) ? k : null };
}

/** The banner's line about the expiry, from the `x-share-expires-at` header ("never" or an ISO time). */
export function expiryText(value, locale) {
  if (value === "never") return "This link does not expire.";
  const t = Date.parse(value ?? "");
  if (Number.isNaN(t)) return "";
  return `This link expires on ${new Date(t).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" })}.`;
}

/**
 * Reads and opens one share. Never throws: returns { state: "ok", html, expires, once } or { state, detail }
 * with one of STATES' other names.
 * @param {{ id: string | null, key: string | null, fetchImpl?: typeof fetch }} link
 */
export async function loadShare({ id, key, fetchImpl = fetch }) {
  if (!id) return { state: "gone" };
  if (!key) return { state: "incomplete" };
  let res;
  try {
    res = await fetchImpl(`${API_BASE}/shares/${id}`, { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
  } catch {
    return { state: "error", detail: errorText(new ApiError("unreachable")) };
  }
  if (res.status === 404) return { state: "gone" };
  if (!res.ok) return { state: "error", detail: errorText(await errorFrom(res)) };
  const once = res.headers.get("x-share-once") === "1";
  const expires = res.headers.get("x-share-expires-at");
  let bytes;
  try {
    bytes = new Uint8Array(await res.arrayBuffer());
  } catch {
    // The service counted the view when it answered, whether or not the bytes arrived.
    return once ? { state: "broken" } : { state: "error", detail: errorText(new ApiError("unreachable")) };
  }
  try {
    const page = await openEnvelope(bytes, key);
    return { state: "ok", html: page.html, expires, once };
  } catch (e) {
    return { state: e instanceof EnvelopeError ? e.state : "incomplete", once };
  }
}
