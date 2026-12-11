// signin.js: the sign-in parts (src/components/SignIn.astro is their markup): the email, then the 6-digit code
// the service mails, then the account's state, with sign-out. /signin mounts them; the download page of #192
// will mount the same parts and pass `onAccount` to go on from there. The service is the contract on #190:
// /v1/auth/code (with a Turnstile token), /v1/auth/verify, /v1/account, /v1/auth/logout. Everything shown is
// set with `textContent`.
import { call, errorText } from "./api.js";
import { currentAccount, sessionStore, signOut } from "./session.js";
import { CHECK_MISSING, CHECK_WAIT, mountTurnstile } from "./turnstile.js";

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
 * @param {{ onAccount?: (account: object | null) => void, action?: string }} [opts]
 */
export async function mountSignIn(root, { onAccount = () => {}, action = "signin" } = {}) {
  const q = (sel) => root.querySelector(sel);
  const steps = { email: q('[data-step="email"]'), code: q('[data-step="code"]'), account: q('[data-step="account"]') };
  const status = q("[data-signin-status]");
  const store = sessionStore();
  let email = "";

  const say = (text) => (status.textContent = text);
  const show = (name) => {
    for (const [k, el] of Object.entries(steps)) el.hidden = k !== name;
    root.dataset.state = name;
  };
  const busy = (form, on) => {
    for (const b of form.querySelectorAll("button")) b.disabled = on;
  };
  const showAccount = (account) => {
    const t = accountText(account);
    q("[data-account-line]").textContent = t.line;
    q("[data-account-detail]").textContent = t.detail;
    root.dataset.account = account.status;
    say("");
    show("account");
    onAccount(account);
  };

  // Not awaited before the page shows its state: a blocked script takes seconds to give up.
  const mounting = mountTurnstile(q("[data-turnstile]"), { action });
  if (!store.load()) show("email");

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
    await signOut({ store });
    delete root.dataset.account;
    say("You are signed out.");
    show("email");
    onAccount(null);
  });

  try {
    const account = await currentAccount({ store });
    if (account) showAccount(account);
    else show("email");
  } catch (err) {
    // The session may still be good (the service is down, a limit): say so and leave the sign-in step open.
    say(errorText(err));
    show("email");
  }
  mounting.then((c) => !c.ok && root.dataset.state === "email" && say(CHECK_MISSING));
}

if (typeof document !== "undefined") for (const root of document.querySelectorAll("[data-signin][data-auto]")) mountSignIn(root);
