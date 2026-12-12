// admin-accounts.js: the accounts list on the owner's page (app issue #208): who waits for approval, who shares,
// who is paused, and the one button each account has (Approve, Pause or Resume). admin.js mounts it once the
// stats are there. The service has the rules: it names the one change an account can have, refuses any other,
// and makes none without a code from the owner's mailbox at most ten minutes old. When it says the code is too
// old, this asks for a new one here and then shows the change again. A change is asked once more in the page
// before it is made, with the address in the question. Addresses are set with `textContent` and go nowhere
// else: no attribute, no address bar, no storage; a request names an account by its id.
import { ApiError, call, errorText } from "./api.js";
import { CHECK_MISSING, CHECK_WAIT, mountTurnstile } from "./turnstile.js";

export const ACCOUNTS_PATH = "/admin/accounts";
export const changePath = (id, change) => `/admin/accounts/${id}/${change}`;

export const STATUS_TEXT = { pending: "waiting for approval", approved: "approved", suspended: "paused", banned: "banned" };
/** "2026-12-10 12:00 UTC" from the service's "2026-12-10T12:00:00Z". */
export const minute = (iso) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

/** Each change in the page's words: its button, the question, and the button that answers it. */
export const CHANGES = {
  approve: { button: "Approve", ask: (who) => `Approve ${who}? The account can then make private links. The person gets an email that says so.`, yes: "Yes, approve", verb: "approve" },
  suspend: { button: "Pause", ask: (who) => `Pause ${who}? The account can make no new links until you resume it; the links it made keep working. The person gets an email that says so.`, yes: "Yes, pause", verb: "pause" },
  unsuspend: { button: "Resume", ask: (who) => `Resume ${who}? The account can make private links again. The person gets an email that says so.`, yes: "Yes, resume", verb: "resume" },
};

export const LIST_TEXT = {
  reading: "Reading the accounts.",
  working: "Working on it.",
  none: "No account yet.",
  gone: "That account no longer exists. Nothing was changed.",
  noKey: "Nothing was changed: the service has no key for sending email, so the person could not be told. Set RESEND_API_KEY for the service, or use the admin script.",
  owner: "Nothing was changed: the owner's account cannot be paused here.",
  // The list shows a change that was made, never that its email did not go: so that is said here.
  unsure: "The service did not say whether this was done. Read the list again to see. If it was done, the email may not have been sent: the admin script's notice command can send it.",
  accepted: "The new code was accepted. The change is not made yet: confirm it.",
};
export const CODE_TEXT = {
  why: (change, who) => `To ${CHANGES[change].verb} ${who}, enter a new code. The last one is more than ten minutes old.`,
  sending: "Sending the code.",
  sent: (to) => `We sent a 6-digit code to ${to}.`,
  digits: "Enter the 6 digits of the code.",
  checking: "Checking the code.",
};

const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const time = (x) => typeof x === "string" && TIME_RE.test(x);
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const isAccount = (a) =>
  Boolean(a) && typeof a.id === "string" && ID_RE.test(a.id) && typeof a.email === "string" && Object.hasOwn(STATUS_TEXT, a.status) && time(a.createdAt) &&
  (a.lastSignin === null || time(a.lastSignin)) && count(a.downloads) && count(a.liveLinks) && (a.change === null || (typeof a.change === "string" && Object.hasOwn(CHANGES, a.change)));

/** The list's answer when it has the service's shape, else null: nothing half-read is ever drawn. */
export const checkedAccounts = (r) => (r && Array.isArray(r.accounts) && typeof r.more === "boolean" && r.accounts.every(isAccount) ? r : null);
/** A change's answer when it has the service's shape and is about the account that was asked for, else null. */
export const checkedChange = (r, id) => (r && typeof r.changed === "boolean" && ["sent", "failed", "unknown", "none"].includes(r.notice) && isAccount(r.account) && r.account.id === id ? r : null);

export const detailLine = (a) =>
  `${STATUS_TEXT[a.status][0].toUpperCase()}${STATUS_TEXT[a.status].slice(1)}. Signed up ${a.createdAt.slice(0, 10)}. ${a.lastSignin ? `Last sign-in ${minute(a.lastSignin)}` : "No sign-in on record"}. ${plural(a.downloads, "download")}, ${plural(a.liveLinks, "live link")}.`;

/** What was done, in one or two sentences, from a change's answer. */
export function resultText({ changed, notice, account }) {
  const is = `${account.email} is ${STATUS_TEXT[account.status]}`;
  if (!changed) return `Nothing was changed: ${is} now.`;
  if (notice === "sent") return `${is} now. The email was sent.`;
  if (notice === "unknown") return `${is} now. The mail service did not answer in time, so the email may not have arrived. If it did not, the admin script's notice command can send it.`;
  return `${is} now, but the email was not sent. The admin script's notice command can send it.`;
}

/** What to say when a change was refused or got no answer. `sent` is whether the request itself had gone out. */
export function changeFailure(err, sent) {
  const code = err instanceof ApiError ? err.code : "server_error";
  if (code === "gone") return LIST_TEXT.gone;
  if (code === "mail_not_set") return LIST_TEXT.noKey;
  if (code === "protected_account") return LIST_TEXT.owner;
  // No answer, or one that cannot be read, is not a no: the service may have done it.
  if (sent && (code === "unreachable" || code === "server_error")) return LIST_TEXT.unsure;
  return `Nothing was changed. ${errorText(err)}`;
}

/**
 * Wires the list ([data-admin-list] and the parts around it) inside `root`.
 * @param {HTMLElement} root
 * @param {{ win: Window, store: object, request: (method: string, path: string, opts?: object) => Promise<object>,
 *   turn: () => number, owner: () => { email: string } | null, over: () => void, refused: (err: unknown) => boolean,
 *   onStatus: (from: string, to: string) => void }} page `request` is admin.js's adminCall; `turn` changes when
 *   the account does, and an answer from an earlier turn is dropped; `refused` takes the page away and answers
 *   true when the error is the service's 403 to anyone who is not the owner.
 * @returns {{ load: () => Promise<void>, clear: () => void }}
 */
export function mountAccounts(root, { win, store, request, turn, owner, over, refused, onStatus }) {
  const doc = win.document;
  const q = (sel) => root.querySelector(sel);
  const list = q("[data-admin-list]");
  const listStatus = q("[data-admin-list-status]");
  const again = q("[data-admin-list-again]");
  const panel = q("[data-admin-code]");
  const codeStatus = q("[data-admin-code-status]");
  const codeInput = q("[data-admin-code-input]");
  const codeEntry = q("[data-admin-code-entry]");
  const send = q("[data-admin-code-send]");

  // A row is { account, li, body, said, act }: what the service last said of it, and its parts in the page.
  /** The row whose question is open, and the change that waits for a new code: one of each at most. */
  let asking = null;
  let waiting = null;
  let check = null;
  let reads = 0;

  const add = (parent, tag, text) => {
    const el = doc.createElement(tag);
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  };
  const button = (parent, kind, text) => {
    const b = add(parent, "button", text);
    b.type = "button";
    b.className = kind;
    return b;
  };
  const busy = (on) => {
    for (const b of [again, ...list.querySelectorAll("button")]) b.disabled = on;
  };

  const closeCode = () => {
    waiting = null;
    panel.hidden = true;
    codeEntry.hidden = true;
    codeInput.value = "";
    codeStatus.textContent = "";
    q("[data-admin-code-why]").textContent = "";
  };

  /** Draws a row's address, its line and its button; `said`, below them, stays. */
  const draw = (row) => {
    const { account, body } = row;
    body.textContent = "";
    add(body, "p", account.email).dataset.adminWho = "";
    add(body, "p", detailLine(account)).className = "small";
    row.act = null;
    if (!account.change) return;
    const change = CHANGES[account.change];
    row.act = button(body, account.change === "approve" ? "go" : "plain", change.button);
    // The button says whose it is to a screen reader; on the screen the address is right above it.
    add(row.act, "span", ` ${account.email}`).className = "visually-hidden";
    row.act.addEventListener("click", () => ask(row));
  };
  const closeAsk = () => {
    if (!asking) return;
    const row = asking;
    asking = null;
    draw(row);
  };
  /** Focus goes to the row's button, or to the row itself when it has none left. */
  const focusRow = (row) => (row.act ?? row.li).focus();

  /** The question in the row, in place of its button. Focus goes to the answer that changes nothing. */
  function ask(row, said = "") {
    closeAsk();
    closeCode();
    const change = row.account.change;
    if (!change) return;
    asking = row;
    row.said.textContent = said;
    row.act.remove();
    const box = add(row.body, "div");
    box.className = "danger";
    box.dataset.adminAsk = "";
    box.setAttribute("role", "group");
    const question = add(box, "p", CHANGES[change].ask(row.account.email));
    question.id = "admin-ask";
    box.setAttribute("aria-labelledby", question.id);
    const buttons = add(box, "div");
    buttons.className = "row";
    button(buttons, "go", CHANGES[change].yes).addEventListener("click", () => make(row, change));
    const no = button(buttons, "plain", "Cancel");
    no.addEventListener("click", () => {
      closeAsk();
      row.said.textContent = "";
      focusRow(row);
    });
    no.focus();
  }

  async function make(row, change) {
    const mine = turn();
    const { id, status } = row.account;
    row.said.textContent = LIST_TEXT.working;
    busy(true);
    const sent = { out: false };
    try {
      const r = await request("POST", changePath(id, change), { sent });
      // Signed out, or the list taken away (the owner lost the place), while the service was working.
      if (mine !== turn() || asking !== row) return;
      if (r.signedOut) return over();
      const done = checkedChange(r.value, id);
      if (!done) throw new ApiError("server_error");
      row.account = done.account;
      if (done.account.status !== status) onStatus(status, done.account.status);
      asking = null;
      draw(row);
      row.said.textContent = resultText(done);
      busy(false);
      focusRow(row);
    } catch (err) {
      if (mine !== turn() || asking !== row || refused(err)) return;
      busy(false);
      if (err instanceof ApiError && err.code === "code_too_old") return needCode(row, change);
      if (err instanceof ApiError && err.code === "gone") row.account = { ...row.account, change: null };
      asking = null;
      draw(row);
      row.said.textContent = changeFailure(err, sent.out);
      focusRow(row);
    }
  }

  // A new code, without signing out: the address is the signed-in owner's, and what the code buys is a new
  // session for the same account, which takes the place of the old one in this tab.
  function needCode(row, change) {
    closeAsk();
    row.said.textContent = "";
    waiting = { row, change };
    q("[data-admin-code-why]").textContent = CODE_TEXT.why(change, row.account.email);
    codeStatus.textContent = "";
    codeEntry.hidden = true;
    panel.hidden = false;
    // Mounted the first time it is needed, and once: the widget has to be on the screen to be drawn.
    check ??= mountTurnstile(q("[data-admin-code-check]"), { action: "signin", win });
    send.focus();
  }
  const panelBusy = (on) => {
    for (const b of panel.querySelectorAll("button")) b.disabled = on;
  };

  send.addEventListener("click", async () => {
    const mine = turn();
    const change = waiting;
    const to = owner()?.email;
    if (!change || !to) return;
    panelBusy(true);
    try {
      const turnstile = await check;
      if (mine !== turn() || change !== waiting) return;
      if (!turnstile.ok) return void (codeStatus.textContent = CHECK_MISSING);
      if (!turnstile.token()) return void (codeStatus.textContent = CHECK_WAIT);
      codeStatus.textContent = CODE_TEXT.sending;
      try {
        await call("POST", "/auth/code", { body: { email: to, captchaToken: turnstile.token() } });
      } finally {
        turnstile.reset();
      }
      if (mine !== turn() || change !== waiting) return;
      codeStatus.textContent = CODE_TEXT.sent(to);
      codeEntry.hidden = false;
      codeInput.focus();
    } catch (err) {
      if (mine === turn() && change === waiting) codeStatus.textContent = errorText(err);
    } finally {
      panelBusy(false);
    }
  });

  panel.addEventListener("submit", async (e) => {
    e.preventDefault();
    const mine = turn();
    const change = waiting;
    const email = owner()?.email;
    const code = codeInput.value.replace(/\s+/g, "");
    if (!change || !email || codeEntry.hidden) return;
    if (!/^\d{6}$/.test(code)) return void (codeStatus.textContent = CODE_TEXT.digits);
    panelBusy(true);
    codeStatus.textContent = CODE_TEXT.checking;
    /** Ends a session this tab does not keep: best effort, only that one, and nothing waits for it. */
    const end = (token) => token && call("POST", "/auth/logout", { token }).catch(() => {});
    try {
      const { session } = await call("POST", "/auth/verify", { body: { email, code } });
      // Signed out meanwhile: the tab must stay signed out.
      if (mine !== turn()) return void end(session?.accessToken);
      const old = store.load()?.accessToken;
      store.save(session);
      end(old);
      if (change !== waiting) return;
      // Nothing is made by the code alone: the change is shown again, and the owner says yes to it.
      ask(change.row, LIST_TEXT.accepted);
    } catch (err) {
      if (mine === turn() && change === waiting) codeStatus.textContent = errorText(err);
    } finally {
      panelBusy(false);
    }
  });

  q("[data-admin-code-cancel]").addEventListener("click", () => {
    const row = waiting?.row;
    closeCode();
    if (row) focusRow(row);
  });

  const clear = () => {
    reads++;
    asking = null;
    closeCode();
    list.textContent = "";
    listStatus.textContent = "";
    q("[data-admin-list-more]").hidden = true;
    again.disabled = false;
  };

  const load = async () => {
    clear();
    const mine = reads;
    listStatus.textContent = LIST_TEXT.reading;
    try {
      const r = await request("GET", ACCOUNTS_PATH);
      if (mine !== reads) return;
      if (r.signedOut) return over();
      const read = checkedAccounts(r.value);
      if (!read) throw new ApiError("server_error");
      for (const account of read.accounts) {
        const li = add(list, "li");
        // Focus can be put here when a row has no button left; the Tab key passes it by.
        li.tabIndex = -1;
        const row = { account, li, body: add(li, "div"), said: null, act: null };
        row.said = add(li, "p");
        row.said.className = "notice";
        row.said.setAttribute("role", "status");
        draw(row);
      }
      listStatus.textContent = read.accounts.length ? "" : LIST_TEXT.none;
      q("[data-admin-list-more]").hidden = !read.more;
    } catch (err) {
      if (mine !== reads || refused(err)) return;
      listStatus.textContent = errorText(err);
    }
  };
  again.addEventListener("click", load);

  return { load, clear };
}
