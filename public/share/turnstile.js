// turnstile.js: the Cloudflare Turnstile check on /signin and /report, rendered explicitly so each form keeps
// its own widget and can reset it. A token is good for one request: the service redeems it once, so the form
// resets the widget after every request it makes, passed or failed. The page itself loads Turnstile's script
// (TURNSTILE_SRC, a tag in its head); this only renders into a container. The viewer at /s never loads either.

// The site key of the live widget for manualyst.com and www.manualyst.com. It is public by design (every
// visitor's browser gets it); the secret that checks its tokens is the Worker's. scripts/check-content.mjs
// fails a production build on Vercel that carries one of Cloudflare's test keys here instead.
export const TURNSTILE_SITEKEY = "0x4AAAAAAGqTl2Ku0HISsiyA";
export const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const CHECK_MISSING = "The check that you are a person could not load. Turn off content blocking for this page and reload it.";
export const CHECK_PENDING = "Waiting for the check that you are a person...";
export const CHECK_WAIT = "Wait for the check to finish, then try again.";

/** Waits for Turnstile's script (a deferred tag may run after this module); null when it never arrives. */
export async function whenTurnstile({ win = window, tries = 100, wait = 100 } = {}) {
  for (let i = 0; i < tries; i++) {
    if (win.turnstile?.render) return win.turnstile;
    await new Promise((r) => setTimeout(r, wait));
  }
  return null;
}

/**
 * Renders the check into `el`. Returns { ok, token(), reset() }; `ok` is false when Turnstile's script did
 * not load (a content blocker, no network), and then token() is always "".
 * @param {{ action: string, onChange?: (token: string) => void, win?: Window, tries?: number }} opts
 */
export async function mountTurnstile(el, { action, onChange = () => {}, win = window, tries } = {}) {
  const api = await whenTurnstile({ win, tries });
  if (!api) return { ok: false, token: () => "", reset() {} };
  let token = "";
  const set = (t) => {
    token = t;
    onChange(t);
  };
  const id = api.render(el, {
    sitekey: TURNSTILE_SITEKEY,
    action,
    callback: (t) => set(typeof t === "string" ? t : ""),
    "expired-callback": () => set(""),
    "error-callback": () => set(""),
  });
  return {
    ok: true,
    token: () => token,
    reset() {
      set("");
      api.reset(id);
    },
  };
}
