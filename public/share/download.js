// download.js: what a script adds to the download page (src/components/DownloadOpen.astro), which is whole without
// it. On a Mac it puts the link for this Mac's chip first. Anywhere else, where the app does not run, it says so,
// offers one button that sends the page's address to the Mac, and puts the two links in a closed part. Then it
// asks the service once for the newest release (GET /v1/public/releases/latest, the contract of
// test/fixtures/download-contract-v2.json: no account, no token) and shows its version, date, sizes and checksums
// in place of the ones the page was built with. The links are placed before that read and never wait for it, and
// the script changes no address: they are the service's stable ones, in the markup. When the read fails in any
// way, the page stays as it was built and shows no error, since nothing the visitor came for is missing.
// Everything shown is set with `textContent`.
import { call } from "./api.js";

// The contract's pattern of a release file (test/static/download.test.mjs holds it to it).
export const FILE_RE = /^Manualyst-(\d{1,6}\.\d{1,6}\.\d{1,6})-(arm64|x64)\.(dmg|zip)$/;
const VERSION_RE = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
// The contract's form of a date, as the service holds a release to it. `Date.parse` alone takes "1" for one.
const DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

// What is sent to the Mac: the live page, never this copy's own address (a preview's, or one with a query).
const PAGE = "https://manualyst.com/download/mac";
export const TEXT = {
  phone: "Manualyst is a Mac app. Open manualyst.com/download/mac on your Mac.",
  send: "Send this page to my Mac",
  copy: "Copy the link",
  copied: "Copied.",
  anyway: "Download it here anyway",
};
const CHIPS = { arm64: "Apple silicon", x64: "Intel" };

export const mb = (n) => `${Math.round(n / 1048576)} MB`;

/** "27 December 2026", as src/lib/doc-dates.ts writes the date this one takes the place of. */
export const longDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The answer of /public/releases/latest when it has the contract's shape, else null. */
export function checkedRelease(r) {
  if (!r || typeof r.version !== "string" || !VERSION_RE.test(r.version) || !Array.isArray(r.files)) return null;
  const files = r.files.filter((f) => f && typeof f.name === "string" && FILE_RE.exec(f.name)?.[1] === r.version && Number.isSafeInteger(f.size) && f.size > 0 && typeof f.sha256 === "string" && SHA256_RE.test(f.sha256));
  return { version: r.version, date: typeof r.date === "string" ? r.date : "", files };
}

/**
 * The disk image of a release for one chip: the file named exactly Manualyst-<version>-<arch>.dmg. The
 * service's names are fixed by the contract, so nothing is guessed from other spellings of a chip.
 * @param {{ version: string, files: { name: string }[] }} release
 * @param {"arm64" | "x64"} arch
 */
export const dmgFor = (release, arch) => release.files.find((f) => f.name === `Manualyst-${release.version}-${arch}.dmg`);

/**
 * The newest release, or null when the service did not tell a whole one: an error, no connection, a page of
 * Cloudflare's in place of the answer, or a release without a date or without one chip's .dmg, which would put
 * new facts beside old ones.
 */
export async function newestRelease({ fetchImpl } = {}) {
  let release;
  try {
    release = checkedRelease(await call("GET", "/public/releases/latest", { fetchImpl }));
  } catch {
    return null;
  }
  if (!release || !DATE_RE.test(release.date) || Number.isNaN(Date.parse(release.date))) return null;
  return Object.keys(CHIPS).every((arch) => dmgFor(release, arch)) ? release : null;
}

/** Whether this is a Mac. iPadOS Safari says "Macintosh" too; it has touch points, a Mac does not. */
export const onMac = (navigator) => /Macintosh/.test(navigator.userAgent) && !/iPhone|iPad|iPod/.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) < 2;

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
 * On an Intel Mac: its link first and filled. The page is built with Apple silicon's that way. Chrome tells the
 * chip after the first paint, so this is seen: the two links have boxes of one size (download.css), and both are
 * put in anew, so each box stays where it is and only what it says changes.
 */
function intelFirst(root) {
  const [intel, other] = ["x64", "arm64"].map((arch) => root.querySelector(`[data-dl-link="${arch}"]`));
  intel.classList.replace("btn-quiet", "btn-primary");
  other.classList.replace("btn-primary", "btn-quiet");
  other.parentElement.replaceChildren(intel, other);
}

/** Away from a Mac: the sentence, the button that sends the page there, and the links in their closed part. */
function sendToMac(root, navigator) {
  const status = root.querySelector("[data-dl-status]");
  const button = root.querySelector("[data-dl-send]");
  const anyway = root.querySelector("[data-dl-anyway]");
  // What this browser can do with the address, the best first.
  const ways = [];
  if (typeof navigator.share === "function") ways.push({ label: TEXT.send, go: () => navigator.share({ url: PAGE }) });
  if (typeof navigator.clipboard?.writeText === "function") {
    ways.push({
      label: TEXT.copy,
      go: async () => {
        await navigator.clipboard.writeText(PAGE);
        // In the status line, which a screen reader reads out, after the sentence it is about.
        status.textContent = `${TEXT.phone} ${TEXT.copied}`;
      },
    });
  }
  const offer = () => {
    button.hidden = !ways.length;
    if (ways.length) button.textContent = ways[0].label;
  };
  button.addEventListener("click", async () => {
    try {
      await ways[0].go();
    } catch (err) {
      // The visitor closed the sheet, or tapped again while it was open. Anything else means that this way does
      // not work here: the next one takes the button, and with none left the sentence says the address.
      if (err?.name === "AbortError" || err?.name === "InvalidStateError") return;
      ways.shift();
      offer();
    }
  });
  offer();
  status.textContent = TEXT.phone;
  anyway.append(root.querySelector(".choices"));
  anyway.hidden = false;
  root.querySelector("[data-dl-phone]").hidden = false;
}

/** The service's facts in the places of the built ones. */
function showRelease(root, release) {
  const doc = root.ownerDocument;
  const make = (tag, ...children) => {
    const el = doc.createElement(tag);
    el.append(...children);
    return el;
  };
  root.querySelector("[data-dl-version]").textContent = release.version;
  const time = root.querySelector("[data-dl-facts] time");
  time.dateTime = new Date(release.date).toISOString().slice(0, 10);
  time.textContent = longDate(release.date);
  const sums = Object.entries(CHIPS).map(([arch, name]) => {
    const file = dmgFor(release, arch);
    return make("li", `${name}, ${mb(file.size)}. After the download, `, make("code", `shasum -a 256 ${file.name}`), " prints ", make("code", file.sha256));
  });
  root.querySelector("[data-dl-sums] p").replaceWith(make("ul", ...sums));
}

/**
 * Wires the page's [data-downloads="open"] section.
 * @param {HTMLElement} root
 * @param {{ win?: Window }} [opts]
 */
export async function mountDownload(root, { win = window } = {}) {
  try {
    if (!onMac(win.navigator)) sendToMac(root, win.navigator);
    else if ((await chip(win)) === "x64") intelFirst(root);
  } catch {
    // The links are in the markup and stay. What the service says of the release is still worth showing.
  }
  const release = await newestRelease({ fetchImpl: (...args) => win.fetch(...args) });
  if (release) showRelease(root, release);
}

if (typeof document !== "undefined") {
  const root = document.querySelector('[data-downloads="open"]');
  if (root) mountDownload(root);
}
