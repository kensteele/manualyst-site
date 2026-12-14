// layout-shift.test.mjs: the built /download/mac does not move as it learns who is signed in. Cloudflare Web
// Analytics measured its layout shift at CLS p75 0.22 on 2026-12-14 (every other page 0): the sign-in step, the
// sentence asking to sign in, Turnstile's waiting line, the account and the download block all appeared after the
// first paint and pushed the rest down. The section's inline script now marks the tab's session before the first
// paint and public/share/download.css keeps those parts' places (src/components/DownloadSignin.astro). Chrome
// alone reports layout shifts, so this runs in Chrome, against the tests' stand-in for the service.
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch } from "../lib/browser.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { errorAnswer, example, standIn } from "../lib/share.mjs";
import { DOWNLOAD_FIXTURE as FIXTURE, LATEST } from "../lib/download.mjs";

const test = (name, fn) => nodeTest(name, { timeout: 120_000 }, fn);
const MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const SESSION = { accessToken: "access-token-for-the-test", refreshToken: "refresh-token-for-the-test", expiresAt: Math.floor(Date.now() / 1000) + 3600 };
const ACCOUNT = { ...FIXTURE.accounts.mayDownload.account, email: example("auth.verify").body.email };
const answer = (status, body) => ({ status, contentType: "application/json", body: JSON.stringify(body) });
const later = (a, ms) => new Promise((resolve) => setTimeout(() => resolve(a), ms));
// The service answers after a pause, as over a network, so each part arrives in a frame of its own.
const api = (c) => {
  const mine = c.headers.authorization === `Bearer ${SESSION.accessToken}`;
  if (c.method === "GET" && c.path === "/account") return mine ? later(answer(200, ACCOUNT), 500) : errorAnswer("unauthorized");
  if (c.method === "GET" && c.path === "/releases/latest") return mine ? later(answer(200, LATEST), 500) : errorAnswer("unauthorized");
  if (c.method === "POST" && c.path === "/auth/refresh") return errorAnswer("unauthorized");
  return undefined;
};

let browser;
let site;
before(async () => {
  site = await startSite();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.stop();
});

/**
 * Loads /download/mac at `width` and returns { cls, shifts, page, context }: cls is the sum of the shifts not
 * caused by input, as CLS counts them over a short visit. `turnstileDelay` holds Turnstile's script back, so its
 * waiting line shows and then goes; `session` puts a value under the session's key before the page runs.
 */
async function visit({ width, session, turnstileDelay = 0, javaScriptEnabled = true }) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, userAgent: MAC_UA, javaScriptEnabled });
  if (session !== undefined) await context.addInitScript((s) => sessionStorage.setItem("manualyst-session", s), session);
  await context.addInitScript(() => {
    window.__shifts = [];
    window.__notices = new Set();
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ at: Math.round(e.startTime), value: e.value, moved: e.sources.map((s) => `${s.node?.nodeName}${s.node?.dataset ? Object.keys(s.node.dataset).map((k) => `[${k}]`).join("") : ""} ${s.previousRect.y}->${s.currentRect.y}`) });
    }).observe({ type: "layout-shift", buffered: true });
    // Every text the sign-in notice held, to show that the waiting line did come and go.
    new MutationObserver(() => {
      const t = document.querySelector("[data-signin-status]")?.textContent;
      if (t) window.__notices.add(t);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await standIn(context, site.url, { api });
  if (turnstileDelay) {
    await context.route("https://challenges.cloudflare.com/**", async (route) => {
      await new Promise((r) => setTimeout(r, turnstileDelay));
      return route.fallback();
    });
  }
  const page = await context.newPage();
  await page.goto(site.url + "/download/mac", { waitUntil: "load" });
  if (javaScriptEnabled) await page.waitForFunction(() => !["loading"].includes(document.querySelector("#dl-signin").dataset.dlState), null, { timeout: 15_000 });
  await page.waitForTimeout(turnstileDelay + 1200);
  const shifts = javaScriptEnabled ? await page.evaluate(() => window.__shifts) : [];
  const cls = shifts.reduce((a, s) => a + s.value, 0);
  return { cls, shifts, page, context };
}

describe("/download/mac keeps still while it learns who is signed in", () => {
  for (const width of [390, 1280]) {
    test(`signed out at ${width} px, with Turnstile a second late: the sign-in step and its waiting line move nothing`, async () => {
      const v = await visit({ width, turnstileDelay: 1000 });
      try {
        assert.equal(await v.page.getAttribute("#dl-signin", "data-dl-session"), "none");
        assert.equal(await v.page.getAttribute("#dl-signin", "data-dl-state"), "signedout");
        // The waiting line was there, and is gone once the check has a token.
        assert.ok((await v.page.evaluate(() => [...window.__notices])).includes("Waiting for the check that you are a person..."));
        assert.equal(await v.page.textContent("[data-signin-status]"), "");
        assert.ok(v.cls < 0.01, `CLS ${v.cls.toFixed(4)}: ${JSON.stringify(v.shifts)}`);
      } finally {
        await v.context.close();
      }
    });
  }

  for (const width of [390, 768, 1280]) {
    test(`signed in at ${width} px: the account, then the download block, arrive in places kept for them`, async () => {
      const v = await visit({ width, session: JSON.stringify(SESSION) });
      try {
        assert.equal(await v.page.getAttribute("#dl-signin", "data-dl-session"), "held");
        assert.equal(await v.page.getAttribute("#dl-signin", "data-dl-state"), "ready");
        // Well under 0.1, the "good" line: the checksums wrap differently at every width, so a little is left.
        assert.ok(v.cls < 0.02, `CLS ${v.cls.toFixed(4)}: ${JSON.stringify(v.shifts)}`);
      } finally {
        await v.context.close();
      }
    });
  }
});

describe("the early mark", () => {
  test("a value that is not a session's shape marks the tab as without one, as the header's link reads it", async () => {
    for (const session of ["not json", JSON.stringify({ accessToken: "a" }), "null"]) {
      const v = await visit({ width: 1280, session });
      try {
        assert.equal(await v.page.getAttribute("#dl-signin", "data-dl-session"), "none", session);
      } finally {
        await v.context.close();
      }
    }
  });

  test("without JavaScript there is no mark and no space held for parts that never come", async () => {
    const v = await visit({ width: 1280, javaScriptEnabled: false });
    try {
      assert.equal(await v.page.getAttribute("#dl-signin", "data-dl-session"), null);
      const shown = await v.page.evaluate(() => ['[data-step="email"]', '[data-step="account"]', "[data-dl-ready]", "[data-signin-status]"].map((s) => getComputedStyle(document.querySelector(s)).display));
      assert.deepEqual(shown, ["none", "none", "none", "none"]);
    } finally {
      await v.context.close();
    }
  });
});
