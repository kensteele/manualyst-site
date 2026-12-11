// throwaway.mjs: refuses known disposable email domains, from the pinned public-domain list. Asked when
// a code is requested and again when an account row is first made (a sign-up made straight at Supabase
// never passed the first check).
import { DOMAINS } from "./throwaway-domains.mjs";

let set = null; // built on first use, so a request that never asks pays nothing

/** True when the address's domain, or a parent of it, is on the list. */
export function isThrowaway(email) {
  if (!set) set = new Set(DOMAINS.split("\n"));
  const labels = String(email).toLowerCase().split("@").pop().split(".");
  // Stops before the last label: a bare top-level domain is never on the list.
  for (let i = 0; i < labels.length - 1; i++) {
    if (set.has(labels.slice(i).join("."))) return true;
  }
  return false;
}
