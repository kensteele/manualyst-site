// download.mjs: what the tests of the download page share (#192). The two contracts' fixtures (byte-identical in
// the app and the Worker; test/static/download.test.mjs pins each one's sha256): download-contract-v1.json for the
// signed-in routes, and download-contract-v2.json for the routes without an account, which the page uses. The
// answer its script reads (`newestRelease`, for the stand-ins of the service), and the visitor's device: the page
// looks different on a Mac of either chip and on a phone, so a test that opens it says which one it is
// (`device`), never leaving that to the machine it runs on. And the hashes of a built page's inline scripts (the
// page's policy in vercel.json allows inline scripts by hash only), and that policy read into its directives.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT } from "./build.mjs";

export const DOWNLOAD_FIXTURE_PATH = join(ROOT, "test", "fixtures", "download-contract-v1.json");
export const DOWNLOAD_FIXTURE_SHA256 = "26388c1d573a41edf7299a48ed112908bfd429f9b82c404b23992ae38de758e6";
export const DOWNLOAD_FIXTURE = JSON.parse(readFileSync(DOWNLOAD_FIXTURE_PATH, "utf8"));
export const refusal = (name) => DOWNLOAD_FIXTURE.refusals.find((r) => r.name === name);

export const PUBLIC_FIXTURE_PATH = join(ROOT, "test", "fixtures", "download-contract-v2.json");
export const PUBLIC_FIXTURE_SHA256 = "773fb91bf271e1c1312158af530f61369c87ea944b30cd286c0a2123427dd1f4";
export const PUBLIC_FIXTURE = JSON.parse(readFileSync(PUBLIC_FIXTURE_PATH, "utf8"));
/** The newest release as the service tells it without an account. */
export const LATEST = PUBLIC_FIXTURE.examples.find((e) => e.name === "public.latest").response;
/** A release with one chip's files only (and a field the service does not send today). */
export const ARM_ONLY = PUBLIC_FIXTURE.notSentToday.find((e) => e.name === "public.latest.minMacos").response;
export const publicRefusal = (name) => PUBLIC_FIXTURE.refusals.find((r) => r.name === name);

/** The path of the one read the page's script makes, after the service's base address. */
export const LATEST_PATH = "/public/releases/latest";
/** An `api` for share.mjs's standIn: the newest release, and nothing else. */
export const newestRelease = ({ method, path }) => (method === "GET" && path === LATEST_PATH ? { status: 200, contentType: "application/json; charset=utf-8", body: JSON.stringify(LATEST) } : undefined);

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
/** The user agents of the visitors. Every Mac says "Intel Mac OS X", and an iPad says it is a Macintosh. */
export const UA = {
  mac: MAC,
  iPad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15",
  iPhone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
};

/**
 * Makes every page of a context run on the device a test means, whatever this machine is (its context has the
 * device's user agent already). `touch` is the touch points. `architecture` is what Chromium says of the chip
 * ("arm", "x86", or null where the browser does not say), `architectureDelay` how many ms it takes to say it (0 is
 * at once, before the first paint; a real one may answer after it), `renderer` what WebGL says ("" for nothing).
 * `share` and `clipboard`: "works", "cancelled" (the visitor closed the sheet), "refused", or null for a browser
 * without one; `share` may also be "throws", for a browser that breaks when it is asked whether it has one.
 * What was shared and copied is in window.__shared and window.__copied.
 */
export function device(context, { touch = 0, architecture = "arm", architectureDelay = 0, renderer = "", share = null, clipboard = null } = {}) {
  return context.addInitScript(
    (d) => {
      const set = (name, value) => Object.defineProperty(Navigator.prototype, name, { configurable: true, get: () => value });
      const outcome = async (how) => {
        if (how === "cancelled") throw new DOMException("Share canceled", "AbortError");
        if (how === "refused") throw new DOMException("Permission denied", "NotAllowedError");
      };
      window.__shared = [];
      window.__copied = [];
      set("maxTouchPoints", d.touch);
      set("userAgentData", d.architecture === null ? undefined : { getHighEntropyValues: () => new Promise((r) => (d.architectureDelay ? setTimeout(r, d.architectureDelay) : r())).then(() => ({ architecture: d.architecture })) });
      const gl = { getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }), getParameter: () => d.renderer };
      HTMLCanvasElement.prototype.getContext = () => (d.renderer ? gl : null);
      if (d.share === "throws") Object.defineProperty(Navigator.prototype, "share", { configurable: true, get: () => { throw new Error("no share here"); } });
      else set("share", d.share === null ? undefined : (data) => (window.__shared.push(data), outcome(d.share)));
      set("clipboard", d.clipboard === null ? undefined : { writeText: (text) => (window.__copied.push(text), outcome(d.clipboard)) });
    },
    { touch, architecture, architectureDelay, renderer, share, clipboard },
  );
}

/** The built /download/mac of a dist folder, as text. */
export const downloadPage = (dist) => readFileSync(join(dist, "download", "mac", "index.html"), "utf8");

/**
 * The CSP source of every inline script a page would run: 'sha256-<base64>' of each <script> with no src
 * that is not data (JSON-LD is never run, so no policy needs to allow it).
 */
export function inlineScriptHashes(html) {
  const out = [];
  for (const s of parse(html).querySelectorAll("script")) {
    if (s.getAttribute("src") !== undefined) continue;
    const type = (s.getAttribute("type") ?? "").toLowerCase();
    if (type && type !== "module" && type !== "text/javascript") continue;
    out.push(`'sha256-${createHash("sha256").update(s.rawText, "utf8").digest("base64")}'`);
  }
  return out;
}

/** A Content-Security-Policy as { directive: [sources] }. */
export const directives = (csp) => Object.fromEntries(csp.split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([name, ...sources]) => [name, sources]));
