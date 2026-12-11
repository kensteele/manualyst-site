// turnstile.js: the Cloudflare Turnstile check on /signin and /report, rendered explicitly so each form keeps
// its own widget and can reset it. A token is good for one request: the service redeems it once, so the form
// resets the widget after every request it makes, passed or failed. The page itself loads Turnstile's script
// (TURNSTILE_SRC, a tag in its head); this only renders into a container. The viewer at /s never loads either.

// A placeholder until the owner creates the site's widget: Cloudflare's documented test key, which always
// passes in the browser and whose dummy token a real secret refuses, so a build that ships it fails closed.
export const TURNSTILE_SITEKEY = "1x00000000000000000000AA";
export const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const CHECK_MISSING = "The check that you are a person could not load. Turn off content blocking for this page and reload it.";
export const CHECK_PENDING = "Waiting for the check that you are a person...";
export const CHECK_WAIT ="Wait for the check to finish, then try again.";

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
