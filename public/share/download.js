// download.js: the download page once downloads need an account (#192; src/pages/download/mac.astro built with
// PUBLIC_DOWNLOADS=signin). It mounts the sign-in parts (signin.js) and, for a signed-in account that may
// download, asks the service for the newest release (GET /v1/releases/latest) and offers the .dmg for this
// Mac's chip and the other one, with each file's sha256. The buttons are buttons, not links: a click asks for
// the release again and goes to the link of that answer, which is good for ten minutes, so a page left open
// never offers an expired one. The page puts no link and no token in its markup, in its own address or in
// storage of its own; everything shown is set with `textContent`. One limit: the download is the tab going to
// the link. A file answer leaves the page in place, but should the service answer that link with an error (it
// expired on the way, the account was banned), the tab shows that answer under the link's address, and the
// link is then in the tab's history until it expires ten minutes after it was made.
import { ApiError, call, errorText } from "./api.js";
import { currentAccount, sessionStore } from "./session.js";
import { mountSignIn } from "./signin.js";

// The contract's patterns (test/fixtures/download-contract-v1.json, `patterns.file` and `patterns.signedUrl`;
// test/static/release.test.mjs holds them to it). The page goes only to an address of exactly this shape,
// whatever the answer holds: the service's own host, a release file, and the three signature parts in order.
export const FILE_RE = /^Manualyst-(\d{1,6}\.\d{1,6}\.\d{1,6})-(arm64|x64)\.(dmg|zip)$/;
export const SIGNED_URL_RE = /^https:\/\/api\.manualyst\.com\/v1\/dl\/(\d{1,6}\.\d{1,6}\.\d{1,6})\/Manualyst-\1-(arm64|x64)\.(dmg|zip)\?e=[0-9]{1,12}&a=[A-Za-z0-9_-]{22}&s=[A-Za-z0-9_-]{43}$/;
const VERSION_RE = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;

export const TEXT = {
  checking: "Checking your sign-in.",
  need: "Downloading Manualyst needs a free account with a confirmed email address. Sign in below.",
  finding: "Finding the newest version.",
  // The contract's sentence for a banned account (`messages.banned`); api.js's own is about sharing.
  banned: "This account cannot download Manualyst.",
  none: "No release yet.",
  choose: "Choose your build.",
  notMac: "Manualyst is a Mac app. Open this page on your Mac, or download it here to copy it over.",
  fresh: "Getting a fresh link.",
  again: "Sign in again.",
  canDownload: "This account can download Manualyst.",
};
export const LABEL = { arm64: "Apple silicon", x64: "Intel" };
// The two words of the header's account link (src/layouts/Base.astro writes the same two).
export const LINK_TEXT = { signIn: "Sign in", account: "Account" };

/** The detail line under "Signed in as": about downloading, where signin.js's own speaks of sharing. */
export const downloadDetail = (account) => (mayDownload(account) ? TEXT.canDownload : TEXT.banned);

/** A confirmed email is enough: pending, approved and paused accounts download; only a banned one does not. */
export const mayDownload = (account) => Boolean(account) && account.status !== "banned" && account.canDownload !== false;

export const mb = (n) => `${Math.round(n / 1048576)} MB`;

/** The answer of /releases/latest when it has the contract's shape, else null. */
export function checkedRelease(r) {
  if (!r || typeof r.version !== "string" || !VERSION_RE.test(r.version) || !Array.isArray(r.files)) return null;
  const files = r.files.filter((f) => f && typeof f.name === "string" && FILE_RE.exec(f.name)?.[1] === r.version && Number.isSafeInteger(f.size) && f.size > 0 && typeof f.sha256 === "string" && SHA256_RE.test(f.sha256));
  return { version: r.version, date: typeof r.date === "string" ? r.date : "", files };
}

/**
 * The disk image of a release for one chip: the file named exactly Manualyst-<version>-<arch>.dmg. The
 * service's names are fixed by the contract, so this needs none of src/lib/pick-dmg.js's guesses (and a file
 * under public/ cannot import it); test/static/release.test.mjs holds the two to the same pick.
 * @param {{ version: string, files: { name: string }[] }} release
 * @param {"arm64" | "x64"} arch
 */
export const dmgFor = (release, arch) => release.files.find((f) => f.name === `Manualyst-${release.version}-${arch}.dmg`);

/** The address to go to for a file of the answer: its `url` when it is a signed link for that very file, else null. */
export function linkFor(release, file) {
  if (!file || typeof file.url !== "string" || !SIGNED_URL_RE.test(file.url)) return null;
  return file.url.startsWith(`https://api.manualyst.com/v1/dl/${release.version}/${file.name}?`) ? file.url : null;
}

/** "Version 0.1.12, released December 20, 2026." (the date in the visitor's own format). */
export function releaseLine(release, locale) {
  const d = new Date(release.date);
  if (Number.isNaN(d.getTime())) return `Version ${release.version}.`;
  return `Version ${release.version}, released ${d.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}.`;
}

/** What the page says when the service refuses or fails: { state, text }. */
export function failure(err) {
  if (err instanceof ApiError && err.code === "banned") return { state: "banned", text: TEXT.banned };
  if (err instanceof ApiError && err.code === "gone") return { state: "none", text: TEXT.none };
  return { state: "error", text: errorText(err) };
}

/**
 * The newest release for the signed-in account: { release } or { signedOut: true }. The account is read first
 * (session.js refreshes a token that is nearly over, and once more after a 401), so a page left open past the
 * token's life still gets its link; a 401 on the release itself ends the session here. Throws ApiError otherwise.
 */
export async function latestRelease({ store = sessionStore(), fetchImpl, now } = {}) {
  if (!(await currentAccount({ store, fetchImpl, now }))) return { signedOut: true };
  let answer;
  try {
    answer = await call("GET", "/releases/latest", { token: store.load()?.accessToken, fetchImpl });
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "unauthorized") throw e;
    store.clear();
    return { signedOut: true };
  }
  const release = checkedRelease(answer);
  if (!release) throw new ApiError("server_error");
  return { release };
}

/** Which chip this Mac has. Chromium says; elsewhere WebGL's renderer may; Safari hides both: Apple silicon then. */
export async function chip(win = window) {
  try {
    const uad = win.navigator.userAgentData;
    if (uad?.getHighEntropyValues) {
      const v = await uad.getHighEntropyValues(["architecture"]);
      if (v.architecture === "arm") return "arm64";
      if (v.architecture === "x86") return "x64";
    }
  } catch {}
  try {
    const gl = win.document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    const r = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    if (/Apple M\d/i.test(r)) return "arm64";
    if (/Intel|AMD|Radeon/i.test(r)) return "x64";
  } catch {}
  return "arm64";
}

/**
 * Wires the page's [data-downloads="signin"] section. `navigate` is where a download starts (the tab goes to
 * the link; its Content-Disposition keeps the page in place).
 * @param {HTMLElement} root
 * @param {{ navigate?: (url: string) => void, win?: Window }} [opts]
 */
export async function mountDownload(root, { navigate = (url) => window.location.assign(url), win = window } = {}) {
  const q = (sel) => root.querySelector(sel);
  const status = q("[data-dl-status]");
  const ready = q("[data-dl-ready]");
  const retry = q("[data-dl-retry]");
  const buttons = { primary: q("[data-dl-primary]"), other: q("[data-dl-other]") };
  const ua = win.navigator.userAgent;
  // iPadOS Safari says "Macintosh" too; it has touch points, a Mac does not.
  const onMac = /Macintosh/.test(ua) && !/iPhone|iPad|iPod/.test(ua) && win.navigator.maxTouchPoints < 2;
  const arch = await chip(win);
  const otherArch = arch === "arm64" ? "x64" : "arm64";
  const store = sessionStore();
  let signin = null;
  let account = null;

  const show = (state, text) => {
    root.dataset.dlState = state;
    status.textContent = text;
    ready.hidden = state !== "ready";
    retry.hidden = state !== "error";
  };
  const busy = (on) => {
    for (const b of [buttons.primary, buttons.other, retry]) b.disabled = on;
  };

  const render = (release) => {
    const mine = dmgFor(release, arch);
    const theirs = dmgFor(release, otherArch);
    if (!mine && !theirs) return show("none", TEXT.none);
    const set = (button, file, a, text) => {
      button.hidden = !file;
      button.dataset.arch = a;
      button.textContent = file ? `${text} (${mb(file.size)})` : "";
    };
    set(buttons.primary, mine, arch, `Download for ${LABEL[arch]}`);
    set(buttons.other, theirs, otherArch, mine ? `Download for ${LABEL[otherArch]} instead` : `Download for ${LABEL[otherArch]}`);
    q("[data-dl-meta]").textContent = releaseLine(release);
    const sums = q("[data-dl-sums]");
    sums.textContent = "";
    for (const file of [mine, theirs].filter(Boolean)) {
      const item = win.document.createElement("li");
      const add = (tag, text) => {
        const el = win.document.createElement(tag);
        el.textContent = text;
        item.append(el);
        return el;
      };
      add("span", `${file.name}, to check after the download: `);
      add("code", `shasum -a 256 ${file.name}`);
      add("span", " prints ");
      add("code", file.sha256).dataset.sha256 = file.name;
      sums.append(item);
    }
    show("ready", onMac ? TEXT.choose : TEXT.notMac);
  };

  const fail = (err) => {
    const f = failure(err);
    // An account banned after the page read it: the line under "Signed in as" must not go on saying it can.
    if (f.state === "banned") q("[data-account-detail]").textContent = TEXT.banned;
    show(f.state, f.text);
  };
  // The session is over: back to the sign-in step, which calls onAccount(null) and so shows the signed-out state.
  const over = () => (signin ? signin.signedOut(TEXT.again) : onAccount(null));

  // Every change of the account starts a new turn. An answer that was asked for in an earlier turn (someone
  // signed out, or in as another account, while it was on its way) is dropped: it must not draw the buttons
  // of an account that is gone, nor start its download.
  let turn = 0;

  const load = async () => {
    const mine = turn;
    show("loading", TEXT.finding);
    busy(true);
    try {
      const r = await latestRelease({ store });
      if (mine !== turn) return;
      if (r.signedOut) over();
      else render(r.release);
    } catch (err) {
      if (mine === turn) fail(err);
    } finally {
      if (mine === turn) busy(false);
    }
  };

  const start = async (button) => {
    const mine = turn;
    busy(true);
    status.textContent = TEXT.fresh;
    try {
      const r = await latestRelease({ store });
      if (mine !== turn) return;
      if (r.signedOut) return over();
      // The answer of this click is what the page shows and what it goes to: a newer release takes over.
      render(r.release);
      const file = dmgFor(r.release, button.dataset.arch);
      const url = linkFor(r.release, file);
      if (root.dataset.dlState !== "ready" || !file) return;
      if (!url) throw new ApiError("server_error");
      status.textContent = `Your download of ${file.name} should start in a moment.`;
      navigate(url);
    } catch (err) {
      if (mine === turn) fail(err);
    } finally {
      if (mine === turn) busy(false);
    }
  };

  function onAccount(next) {
    turn++;
    account = next;
    // The header's account link was drawn before anyone signed in or out on this page (the layout's script
    // reads the session once, as the page loads): keep it true to what happened here.
    for (const a of win.document.querySelectorAll("[data-account-link]")) a.textContent = account ? LINK_TEXT.account : LINK_TEXT.signIn;
    busy(false);
    if (!account) return show("signedout", TEXT.need);
    if (!mayDownload(account)) return show("banned", TEXT.banned);
    load();
  }

  for (const b of [buttons.primary, buttons.other]) b.addEventListener("click", () => start(b));
  // Try again: the release once more; when even the account could not be read, the page from its start.
  retry.addEventListener("click", () => (account ? load() : win.location.reload()));

  signin = await mountSignIn(q("[data-signin]"), { onAccount, detail: downloadDetail });
  // The sign-in parts call onAccount only when the account changes. Still loading here means they never did:
  // nobody is signed in (no session in this tab), or there is a session and the account could not be read
  // (the service is down, a limit), which they said themselves.
  if (root.dataset.dlState === "loading" && !account) store.load() ? show("error", "") : show("signedout", TEXT.need);
}

if (typeof document !== "undefined") {
  const root = document.querySelector('[data-downloads="signin"]');
  if (root) mountDownload(root);
}
