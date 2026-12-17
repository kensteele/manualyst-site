// admin.js: the owner's page at /admin (src/pages/admin.astro; app issue #203). It mounts the sign-in parts
// (signin.js), then asks the service for the stats (GET /v1/admin/stats) and, on request, for one address's
// sign-ins and downloads (GET /v1/admin/activity). The accounts list with its buttons (#208) is
// admin-accounts.js, mounted here: the one part of this page that changes anything. The service decides who
// the owner is: anyone else gets its 403 and this page then shows one sentence and no data. Nothing here
// knows the owner's address. Everything shown is set with `textContent`; the address looked up goes to the
// service in the request and is never put in this page's own address or in storage. This page loads no
// analytics, and no script but the site's own and Turnstile's.
import { STATUS_TEXT, minute, mountAccounts } from "./admin-accounts.js";
import { ApiError, call, errorText } from "./api.js";
import { currentAccount, sessionStore } from "./session.js";
import { looksLikeEmail, mountSignIn } from "./signin.js";

export { STATUS_TEXT, minute };

export const TEXT = {
  checking: "Checking your sign-in.",
  signIn: "Sign in with the owner's account to see this page.",
  notOwner: "This page is for the site's owner.",
  reading: "Reading the stats.",
  again: "Sign in again.",
  enter: "Enter an email address.",
  looking: "Looking up that address.",
  none: "No account holds that address. One appears once that person has signed in.",
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const byClient = (c) => c && count(c.total) && count(c.site) && count(c.app) && count(c.other);
// The downloads without an account are beside the accounts' own (`downloads`). A service from before them does not
// name them: that is none, and not an answer of another shape.
const NO_CLIENTS = Object.freeze({ total: 0, site: 0, app: 0, other: 0 });
const countOrNone = (n) => n === undefined || count(n);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * One request for the signed-in account: { value } or { signedOut: true }. The account is read first (session.js
 * renews a token that is nearly over, and once more after a 401); a 401 on the request itself ends the session
 * here. Throws ApiError otherwise: `forbidden` is the answer to anyone who is not the owner. `sent.out` becomes
 * true once the request itself goes out: an error after that may hide a change that was made, one before it cannot.
 */
export async function adminCall(method, path, { store = sessionStore(), fetchImpl, now, sent = {} } = {}) {
  if (!(await currentAccount({ store, fetchImpl, now }))) return { signedOut: true };
  try {
    sent.out = true;
    return { value: await call(method, path, { token: store.load()?.accessToken, fetchImpl }) };
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "unauthorized") throw e;
    store.clear();
    return { signedOut: true };
  }
}

export const adminRead = (path, opts) => adminCall("GET", path, opts);

export const STATS_PATH = "/admin/stats";
export const activityPath = (email) => `/admin/activity?email=${encodeURIComponent(email)}`;

/** The stats answer when it has the service's shape, else null: nothing half-read is ever drawn. */
export function checkedStats(s) {
  const a = s?.accounts;
  if (!a || ![a.total, a.pending, a.approved, a.suspended, a.banned].every(count)) return null;
  const t = s.totals;
  if (!t || !count(t.signups) || !byClient(t.signins) || !byClient(t.downloads) || !count(s.days)) return null;
  if (t.publicDownloads !== undefined && !byClient(t.publicDownloads)) return null;
  if (!Array.isArray(s.daily) || !s.daily.every((d) => d && typeof d.day === "string" && DAY_RE.test(d.day) && count(d.signups) && count(d.signins) && count(d.downloads) && countOrNone(d.publicDownloads))) return null;
  if (!Array.isArray(s.versions) || !s.versions.every((v) => v && typeof v.version === "string" && count(v.downloads) && count(v.accounts) && countOrNone(v.publicDownloads))) return null;
  return s;
}

/** The activity answer when it has the service's shape, else null. */
export function checkedActivity(r) {
  if (!r || typeof r.email !== "string" || !Array.isArray(r.accounts)) return null;
  const time = (x) => typeof x === "string" && TIME_RE.test(x);
  const ok = r.accounts.every(
    (a) =>
      a && typeof a.status === "string" && time(a.createdAt) && Array.isArray(a.signins) && Array.isArray(a.downloads) &&
      a.signins.every((s) => s && time(s.at) && typeof s.client === "string") &&
      a.downloads.every((d) => d && time(d.at) && typeof d.client === "string" && typeof d.version === "string" && typeof d.file === "string"),
  );
  return ok ? r : null;
}

export const accountsLine = (a) => `${plural(a.total, "account")}: ${a.pending} waiting for approval, ${a.approved} approved, ${a.suspended} paused, ${a.banned} banned.`;
const clientsText = (c) => `${c.total} (${c.site} from the site, ${c.app} from the app, ${c.other} other)`;
export const totalsLine = (s) => `In the last ${s.days} days: ${plural(s.totals.signups, "sign-up")}, sign-ins ${clientsText(s.totals.signins)}, downloads without an account ${clientsText(s.totals.publicDownloads ?? NO_CLIENTS)}, with one ${clientsText(s.totals.downloads)}.`;

/** What the page says when a read is refused or fails: { state, text }. */
export function failure(err) {
  if (err instanceof ApiError && err.code === "forbidden") return { state: "refused", text: TEXT.notOwner };
  return { state: "error", text: errorText(err) };
}

/**
 * A browser may keep this page as it was left and show it again on Back, with every address in it, after a
 * sign-out on another page. A page that comes back so is emptied at once (`hide`) and starts over, as a new
 * visit does, whoever is signed in by then. `persisted` is false on an ordinary load, which needs neither.
 */
export function startOverWhenRestored(win, hide) {
  win.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    hide();
    win.location.reload();
  });
}

/**
 * Wires the page's [data-admin] section and the sign-in parts beside it.
 * @param {HTMLElement} root
 * @param {HTMLElement} signinRoot
 */
export async function mountAdmin(root, signinRoot, { win = window } = {}) {
  const doc = win.document;
  const q = (sel) => root.querySelector(sel);
  const status = q("[data-admin-status]");
  const panel = q("[data-admin-stats]");
  const retry = q("[data-admin-retry]");
  const lookup = q("[data-admin-lookup]");
  const lookupStatus = q("[data-admin-lookup-status]");
  const activity = q("[data-admin-activity]");
  const store = sessionStore();
  let signin = null;
  let account = null;
  let accounts = null;
  /** The numbers behind the line above the accounts list: a change made there moves one account between them. */
  let counts = null;

  const add =(parent, tag, text) => {
    const el = doc.createElement(tag);
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  };
  /** Everything read from the service leaves the page: a signed-out tab shows none of it. */
  const clear = () => {
    for (const sel of ["[data-admin-accounts]", "[data-admin-totals]", "[data-admin-daily] tbody", "[data-admin-versions] tbody"]) q(sel).textContent = "";
    activity.textContent = "";
    lookupStatus.textContent = "";
    q("[data-admin-email]").value = "";
    counts = null;
    accounts?.clear();
  };
  const show = (state, text) => {
    root.dataset.adminState = state;
    status.textContent = text;
    panel.hidden = state !== "ready";
    retry.hidden = state !== "error";
    if (state !== "ready") clear();
  };

  const render = (s) => {
    counts = { ...s.accounts };
    q("[data-admin-accounts]").textContent = accountsLine(counts);
    q("[data-admin-totals]").textContent = totalsLine(s);
    const daily = q("[data-admin-daily] tbody");
    daily.textContent = "";
    for (const d of s.daily) {
      const row = add(daily, "tr");
      add(row, "th", d.day).scope = "row";
      for (const n of [d.signups, d.signins, d.publicDownloads ?? 0, d.downloads]) add(row, "td", String(n));
    }
    const versions = q("[data-admin-versions] tbody");
    versions.textContent = "";
    for (const v of s.versions) {
      const row = add(versions, "tr");
      add(row, "th", v.version).scope = "row";
      for (const n of [v.publicDownloads ?? 0, v.downloads, v.accounts]) add(row, "td", String(n));
    }
    q("[data-admin-versions-none]").hidden = s.versions.length > 0;
    show("ready", "");
  };

  const renderActivity = (r) => {
    activity.textContent = "";
    for (const a of r.accounts) {
      const box = add(activity, "section");
      box.dataset.adminAccount = "";
      add(box, "h3", `${r.email}: ${STATUS_TEXT[a.status] ?? a.status}, signed up ${a.createdAt.slice(0, 10)}`);
      add(box, "p", plural(a.signins.length, "sign-in"));
      const signins = add(box, "ul");
      for (const s of a.signins) add(signins, "li", `${minute(s.at)}, ${s.client}`);
      add(box, "p", plural(a.downloads.length, "download"));
      const downloads = add(box, "ul");
      for (const d of a.downloads) add(downloads, "li", `${minute(d.at)}, ${d.client}, ${d.file}`);
    }
  };

  // Every change of the account starts a new turn, and an answer asked for in an earlier turn is dropped: the
  // owner's numbers must never be drawn in a tab that has since signed out or signed in as someone else.
  let turn = 0;
  const over = () => (signin ? signin.signedOut(TEXT.again) : onAccount(null));

  const load = async () => {
    const mine = turn;
    show("loading", TEXT.reading);
    try {
      const r = await adminRead(STATS_PATH, { store });
      if (mine !== turn) return;
      if (r.signedOut) return over();
      const stats = checkedStats(r.value);
      if (!stats) throw new ApiError("server_error");
      render(stats);
      accounts.load();
    } catch (err) {
      if (mine !== turn) return;
      const f = failure(err);
      show(f.state, f.text);
    }
  };

  function onAccount(next) {
    turn++;
    account = next;
    if (!account) return show("signedout", TEXT.signIn);
    load();
  }

  accounts = mountAccounts(root, {
    win,
    store,
    request: (method, path, opts) => adminCall(method, path, { ...opts, store }),
    turn: () => turn,
    owner: () => account,
    over,
    // The owner's account lost its place meanwhile: no data stays, the list included.
    refused: (err) => {
      const f = failure(err);
      if (f.state !== "refused") return false;
      show(f.state, f.text);
      return true;
    },
    onStatus: (from, to) => {
      if (!counts) return;
      counts[from] = Math.max(0, counts[from] - 1);
      counts[to] += 1;
      q("[data-admin-accounts]").textContent = accountsLine(counts);
    },
  });

  // A new turn too, so an answer that was on its way when the page was left draws nothing.
  startOverWhenRestored(win, () => {
    turn++;
    show("checking", TEXT.checking);
  });

  // Try again: the stats once more; when even the account could not be read, the page from its start.
  retry.addEventListener("click", () => (account ? load() : win.location.reload()));

  lookup.addEventListener("submit", async (e) => {
    e.preventDefault();
    const mine = turn;
    const email = q("[data-admin-email]").value.trim();
    activity.textContent = "";
    if (!looksLikeEmail(email)) return void (lookupStatus.textContent = TEXT.enter);
    lookupStatus.textContent = TEXT.looking;
    for (const b of lookup.querySelectorAll("button")) b.disabled = true;
    try {
      const r = await adminRead(activityPath(email), { store });
      if (mine !== turn) return;
      if (r.signedOut) return over();
      const found = checkedActivity(r.value);
      if (!found) throw new ApiError("server_error");
      lookupStatus.textContent = found.accounts.length ? "" : TEXT.none;
      renderActivity(found);
    } catch (err) {
      if (mine !== turn) return;
      const f = failure(err);
      // The owner's account lost its place meanwhile (the list changed, the account was paused): no data stays.
      if (f.state === "refused") show(f.state, f.text);
      else lookupStatus.textContent = f.text;
    } finally {
      for (const b of lookup.querySelectorAll("button")) b.disabled = false;
    }
  });

  show("checking", TEXT.checking);
  // The line under "Signed in as" is the page's own: signin.js's default speaks of sharing.
  signin = await mountSignIn(signinRoot, { onAccount, detail: () => "" });
  // The sign-in parts call onAccount only when the account changes. Still checking here means they never did:
  // nobody is signed in (no session in this tab), or there is a session and the account could not be read
  // (the service is down, a limit), which they said themselves.
  if (root.dataset.adminState === "checking") store.load() ? show("error", "") : show("signedout", TEXT.signIn);
}

if (typeof document !== "undefined") {
  const root = document.querySelector("[data-admin]");
  const signinRoot = document.querySelector("[data-signin]");
  if (root && signinRoot) mountAdmin(root, signinRoot);
}
