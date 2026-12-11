// analytics.js: counts page visits with Cloudflare Web Analytics (app issue #203), which sets no cookie and
// keeps nothing in the browser. The site's layout (src/layouts/Base.astro) loads this file on its pages, and
// this file adds Cloudflare's beacon script, as the tag its documentation gives for a site that is not
// behind Cloudflare (a deferred script with the token in data-cf-beacon). Three things are decided here
// and nowhere else:
//
// - The token of the site in Cloudflare is ANALYTICS_TOKEN, the one place it is written. It is public by
//   design (every visitor's browser gets it). scripts/check-content.mjs fails a production build on Vercel
//   while it is still the placeholder.
// - Only the live site is counted: on any other host (a preview, a developer's machine, the tests) nothing
//   is loaded and nothing is sent, so no test and no preview ever reaches Cloudflare.
// - A shared page is never counted. The viewer (/s/<id>) and the pages of the sharing service use another
//   layout and never load this file; should it ever run there, or on an address that holds a link's key, it
//   still loads nothing. The beacon reports the address it runs on, and a shared page's address and key must
//   never reach an analytics service.

/** The site's token in Cloudflare Web Analytics. A placeholder until the coordinator has made the site there. */
export const ANALYTICS_TOKEN = "00000000000000000000000000000000";
export const TOKEN_RE = /^[0-9a-f]{32}$/;
/** What the placeholder looks like: one character, 32 times. The build's guard refuses it in production, and so does `counted`. */
export const PLACEHOLDER_RE = /^(.)\1{31}$/;
export const BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";
/** Where the beacon sends what it counted (the page's policy on /download/mac allows exactly this origin). */
export const BEACON_ENDPOINT = "https://cloudflareinsights.com";
export const COUNTED_HOSTS = Object.freeze(["manualyst.com", "www.manualyst.com"]);
/** Never counted, wherever this file is loaded: the viewer, Report (its address holds a link's id), sign-in and the owner's page. */
export const NEVER_COUNTED = /^\/(?:s|report|signin|admin)(?:\/|$)/i;
const HOLDS_KEY = /(?:^|[#?&])k=/;

/**
 * Whether a visit to this address is counted: the live site over https, not one of the pages that are
 * never counted, and no link key anywhere in the address.
 * @param {{ protocol: string, hostname: string, pathname: string, search?: string, hash?: string }} location
 */
export function counted(location, token = ANALYTICS_TOKEN) {
  // The placeholder too: should a build ever get past the guard with it, the live site loads nothing
  // rather than a beacon that counts nothing.
  if (!TOKEN_RE.test(token) || PLACEHOLDER_RE.test(token)) return false;
  if (location.protocol !== "https:" || !COUNTED_HOSTS.includes(location.hostname)) return false;
  if (NEVER_COUNTED.test(location.pathname)) return false;
  return !HOLDS_KEY.test(location.hash ?? "") && !HOLDS_KEY.test(location.search ?? "");
}

/**
 * What the beacon reads from its own tag (`data-cf-beacon`). `spa: false`: every page of the site is a full
 * page load, so the beacon reads the address once and never watches the History API or later changes of
 * the address.
 */
export const beaconConfig = (token = ANALYTICS_TOKEN) => JSON.stringify({ token, spa: false });

/**
 * Adds the beacon to the page when this visit is counted. Returns whether it did. The tag is Cloudflare's
 * manual one, `<script defer src=".../beacon.min.js" data-cf-beacon='{"token": ...}'>`: a classic script,
 * not a module, because the beacon finds its settings through document.currentScript, which a module does
 * not have, and a module would also need Cloudflare's host to allow the fetch across origins.
 */
export function mountAnalytics(doc = document, location = doc.location, token = ANALYTICS_TOKEN) {
  if (!counted(location, token) || doc.querySelector("script[data-cf-beacon]")) return false;
  const script = doc.createElement("script");
  script.defer = true;
  script.src = BEACON_SRC;
  script.setAttribute("data-cf-beacon", beaconConfig(token));
  doc.head.append(script);
  return true;
}

if (typeof document !== "undefined") mountAnalytics();
