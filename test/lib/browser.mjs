// browser.mjs: what the browser tests share. `startPreview` serves dist/ with `astro preview` on a free port
// on 127.0.0.1 (stopped by its PID); `launch` starts Chrome through Playwright (the installed Google Chrome,
// or CHROME_PATH); `openContext` wires a context so the site never reaches the network (GitHub's release API
// gets the fixture, a .dmg download gets an empty 204, anything else external is refused and recorded);
// `frameProblems` is the device-frame check: each phone or Mac frame's media has the frame's aspect ratio
// within 1% and fills the frame.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { join } from "node:path";
import { chromium } from "playwright";
import { ROOT } from "./build.mjs";
import { release } from "../fixtures/release.mjs";

export const WIDTHS = [320, 390, 1440];
export const THEMES = ["light", "dark"];
export const SCREENSHOT_DIR = join(ROOT, "test-results", "screenshots");
export const RELEASE_API = "https://api.github.com/repos/kensteele/manualyst-releases/releases/latest";

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

/**
 * `astro preview` of dist/ on a free port. Returns { url, pid, stop }. `--ignore-lock` keeps it a foreground
 * process (Astro 7 otherwise starts a background server when it thinks an agent runs it), so the PID that
 * stop() ends is the server itself.
 */
export async function startPreview() {
  const port = await freePort();
  const child = spawn(process.execPath, [join(ROOT, "node_modules", "astro", "bin", "astro.mjs"), "preview", "--port", String(port), "--host", "127.0.0.1", "--ignore-lock"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const url = `http://127.0.0.1:${port}`;
  const stop = () =>
    new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      const kill = setTimeout(() => process.kill(child.pid, "SIGKILL"), 3000);
      child.once("exit", () => {
        clearTimeout(kill);
        resolve();
      });
      process.kill(child.pid, "SIGTERM");
    });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error(`astro preview exited:\n${log}`);
    try {
      if ((await fetch(url + "/")).status === 200) return { url, pid: child.pid, stop };
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  await stop();
  throw new Error(`astro preview did not answer on ${url}:\n${log}`);
}

/** Chrome: CHROME_PATH if set, else the installed Google Chrome (it plays both the WebM and the H.264 clips). */
export function launch() {
  const opts = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" };
  return chromium.launch({ ...opts, headless: true });
}

/**
 * A context at a width and theme whose requests stay on the preview server. `external` collects anything
 * the site tried to load from elsewhere; `downloads` the .dmg URLs it navigated to.
 * @param {{ api?: (route) => Promise<void> | void, userAgent?: string }} [opts]
 */
export async function openContext(browser, origin, { width = 1440, theme = "light", api, userAgent } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 900 },
    colorScheme: theme,
    deviceScaleFactor: 1,
    ...(userAgent ? { userAgent } : {}),
  });
  const external = [];
  const downloads = [];
  const turnstile = [];
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (url.startsWith(origin + "/") || url === origin) return route.continue();
    // Cloudflare Turnstile's script, which only /report and /signin load: an empty stand-in, and the page
    // that asked is recorded (test/browser/account.test.mjs drives the forms with a working one).
    if (url.startsWith("https://challenges.cloudflare.com/turnstile/v0/api.js")) {
      turnstile.push(new URL(route.request().frame().url()).pathname);
      return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    }
    if (url === RELEASE_API) {
      if (api) return api(route);
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(release) });
    }
    if (/^https:\/\/github\.com\/kensteele\/manualyst-releases\/releases\/download\/.+\.dmg$/.test(url)) {
      downloads.push(url);
      return route.fulfill({ status: 204, body: "" });
    }
    external.push(url);
    return route.abort("blockedbyclient");
  });
  return { context, external, downloads, turnstile };
}

/**
 * Collects what a page reports while it is open: console errors, uncaught exceptions, and failed or 4xx/5xx
 * requests to the site itself.
 */
export function watch(page, origin) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}${m.location()?.url ? ` (${m.location().url.replace(origin, "")})` : ""}`));
  page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
  page.on("response", (r) => r.url().startsWith(origin) && r.status() >= 400 && errors.push(`HTTP ${r.status()}: ${r.url().slice(origin.length)}`));
  page.on("requestfailed", (r) => {
    const why = r.failure()?.errorText ?? "";
    // A media request the browser cancels (a clip scrolled away, the next page opened) is not an error.
    if (r.url().startsWith(origin) && !/ERR_ABORTED/.test(why)) errors.push(`failed: ${r.url().slice(origin.length)} (${why})`);
  });
  return errors;
}

/** Scrolls to the bottom in steps (lazy images, posters and clips load) and back to the top. */
export async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 150));
    scrollTo(0, 0);
  });
}

/** How far the page scrolls sideways, and the elements that stick out on the right. */
export function overflow(page) {
  return page.evaluate(() => {
    const el = document.documentElement;
    const extra = el.scrollWidth - el.clientWidth;
    const out = [];
    if (extra > 0) {
      for (const e of document.body.querySelectorAll("*")) {
        const r = e.getBoundingClientRect();
        if (r.width && r.right > el.clientWidth + 1 && out.length < 5) out.push(`${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : ""} (right ${Math.round(r.right)})`);
      }
    }
    return { extra, out };
  });
}

/** The frames on the page and the media URLs inside each, with box and rendered sizes (runs in the page). */
function collectFrames() {
  const abs = (u) => new URL(u, location.href).href;
  const frames = [];
  for (const box of document.querySelectorAll(".device-phone > .screen, .device-mac > .screen, .term-box")) {
    const r = box.getBoundingClientRect();
    const media = new Map();
    const add = (url, kind) => url && !url.startsWith("data:") && media.set(abs(url), kind);
    for (const v of box.querySelectorAll("video")) {
      add(v.getAttribute("src"), "video");
      for (const s of v.querySelectorAll("source")) add(s.getAttribute("src"), "video");
    }
    for (const i of box.querySelectorAll("img")) {
      add(i.dataset.src ?? i.getAttribute("src"), "img");
      add(i.dataset.light, "img");
      add(i.dataset.dark, "img");
    }
    // A data: URI in srcset holds a comma, so it is taken whole (it is the 1-pixel stand-in on small screens).
    for (const s of box.querySelectorAll("picture source[srcset]")) {
      const set = s.getAttribute("srcset").trim();
      if (!set.startsWith("data:")) for (const part of set.split(",")) add(part.trim().split(/\s+/)[0], "img");
    }
    const rendered = [];
    for (const el of box.querySelectorAll("img, video")) {
      if (getComputedStyle(el).display === "none") continue;
      const e = el.getBoundingClientRect();
      rendered.push({ tag: el.tagName.toLowerCase(), x: e.left - r.left, y: e.top - r.top, width: e.width, height: e.height });
    }
    const kind = box.classList.contains("term-box") ? "terminal" : box.parentElement.classList.contains("device-mac") ? "mac" : "phone";
    const first = [...media.keys()][0];
    frames.push({ kind, label: `${kind} frame ${first ? new URL(first).pathname.split("/").pop() : "(no media)"}`, box: { width: r.width, height: r.height }, media: [...media], rendered });
  }
  return frames;
}

/** Loads one media URL in the page and returns its intrinsic { width, height } (runs in the page). */
function intrinsicSize([url, kind]) {
  return new Promise((resolve) => {
    const done = (v) => {
      clearTimeout(t);
      resolve(v);
    };
    const t = setTimeout(() => done({ error: "timed out" }), 20000);
    if (kind === "video") {
      const v = document.createElement("video");
      v.muted = true;
      v.preload = "metadata";
      v.onloadedmetadata = () => done({ width: v.videoWidth, height: v.videoHeight });
      v.onerror = () => done({ error: `cannot decode (${v.error?.code})` });
      v.src = url;
    } else {
      const i = new Image();
      i.onload = () => done({ width: i.naturalWidth, height: i.naturalHeight });
      i.onerror = () => done({ error: "cannot load" });
      i.src = url;
    }
  });
}

export const ASPECT_TOLERANCE = 0.01;

/**
 * The device-frame check: for every frame the page renders, each of its media (both themes, every source and
 * poster) has the frame's aspect ratio within 1%, and every shown image or video fills the frame. Frames the
 * page does not render at this width are skipped. `sizes` caches intrinsic sizes by URL across pages.
 * Returns { problems, checked, skipped }.
 */
export async function frameProblems(page, sizes = new Map()) {
  const frames = await page.evaluate(collectFrames);
  const problems = [];
  let checked = 0;
  let skipped = 0;
  for (const f of frames) {
    if (!f.box.width || !f.box.height) {
      skipped++;
      continue;
    }
    checked++;
    const boxAspect = f.box.width / f.box.height;
    if (!f.media.length) problems.push(`${f.label}: no media`);
    for (const m of f.media) {
      if (!sizes.has(m[0])) sizes.set(m[0], await page.evaluate(intrinsicSize, m));
      const s = sizes.get(m[0]);
      const name = new URL(m[0]).pathname;
      if (s.error || !s.width || !s.height) {
        problems.push(`${f.label}: ${name}: ${s.error ?? "no size"}`);
        continue;
      }
      const off = Math.abs(s.width / s.height - boxAspect) / boxAspect;
      if (off > ASPECT_TOLERANCE)
        problems.push(`${f.label}: ${name} is ${s.width} x ${s.height} (aspect ${(s.width / s.height).toFixed(4)}), the frame's screen is ${f.box.width.toFixed(1)} x ${f.box.height.toFixed(1)} (aspect ${boxAspect.toFixed(4)}): ${(off * 100).toFixed(1)}% off, so the frame crops it`);
    }
    for (const r of f.rendered) {
      if (Math.abs(r.x) > 1 || Math.abs(r.y) > 1 || Math.abs(r.width - f.box.width) > 1 || Math.abs(r.height - f.box.height) > 1)
        problems.push(`${f.label}: the ${r.tag} is ${r.width.toFixed(1)} x ${r.height.toFixed(1)} at (${r.x.toFixed(1)}, ${r.y.toFixed(1)}), the frame's screen is ${f.box.width.toFixed(1)} x ${f.box.height.toFixed(1)}: it does not fill the frame`);
    }
  }
  return { problems, checked, skipped };
}
