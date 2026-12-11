// report.js: the Report form at /report#<id> (src/pages/report.astro), reached from a shared page's banner.
// The id stays in the fragment, so it is in no request for the page itself; it goes only in the report's body,
// with a reason, optional details and a Turnstile token, to /v1/reports (the contract on #190, section 6).
import { call, errorText } from "./api.js";
import { ID_RE } from "./envelope.js";
import { CHECK_MISSING, CHECK_PENDING, CHECK_WAIT, mountTurnstile } from "./turnstile.js";

export const REASONS = ["illegal", "abuse", "malware", "personal", "other"];
export const MAX_DETAILS = 500;

/** The share id in a /report address's fragment, or null. */
export function reportId(hash) {
  const id = (hash ?? "").replace(/^#/, "");
  return ID_RE.test(id) ? id : null;
}

export async function mountReport(root, { hash = location.hash } = {}) {
  const q = (sel) => root.querySelector(sel);
  const form = q("[data-report-form]");
  const status = q("[data-report-status]");
  const say = (text) => (status.textContent = text);
  const show = (state) => {
    root.dataset.state = state;
    form.hidden = state !== "form";
    q("[data-report-bad]").hidden = state !== "bad";
    q("[data-report-sent]").hidden = state !== "sent";
  };
  const id = reportId(hash);
  if (!id) return show("bad");
  show("form");
  // Not awaited before the form works: a blocked script takes seconds to give up, and the form says so then.
  // Until the widget has a token the form says it is waiting, and stops saying so when the token arrives.
  say(CHECK_PENDING);
  const mounting = mountTurnstile(q("[data-turnstile]"), { action: "report", onChange: (token) => token && status.textContent === CHECK_PENDING && say("") });
  mounting.then((c) => !c.ok && say(CHECK_MISSING));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const reason = form.querySelector('input[name="reason"]:checked')?.value;
    if (!REASONS.includes(reason)) return say("Choose a reason.");
    const details = q("[data-details]").value.trim().slice(0, MAX_DETAILS);
    const check = await mounting;
    if (!check.ok) return say(CHECK_MISSING);
    if (!check.token()) return say(CHECK_WAIT);
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    say("Sending the report...");
    try {
      await call("POST", "/reports", { body: { id, reason, details, captchaToken: check.token() } });
      say("");
      show("sent");
    } catch (err) {
      say(errorText(err));
    } finally {
      check.reset();
      button.disabled = false;
    }
  });
}

if (typeof document !== "undefined") for (const root of document.querySelectorAll("[data-report]")) mountReport(root);
