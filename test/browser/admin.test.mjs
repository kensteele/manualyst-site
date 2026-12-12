// admin.test.mjs: the owner's page (/admin, app issue #203) in Chrome, served with vercel.json's headers
// (test/lib/vercel-serve.mjs) so it runs under its real policy, against a stand-in for the service and for
// Turnstile's script inside the browser (test/lib/share.mjs). Signed out: the sign-in step and no data, and
// the service is asked nothing. The owner: the stats as the Worker answers them, and one address's sign-ins
// and downloads, with nothing of the session and no address in the markup's attributes, the page's address or
// storage. Anyone else: the service's 403 becomes one sentence and no data. Signing out takes every number
// off the page, and an answer that arrives after it is dropped. The answers' shape is the Worker's
// (workers/api/src/stats.mjs; its tests pin it there).
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { launch } from "../lib/browser.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { errorAnswer, example, standIn, WIDE_FONT } from "../lib/share.mjs";

// A deadline per test, so a page that never reaches its state fails instead of waiting for ever.
const test = (name, a, b) => nodeTest(name, { timeout: 90_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const EMAIL = example("auth.verify").body.email;
const CODE = example("auth.verify").body.code;
const SESSION = { accessToken: "access-token-for-the-test", refreshToken: "refresh-token-for-the-test", expiresAt: Math.floor(Date.now() / 1000) + 3600 };
const ACCOUNT = { ...example("account.get").response, email: EMAIL, status: "approved" };
const OTHER = "other@example.com";
const answer = (status, body) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

const day = (n) => new Date(Date.UTC(2026, 11, 10 - n)).toISOString().slice(0, 10);
const STATS = {
  generatedAt: "2026-12-10T12:00:00Z",
  days: 30,
  accounts: { total: 3, pending: 1, approved: 2, suspended: 0, banned: 0 },
  totals: { signups: 1, signins: { total: 4, site: 2, app: 1, other: 1 }, downloads: { total: 3, site: 1, app: 1, other: 1 } },
  daily: Array.from({ length: 30 }, (_, i) => ({ day: day(i), signups: i === 0 ? 1 : 0, signins: i < 2 ? 2 : 0, downloads: i === 0 ? 1 : i === 1 ? 2 : 0 })),
  versions: [{ version: "0.1.12", downloads: 3, accounts: 2 }, { version: "0.1.11", downloads: 1, accounts: 1 }],
};
const ACTIVITY = {
  email: OTHER,
  accounts: [
    {
      status: "pending",
      createdAt: "2026-11-01T08:00:00Z",
      signins: [{ at: "2026-12-10T12:00:00Z", client: "site" }, { at: "2026-12-09T07:30:00Z", client: "app" }],
      downloads: [{ at: "2026-12-10T11:59:30Z", version: "0.1.12", file: "Manualyst-0.1.12-arm64.dmg", client: "site" }],
    },
  ],
};

/**
 * A stand-in for the service: sign-in with one address and code, the account, and the two admin reads.
 * `stats` and `activity` are lists of answers used in order (the last one repeats); a function is called
 * for its answer.
 */
function service({ stats = [answer(200, STATS)], activity = [answer(200, ACTIVITY)] } = {}) {
  const next = (list) => {
    const a = list.length > 1 ? list.shift() : list[0];
    return typeof a === "function" ? a() : a;
  };
  const signedIn = (c) => c.headers.authorization === `Bearer ${SESSION.accessToken}`;
  return (c) => {
    const body = c.body ? JSON.parse(c.body) : null;
    if (c.method === "POST" && c.path === "/auth/code") return answer(202, { sent: true });
    if (c.method === "POST" && c.path === "/auth/verify") return body.email === EMAIL && body.code === CODE ? answer(200, { session: SESSION, account: ACCOUNT }) : errorAnswer("code_invalid");
    if (c.method === "POST" && c.path === "/auth/refresh") return errorAnswer("unauthorized");
    if (c.method === "POST" && c.path === "/auth/logout") return { status: 204, body: "" };
    if (c.method === "GET" && c.path === "/account") return signedIn(c) ? answer(200, ACCOUNT) : errorAnswer("unauthorized");
    if (c.method === "GET" && c.path === "/admin/stats") return signedIn(c) ? next(stats) : errorAnswer("unauthorized");
    if (c.method === "GET" && c.path === "/admin/activity") return signedIn(c) ? next(activity) : errorAnswer("unauthorized");
    return undefined;
  };
}

let site;
let browser;
before(async () => {
  site = await startSite();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.stop();
});

/** A context with the stand-ins. `signedIn` puts a session in the tab's sessionStorage before the page's scripts run. */
async function session({ api = service(), signedIn = false, width = 1280, colorScheme = "light", javaScriptEnabled = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, javaScriptEnabled });
  if (signedIn) {
    // Once per tab: a session the page deleted must stay deleted when the page starts over.
    await context.addInitScript((s) => {
      if (sessionStorage.getItem("test-seeded")) return;
      sessionStorage.setItem("test-seeded", "1");
      sessionStorage.setItem("manualyst-session", s);
    }, JSON.stringify(SESSION));
  }
  const net = await standIn(context, site.url, { api });
  const open = async () => {
    const page = await context.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
    const res = await page.goto(site.url + "/admin", { waitUntil: "load" });
    return { page, res, errors };
  };
  return { context, net, open };
}
const state = (page, want) => page.waitForFunction((w) => document.querySelector("[data-admin]").dataset.adminState === w, want);
const text = (page, sel) => page.textContent(sel);
const calls = (net, path) => net.calls.filter((c) => c.path === path);
const signIn = async (page) => {
  await page.waitForSelector("[data-stand-in-check]");
  await page.fill("#signin-email", EMAIL);
  await page.click('[data-step="email"] button[type="submit"]');
  await page.waitForSelector('[data-step="code"]:not([hidden])');
  await page.fill("#signin-code", CODE);
  await page.click('[data-step="code"] button[type="submit"]');
  await page.waitForSelector('[data-step="account"]:not([hidden])');
};
/** Everything the service's answers hold that must never be on a page that may not show it. */
const dataOf = (page) =>
  page.evaluate(() => ({
    section: document.querySelector("[data-admin]").textContent.replace(/\s+/g, " "),
    rows: document.querySelectorAll("[data-admin] tbody tr").length,
    activity: document.querySelector("[data-admin-activity]").childElementCount,
    statsShown: !document.querySelector("[data-admin-stats]").hidden,
    input: document.querySelector("[data-admin-email]").value,
  }));
const lookUp = async (page, address) => {
  await page.fill("#admin-email", address);
  await page.click('[data-admin-lookup] button[type="submit"]');
};

describe("the owner's page", () => {
  test("signed out: the sign-in step and no data, under the policy of /signin, and the service is asked nothing", async () => {
    const { context, net, open } = await session();
    try {
      const { page, res, errors } = await open();
      assert.equal(res.status(), 200);
      assert.equal(res.headers()["content-security-policy"], "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'unsafe-inline'; img-src 'self'; connect-src https://api.manualyst.com; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
      assert.equal(res.headers()["x-robots-tag"], "noindex, nofollow, noarchive");
      assert.equal(res.headers()["referrer-policy"], "strict-origin");
      await state(page, "signedout");
      assert.equal(await text(page, "[data-admin-status]"), "Sign in with the owner's account to see this page.");
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      await page.waitForSelector("[data-stand-in-check]");
      const d = await dataOf(page);
      assert.deepEqual([d.rows, d.activity, d.statsShown], [0, 0, false]);
      assert.equal(await page.isVisible("[data-admin-lookup]"), false);
      assert.equal(await page.isVisible("[data-admin-retry]"), false);
      assert.deepEqual(net.calls, []);
      assert.deepEqual(net.external, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  test("the owner signs in and reads the stats: the accounts, the 30 days, the versions", async () => {
    const { context, net, open } = await session();
    try {
      const { page, errors } = await open();
      await state(page, "signedout");
      await signIn(page);
      await state(page, "ready");
      assert.equal(await text(page, "[data-admin-status]"), "");
      assert.equal(await text(page, "[data-account-line]"), `Signed in as ${EMAIL}.`);
      assert.equal(await text(page, "[data-admin-accounts]"), "3 accounts: 1 waiting for approval, 2 approved, 0 paused, 0 banned.");
      assert.equal(await text(page, "[data-admin-totals]"), "In the last 30 days: 1 sign-up, sign-ins 4 (2 from the site, 1 from the app, 1 other), downloads 3 (1 from the site, 1 from the app, 1 other).");
      const daily = await page.evaluate(() => [...document.querySelectorAll("[data-admin-daily] tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent)));
      assert.equal(daily.length, 30);
      assert.deepEqual(daily.slice(0, 3), [["2026-12-10", "1", "2", "1"], ["2026-12-09", "0", "2", "2"], ["2026-12-08", "0", "0", "0"]]);
      assert.deepEqual(daily[29], ["2026-11-11", "0", "0", "0"]);
      const versions = await page.evaluate(() => [...document.querySelectorAll("[data-admin-versions] tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent)));
      assert.deepEqual(versions, [["0.1.12", "3", "2"], ["0.1.11", "1", "1"]]);
      assert.equal(await page.isVisible("[data-admin-versions-none]"), false);
      // One read of the stats, with the session's token; the address was never asked about anything.
      assert.equal(calls(net, "/admin/stats").length, 1);
      assert.equal(calls(net, "/admin/stats")[0].headers.authorization, `Bearer ${SESSION.accessToken}`);
      assert.deepEqual(calls(net, "/admin/activity"), []);
      // Nothing of the session in the page, its address or storage of its own.
      const html = await page.content();
      for (const secret of [SESSION.accessToken, SESSION.refreshToken]) assert.ok(!html.includes(secret), "the markup holds a token");
      assert.equal(page.url(), site.url + "/admin");
      assert.deepEqual(await page.evaluate(() => [Object.keys(sessionStorage), Object.keys(localStorage), document.cookie]), [["manualyst-session"], [], ""]);
      assert.deepEqual(net.external, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  test("a lookup shows that address's sign-ins and downloads with their times, and the address stays out of the page's own address", async () => {
    const { context, net, open } = await session({ signedIn: true, api: service({ activity: [answer(200, ACTIVITY), answer(200, { email: "nobody@example.com", accounts: [] })] }) });
    try {
      const { page, errors } = await open();
      await state(page, "ready");
      // Not an address: said, and nothing is asked.
      await lookUp(page, "not an address");
      assert.equal(await text(page, "[data-admin-lookup-status]"), "Enter an email address.");
      assert.deepEqual(calls(net, "/admin/activity"), []);
      await lookUp(page, `  ${OTHER} `);
      await page.waitForSelector("[data-admin-account]");
      assert.equal(await text(page, "[data-admin-lookup-status]"), "");
      const shown = await page.evaluate(() => {
        const box = document.querySelector("[data-admin-account]");
        return { heading: box.querySelector("h3").textContent, counts: [...box.querySelectorAll("p")].map((p) => p.textContent), lists: [...box.querySelectorAll("ul")].map((ul) => [...ul.children].map((li) => li.textContent)) };
      });
      assert.deepEqual(shown, {
        heading: `${OTHER}: waiting for approval, signed up 2026-11-01`,
        counts: ["2 sign-ins", "1 download"],
        lists: [["2026-12-10 12:00 UTC, site", "2026-12-09 07:30 UTC, app"], ["2026-12-10 11:59 UTC, site, Manualyst-0.1.12-arm64.dmg"]],
      });
      const [call] = calls(net, "/admin/activity");
      assert.equal(call.query, `?email=${encodeURIComponent(OTHER)}`);
      assert.equal(call.headers.authorization, `Bearer ${SESSION.accessToken}`);
      // The address looked up is in the request alone: not in this page's address, an attribute or storage.
      assert.equal(page.url(), site.url + "/admin");
      const attributes = await page.evaluate(() => [...document.querySelectorAll("*")].flatMap((el) => [...el.attributes].map((a) => a.value)).join("\n"));
      assert.ok(!attributes.includes(OTHER), "an attribute holds the address");
      assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k !== "test-seeded")), ["manualyst-session"]);
      // An address nobody holds: one sentence, and the lookup before it is gone.
      await lookUp(page, "nobody@example.com");
      await page.waitForFunction(() => document.querySelector("[data-admin-lookup-status]").textContent.startsWith("No account"));
      assert.equal(await text(page, "[data-admin-lookup-status]"), "No account holds that address. One appears once that person has signed in.");
      assert.equal(await page.evaluate(() => document.querySelector("[data-admin-activity]").childElementCount), 0);
      assert.equal(calls(net, "/admin/activity").length, 2);
      assert.deepEqual(net.external, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  test("anyone else: the service's 403 becomes one sentence and no data, and they can sign out", async () => {
    const { context, net, open } = await session({ api: service({ stats: [errorAnswer("forbidden")] }) });
    try {
      const { page, errors } = await open();
      await state(page, "signedout");
      await signIn(page);
      await state(page, "refused");
      assert.equal(await text(page, "[data-admin-status]"), "This page is for the site's owner.");
      const d = await dataOf(page);
      assert.deepEqual([d.rows, d.activity, d.statsShown], [0, 0, false]);
      assert.equal(await page.isVisible("[data-admin-lookup]"), false);
      assert.equal(await page.isVisible("[data-admin-retry]"), false);
      assert.doesNotMatch(d.section, /\d{4}-\d{2}-\d{2}|accounts:|sign-ups|0\.1\.1/);
      assert.deepEqual(calls(net, "/admin/activity"), []);
      // The refusal is the service's own answer, which the browser logs as a failed request and nothing more.
      assert.deepEqual(errors.filter((e) => !/403/.test(e)), []);
      // They are still signed in (the page says as whom) and can sign out.
      assert.equal(await text(page, "[data-account-line]"), `Signed in as ${EMAIL}.`);
      await page.click("[data-signout]");
      await state(page, "signedout");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("manualyst-session")), null);
    } finally {
      await context.close();
    }
  });

  test("signing out takes every number and the lookup off the page", async () => {
    const { context, open } = await session({ signedIn: true });
    try {
      const { page } = await open();
      await state(page, "ready");
      await lookUp(page, OTHER);
      await page.waitForSelector("[data-admin-account]");
      assert.ok((await dataOf(page)).rows > 30);
      await page.click("[data-signout]");
      await state(page, "signedout");
      const d = await dataOf(page);
      assert.deepEqual([d.rows, d.activity, d.statsShown, d.input], [0, 0, false, ""]);
      const html = await page.content();
      for (const gone of [OTHER, "0.1.12", "2026-12-10", "Manualyst-0.1.12-arm64.dmg", "waiting for approval, 2 approved"]) assert.ok(!html.includes(gone), `the page still holds ${gone}`);
      assert.equal(await text(page, "[data-admin-status]"), "Sign in with the owner's account to see this page.");
    } finally {
      await context.close();
    }
  });

  test("an answer that arrives after signing out is dropped: the owner's numbers are never drawn in a signed-out tab", async () => {
    let sent = 0;
    const slow = () =>
      new Promise((resolve) =>
        setTimeout(() => {
          sent++;
          resolve(answer(200, STATS));
        }, 1200),
      );
    const { context, open } = await session({ signedIn: true, api: service({ stats: [slow] }) });
    try {
      const { page } = await open();
      await state(page, "loading");
      assert.equal(await text(page, "[data-admin-status]"), "Reading the stats.");
      await page.click("[data-signout]");
      await state(page, "signedout");
      await page.waitForTimeout(1600);
      assert.equal(sent, 1, "the slow answer never came, so the test showed nothing");
      assert.equal(await page.getAttribute("[data-admin]", "data-admin-state"), "signedout");
      const d = await dataOf(page);
      assert.deepEqual([d.rows, d.statsShown], [0, false]);
    } finally {
      await context.close();
    }
  });

  test("a session the service no longer takes returns to the sign-in step; a limit says so with Try again and keeps the session", async () => {
    const over = await session({ signedIn: true, api: service({ stats: [errorAnswer("unauthorized")] }) });
    try {
      const { page } = await over.open();
      await state(page, "signedout");
      await page.waitForSelector('[data-step="email"]:not([hidden])');
      assert.equal(await text(page, "[data-signin-status]"), "Sign in again.");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("manualyst-session")), null);
    } finally {
      await over.context.close();
    }
    const limited = await session({ signedIn: true, api: service({ stats: [errorAnswer("rate_limited", { retryAfter: 120 }), answer(200, STATS)] }) });
    try {
      const { page } = await limited.open();
      await state(page, "error");
      assert.equal(await text(page, "[data-admin-status]"), "Too many tries. Try again in 2 minutes.");
      assert.equal((await dataOf(page)).statsShown, false);
      assert.notEqual(await page.evaluate(() => sessionStorage.getItem("manualyst-session")), null);
      await page.click("[data-admin-retry]");
      await state(page, "ready");
      assert.equal(calls(limited.net, "/admin/stats").length, 2);
    } finally {
      await limited.context.close();
    }
  });

  test("an owner who loses the place while the page is open: a lookup's 403 clears the page", async () => {
    const { context, open } = await session({ signedIn: true, api: service({ activity: [errorAnswer("forbidden")] }) });
    try {
      const { page } = await open();
      await state(page, "ready");
      await lookUp(page, OTHER);
      await state(page, "refused");
      assert.equal(await text(page, "[data-admin-status]"), "This page is for the site's owner.");
      const d = await dataOf(page);
      assert.deepEqual([d.rows, d.activity, d.statsShown], [0, 0, false]);
    } finally {
      await context.close();
    }
  });

  test("an answer that is not the service's shape is never half drawn", async () => {
    const { context, open } = await session({ signedIn: true, api: service({ stats: [answer(200, { ...STATS, daily: [{ day: "<b>x</b>", signups: 1, signins: 1, downloads: 1 }] })] }) });
    try {
      const { page } = await open();
      await state(page, "error");
      assert.equal(await text(page, "[data-admin-status]"), "Something went wrong.");
      assert.equal((await dataOf(page)).rows, 0);
    } finally {
      await context.close();
    }
  });

  test("without JavaScript it says that the page needs it, and shows no form", async () => {
    const { context, net, open } = await session({ javaScriptEnabled: false });
    try {
      const { page } = await open();
      assert.match(await page.textContent("[data-admin] noscript"), /This page needs JavaScript, to sign in\./);
      assert.equal(await page.isVisible("[data-admin-status]"), false);
      assert.equal(await page.isVisible("#signin-email"), false);
      assert.equal(await page.isVisible("[data-admin-lookup]"), false);
      assert.deepEqual(net.calls, []);
    } finally {
      await context.close();
    }
  });

  test("axe finds nothing signed out, refused and with the stats and a lookup shown, at 320, 390 and 1440 px, light and dark, and nothing scrolls sideways", async () => {
    const problems = [];
    const variants = [
      { name: "signed out", opts: {}, until: "signedout" },
      { name: "refused", opts: { signedIn: true, api: () => service({ stats: [errorAnswer("forbidden")] }) }, until: "refused" },
      { name: "ready", opts: { signedIn: true }, until: "ready", lookup: true },
    ];
    for (const colorScheme of ["light", "dark"])
      for (const width of [320, 390, 1440])
        for (const v of variants) {
          const { context, open } = await session({ ...v.opts, ...(v.opts.api ? { api: v.opts.api() } : {}), width, colorScheme });
          try {
            const { page } = await open();
            await state(page, v.until);
            if (v.until === "signedout") await page.waitForSelector("[data-stand-in-check]");
            if (v.lookup) {
              await lookUp(page, OTHER);
              await page.waitForSelector("[data-admin-account]");
            }
            // Evaluated, not added as a tag: the page's policy refuses an inline script, as it should.
            await page.evaluate(AXE);
            const found = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`));
            problems.push(...found.map((p) => `${colorScheme} ${width} ${v.name}: ${p}`));
            // Nothing sticks out sideways on a phone: the tables and a long file name fit.
            // In the system's font, then in a wide one: these pages load no web font, and Linux and Android
            // visitors get a wider face than a Mac's (#206).
            for (const font of ["", WIDE_FONT]) {
              if (font) await page.evaluate((f) => document.documentElement.style.setProperty("--font-sans", f), font);
              const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
              if (extra > 0) problems.push(`${colorScheme} ${width} ${v.name}${font && ", wide font"}: the page scrolls sideways by ${extra} px`);
            }
          } finally {
            await context.close();
          }
        }
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
  });
});
