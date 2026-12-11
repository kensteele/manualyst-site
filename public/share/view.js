// view.js: what the viewer at /s/<id> decides, without a DOM: which id and key a link carries, one read of the
// share from the service, and the state to show (the contract on #190, section 8). viewer.js draws the result.
// The share is asked for once and never again: a second request would spend a one-view share, so a link that
// cannot open (no id, no key) is settled before anything is fetched.
import { API_BASE, ApiError, errorFrom, errorText } from "./api.js";
import { canOpen, EnvelopeError, ID_RE, KEY_RE, openEnvelope } from "./envelope.js";

/** What each state says. Text for `textContent`. */
export const STATES = {
  loading: { title: "Opening the shared page...", text: "" },
  gone: { title: "This link has expired or was removed.", text: "" },
  incomplete: { title: "This link is incomplete.", text: "Ask for the whole link." },
  newer: { title: "This link was made by a newer Manualyst.", text: "" },
  broken: { title: "This link allowed one view, and that view did not finish.", text: "The page is gone. Ask for a new link." },
  error: { title: "The page could not be opened.", text: "" },
  old: { title: "This browser is too old to open the page.", text: "Update it, or open the link in another browser. The link has not been used." },
};

export const BANNER = "Shared from Manualyst. Made by AI from the owner's documents; check the cited pages.";
export const ONCE_NOTE = "This link allowed one view. The page is gone once this tab closes.";

/**
 * The id and key of a viewer address: /s/<id>#k=<key>. Either is null when missing or not of its shape.
 * `state` is the tab's history entry (`history.state`): the viewer moves the key there and out of the address
 * (below), so after a reload the key is found in the entry. `fromAddress` says the fragment still holds it.
 */
export function linkParts({ pathname, hash }, state = null) {
  const m = /^\/s\/([^/]+)\/?$/.exec(pathname ?? "");
  const id = m && ID_RE.test(m[1]) ? m[1] : null;
  // URLSearchParams, as the contract says, so the fragment can carry more parameters later.
  const k = new URLSearchParams((hash ?? "").replace(/^#/, "")).get("k");
  if (k && KEY_RE.test(k)) return { id, key: k, fromAddress: true };
  const kept = state && typeof state === "object" ? state.k : null;
  return { id, key: typeof kept === "string" && KEY_RE.test(kept) ? kept : null, fromAddress: false };
}

/**
 * Takes the key out of the address before the shared page exists, and keeps it in the tab's history entry.
 * A srcdoc frame's base URL is its parent's address (Firefox reads it live, so putting the fragment back later
 * would hand it over), and a shared page may open popups: with the key in the address, a page's script could
 * read `document.baseURI` and send the key away. The history entry is the viewer's alone (the frame has
 * another origin and cannot reach `parent.history`), lasts as long as the address did, and makes a reload
 * work. The address bar then shows the link without its key: copy the link from where it was sent.
 */
export function hideKey(key, { location, history }) {
  // Only `k` goes: the contract lets the fragment carry other parameters later, and they stay.
  const { rest } = fragmentKey(location.hash);
  history.replaceState(key ? { k: key } : history.state, "", location.pathname + location.search + (rest ? `#${rest}` : ""));
}

/**
 * What a fragment says about a key: whether it has a `k` at all, the key when it has a key's shape, and the
 * fragment's other parameters. The viewer asks this again on every hashchange: pasting the whole link into a
 * tab that already shows the page changes only the fragment, so the key would be back in the address, and in
 * the frame's base URL, without a new page load.
 */
export function fragmentKey(hash) {
  const p = new URLSearchParams((hash ?? "").replace(/^#/, ""));
  const has = p.has("k");
  const k = p.get("k");
  p.delete("k");
  return { has, key: k && KEY_RE.test(k) ? k : null, rest: p.toString() };
}

export const PASS_ON = "To pass this page on, send the original link: this tab's address no longer holds the key.";

/**
 * What the viewer adds in front of a shared page, and why the page cannot go in quite as written. The frame's
 * base URL is the viewer's address and the policy lets the frame navigate nowhere, so without help a plain
 * link blanks the page in Chrome and does nothing elsewhere, and an in-page link ("#notes") is taken
 * for a link to the viewer. The base makes links and forms open a new tab (it has no
 * href, which `base-uri 'none'` would refuse). The script handles the two kinds of link a new tab is wrong
 * for. An in-page link sets `location.hash`, which stays inside the frame (about:srcdoc#notes), scrolls,
 * fires hashchange and matches :target, as in a tab of its own; a second click on the same link scrolls
 * again by hand, since the hash does not change. A `javascript:` link gets target _self, so it does what it
 * did without the base (Chrome would otherwise open an empty tab on every click).
 */
export const PRELUDE =
  '<base target="_blank"><script>document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href],area[href]");if(!a||e.defaultPrevented)return;var h=a.getAttribute("href");if(/^\\s*javascript:/i.test(h)){a.setAttribute("target","_self");return}if(h.charAt(0)!=="#")return;e.preventDefault();if(h==="#"){scrollTo(0,0);return}if(location.hash!==h){location.hash=h;return}var id=h.slice(1);try{id=decodeURIComponent(id)}catch(x){}var t=document.getElementById(id)||document.getElementsByName(id)[0];if(t)t.scrollIntoView()});document.currentScript.remove()</script>';

/** The page with the prelude: after its doctype when it starts with one (before it would mean quirks mode). */
export function withPrelude(html) {
  const m = /^﻿?\s*(?:<!--[\s\S]*?-->\s*)*<!doctype[^>]*>/i.exec(html);
  return m ? html.slice(0, m[0].length) + PRELUDE + html.slice(m[0].length) : PRELUDE + html;
}

/**
 * Resolves once the page is really being looked at: not prerendered (a browser may load a link ahead of a
 * click) and visible (a tab opened in the background, a restored session). Until then the share is not read,
 * so none of those spends a one-view link that nobody saw.
 */
export function whenShown(doc) {
  const shown = () => !doc.prerendering && doc.visibilityState === "visible";
  if (shown()) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (!shown()) return;
      doc.removeEventListener("visibilitychange", check);
      doc.removeEventListener("prerenderingchange", check);
      resolve();
    };
    doc.addEventListener("visibilitychange", check);
    doc.addEventListener("prerenderingchange", check);
  });
}

/** The banner's line about the expiry, from the `x-share-expires-at` header ("never" or an ISO time). */
export function expiryText(value, locale, timeZone) {
  if (value === "never") return "This link does not expire.";
  const t = Date.parse(value ?? "");
  if (Number.isNaN(t)) return "";
  // The reader's own zone unless one is named (the tests name one, so their date does not depend on the machine).
  return `This link expires on ${new Date(t).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric", ...(timeZone ? { timeZone } : {}) })}.`;
}

/**
 * Reads and opens one share. Never throws: returns { state: "ok", html, expires, once } or { state, detail }
 * with one of STATES' other names.
 * @param {{ id: string | null, key: string | null, fetchImpl?: typeof fetch, env?: object }} link
 */
export async function loadShare({ id, key, fetchImpl = fetch, env = globalThis }) {
  if (!id) return { state: "gone" };
  if (!key) return { state: "incomplete" };
  if (!canOpen(env)) return { state: "old" };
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
    return { state: "ok", html: withPrelude(page.html), expires, once };
  } catch (e) {
    return { state: e instanceof EnvelopeError ? e.state : "incomplete", once };
  }
}
