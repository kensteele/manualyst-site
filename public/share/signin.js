// signin.js: the sign-in parts (src/components/SignIn.astro is their markup): the email, then the 6-digit code
// the service mails, then the account's state, with sign-out and Delete my account. /signin mounts them; the
// download page of #192 (download.js) mounts the same parts and passes `onAccount` to go on from there. The service is the
// contract on #190: /v1/auth/code (with a Turnstile token), /v1/auth/verify, /v1/account (GET, and DELETE
// with X-Confirm), /v1/auth/logout. Everything shown is set with `textContent`.
import { call, errorText } from "./api.js";
import { currentAccount, deleteAccount, sessionStore, signOut } from "./session.js";
import { CHECK_MISSING, CHECK_PENDING, CHECK_WAIT, mountTurnstile } from "./turnstile.js";

export const SIGNED_OUT = "You are signed out.";
export const DELETED = "Your account, the pages it shared and its sign-in are deleted.";
// Said when the service no longer takes the session. That is also what a delete looks like when it went
// through but its answer was lost and the retry found no account: so the words claim neither.
export const SESSION_OVER = "You are signed out. If the account still exists, sign in again to delete it.";
// The Worker revokes every share before it deletes the sign-in, so a delete that fails after that leaves the
// account in place with its pages already gone.
export const NOT_DELETED = "The account was not deleted, but its shared pages may already be gone. Try again.";

/** What the page says about an account: { line, detail }. */
export function accountText(account) {
  const line = `Signed in as ${account.email}.`;
  if (account.status === "banned") return { line, detail: "This account can no longer share." };
  if (account.status === "suspended") return { line, detail: "Sharing is paused for this account." };
  if (account.canShare) return { line, detail: "This account can share pages from the Manualyst app." };
  return { line, detail: "Your account is waiting for approval." };
}

/** A plain shape check before asking for a code; the service decides the rest. */
export const looksLikeEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;

/**
 * Wires one [data-signin] block. Returns once the first state is shown.
 * @param {HTMLElement} root
 * `detail` lets a page say its own line under "Signed in as" (the download page speaks of downloading, not
 * of sharing). The returned `signedOut(text)` is for a page that learns by itself that the session is over.
 * @param {{ onAccount?: (account: object | null) => void, detail?: (account: object) => string }} [opts]
 * @returns {Promise<{ signedOut: (text: string) => void }>}
 */
export async function mountSignIn(root, { onAccount = () => {}, detail = (account) => accountText(account).detail } = {}) {
  const q = (sel) => root.querySelector(sel);
  const steps = { email: q('[data-step="email"]'), code: q('[data-step="code"]'), account: q('[data-step="account"]') };
  const status = q("[data-signin-status]");
  const confirmBox = q("[data-delete-confirm]");
  const store = sessionStore();
  let email = "";

  const say = (text) => (status.textContent = text);
  const show = (name) => {
    for (const [k, el] of Object.entries(steps)) el.hidden = k !== name;
    confirmBox.hidden = true;
    q("[data-delete]").hidden = false;
    root.dataset.state = name;
  };
  const busy = (el, on) => {
    for (const b of el.querySelectorAll("button")) b.disabled = on;
  };
  const showAccount = (account) => {
    const t = accountText(account);
    q("[data-account-line]").textContent = t.line;
    q("[data-account-detail]").textContent = detail(account);
    root.dataset.account = account.status;
    say("");
    show("account");
    onAccount(account);
  };
  const showSignedOut = (text) => {
    delete root.dataset.account;
    say(text);
    show("email");
    onAccount(null);
  };

  // Not awaited before the page shows its state: a blocked script takes seconds to give up. While the widget
  // has no token yet the email step says it is waiting, and stops saying so when the token arrives.
  const mounting = mountTurnstile(q("[data-turnstile]"), {
    action: "signin",
    onChange: (token) => token && status.textContent === CHECK_PENDING && say(""),
  });
  if (!store.load()) {
    show("email");
    say(CHECK_PENDING);
  }

  steps.email.addEventListener("submit", async (e) => {
    e.preventDefault();
    const value = q("[data-email-input]").value.trim();
    if (!looksLikeEmail(value)) return say("Enter your email address.");
    const check = await mounting;
    if (!check.ok) return say(CHECK_MISSING);
    if (!check.token()) return say(CHECK_WAIT);
    busy(steps.email, true);
    say("Sending the code...");
    try {
      await call("POST", "/auth/code", { body: { email: value, captchaToken: check.token() } });
      email = value;
      q("[data-email-shown]").textContent = email;
      say("");
      show("code");
      q("[data-code-input]").focus();
    } catch (err) {
      say(errorText(err));
    } finally {
      check.reset();
      busy(steps.email, false);
    }
  });

  steps.code.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = q("[data-code-input]").value.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(code)) return say("Enter the 6 digits of the code.");
    busy(steps.code, true);
    say("Checking the code...");
    try {
      const r = await call("POST", "/auth/verify", { body: { email, code } });
      store.save(r.session);
      q("[data-code-input]").value = "";
      showAccount(r.account);
    } catch (err) {
      say(errorText(err));
    } finally {
      busy(steps.code, false);
    }
  });

  q("[data-back]").addEventListener("click", () => {
    q("[data-code-input]").value = "";
    say("");
    show("email");
  });

  q("[data-signout]").addEventListener("click", async () => {
    busy(steps.account, true);
    await signOut({ store });
    busy(steps.account, false);
    showSignedOut(SIGNED_OUT);
  });

  // Delete my account: asked twice, because it takes every shared page with it and cannot be undone.
  q("[data-delete]").addEventListener("click", () => {
    say("");
    q("[data-delete]").hidden = true;
    confirmBox.hidden = false;
    q("[data-delete-no]").focus();
  });
  q("[data-delete-no]").addEventListener("click", () => {
    say("");
    confirmBox.hidden = true;
    q("[data-delete]").hidden = false;
  });
  q("[data-delete-yes]").addEventListener("click", async () => {
    busy(steps.account, true);
    say("Deleting the account...");
    try {
      showSignedOut((await deleteAccount({ store })) ? DELETED : SESSION_OVER);
    } catch (err) {
      // The account and the session are still there and the person can try again; the shares may not be
      // (NOT_DELETED). The service's own sentence follows, for what it says about when to try.
      say(`${NOT_DELETED} ${errorText(err)}`);
    } finally {
      busy(steps.account, false);
    }
  });

  try {
    const account = await currentAccount({ store });
    if (account) showAccount(account);
    else if (root.dataset.state !== "email") showSignedOut("");
  } catch (err) {
    // The session may still be good (the service is down, a limit): say so and leave the sign-in step open.
    say(errorText(err));
    show("email");
  }
  mounting.then((c) => !c.ok && root.dataset.state === "email" && say(CHECK_MISSING));
  return { signedOut: showSignedOut };
}

if (typeof document !== "undefined") for (const root of document.querySelectorAll("[data-signin][data-auto]")) mountSignIn(root);
