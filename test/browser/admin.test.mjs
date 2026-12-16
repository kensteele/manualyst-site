// admin.test.mjs: the owner's page (/admin, app issue #203) in Chrome, served with vercel.json's headers
// (test/lib/vercel-serve.mjs) so it runs under its real policy, against a stand-in for the service and for
// Turnstile's script inside the browser (test/lib/share.mjs). Signed out: the sign-in step and no data, and
// the service is asked nothing. The owner: the stats as the Worker answers them, and one address's sign-ins
// and downloads, with nothing of the session and no address in the markup's attributes, the page's address or
// storage. Anyone else: the service's 403 becomes one sentence and no data. Signing out takes every number
// off the page, and an answer that arrives after it is dropped. The accounts list (#208): each account with the
// button the service names, a change asked once more before it is made, a new code when the service wants one,
// what is said about each outcome, where the focus goes, and nothing left after signing out. The answers'
// shape is the Worker's (workers/api/src/stats.mjs and admin-accounts.mjs; their tests pin it there).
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
  totals: { signups: 1, signins: { total: 4, site: 2, app: 1, other: 1 }, downloads: { total: 2, site: 1, app: 1, other: 0 }, publicDownloads: { total: 3, site: 1, app: 1, other: 1 } },
  daily: Array.from({ length: 30 }, (_, i) => ({ day: day(i), signups: i === 0 ? 1 : 0, signins: i < 2 ? 2 : 0, downloads: i === 0 ? 2 : 0, publicDownloads: i === 0 ? 1 : i === 1 ? 2 : 0 })),
  versions: [{ version: "0.1.12", downloads: 2, accounts: 1, publicDownloads: 3 }, { version: "0.1.11", downloads: 1, accounts: 1, publicDownloads: 0 }],
};
/** The same from a service of before the public downloads, which does not name them. */
const OLDER = structuredClone(STATS);
for (const o of [OLDER.totals, ...OLDER.daily, ...OLDER.versions]) delete o.publicDownloads;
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

/** The list as the Worker answers it: one account waiting, one paused, the owner's own, one banned, one approved. */
const PAUSED = "paused@example.com";
const LONG = `${"a-very-long-name-that-has-no-place-to-break".repeat(2).slice(0, 64)}@a-long-host-name.example.com`;
const account = (id, email, status, change, over = {}) => ({ id, email, status, createdAt: "2026-12-09T08:00:00Z", lastSignin: "2026-12-10T11:59:30Z", downloads: 3, liveLinks: 2, change, ...over });
const ACCOUNTS = [
  account("id-waiting", OTHER, "pending", "approve", { lastSignin: null, downloads: 0, liveLinks: 1 }),
  account("id-paused", PAUSED, "suspended", "unsuspend"),
  account("id-owner", EMAIL, "approved", null),
  account("id-banned", "banned@example.com", "banned", null),
  account("id-long", LONG, "approved", "suspend"),
];
/** What a new code buys: another session for the same account. */
const FRESH = { accessToken: "fresh-access-token-for-the-test", refreshToken: "fresh-refresh-token-for-the-test", expiresAt: SESSION.expiresAt };
const TOO_OLD = answer(403, { error: "code_too_old", message: "Enter a new code to change an account." });
/** The Worker's answer to a change that was made, for an account of the list. */
const made = (id, status, change, notice = "sent") => answer(200, { changed: true, notice, account: { ...ACCOUNTS.find((a) => a.id === id), status, change } });

/**
 * A stand-in for the service: sign-in with one address and code, the account, the admin reads and the
 * changes. `stats`, `activity`, `list` and `change` are lists of answers used in order (the last one
 * repeats); a function is called, with the request, for its answer. `verified` is the session a code buys.
 */
function service({ stats = [answer(200, STATS)], activity = [answer(200, ACTIVITY)], list = [answer(200, { accounts: ACCOUNTS, more: false })], change = [errorAnswer("server_error")], verified = [answer(200, { session: SESSION, account: ACCOUNT })] } = {}) {
  let request;
  const next = (list) => {
    const a = list.length > 1 ? list.shift() : list[0];
    return typeof a === "function" ? a(request) : a;
  };
  const signedIn = (c) => [SESSION, FRESH].some((s) => c.headers.authorization === `Bearer ${s.accessToken}`);
  return (c) => {
    request = c;
    const body = c.body ? JSON.parse(c.body) : null;
    if (c.method === "POST" && c.path === "/auth/code") return answer(202, { sent: true });
    if (c.method === "POST" && c.path === "/auth/verify") return body.email === EMAIL && body.code === CODE ? next(verified) : errorAnswer("code_invalid");
    if (c.method === "POST" && c.path === "/auth/refresh") return errorAnswer("unauthorized");
    if (c.method === "POST" && c.path === "/auth/logout") return { status: 204, body: "" };
    if (c.method === "GET" && c.path === "/account") return signedIn(c) ? answer(200, ACCOUNT) : errorAnswer("unauthorized");
    if (c.method === "GET" && c.path === "/admin/stats") return signedIn(c) ? next(stats) : errorAnswer("unauthorized");
    if (c.method === "GET" && c.path === "/admin/activity") return signedIn(c) ? next(activity) : errorAnswer("unauthorized");
    if (c.method === "GET" && c.path === "/admin/accounts") return signedIn(c) ? next(list) : errorAnswer("unauthorized");
    if (c.method === "POST" && c.path.startsWith("/admin/accounts/")) return signedIn(c) ? next(change) : errorAnswer("unauthorized");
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
/** The rows of one of the two tables, its headings first, without the soft hyphens that let them fit a phone. */
const tableOf = (page, name) => page.evaluate((n) => [...document.querySelectorAll(`[data-admin-${n}] tr`)].map((tr) => [...tr.children].map((c) => c.textContent.replaceAll("\u00ad", ""))), name);
const lookUp = async (page, address) => {
  await page.fill("#admin-email", address);
  await page.click('[data-admin-lookup] button[type="submit"]');
};

/** A row of the list by its place, so no test leans on an id or an address in the markup (there is none). */
const row = (id) => `[data-admin-list] > li:nth-child(${ACCOUNTS.findIndex((a) => a.id === id) + 1})`;
const said = (id) => `${row(id)} > [role="status"]`;
const saying = (page, sel, words) => page.waitForFunction(([s, w]) => document.querySelector(s)?.textContent === w, [sel, words]);
const focused = (page) => page.evaluate(() => document.activeElement?.textContent.trim());
const changes = (net) => net.calls.filter((c) => c.method === "POST" && c.path.startsWith("/admin/accounts/"));
/** The owner's page with the list drawn. */
async function withList(opts, sessionOpts = {}) {
  const s = await session({ signedIn: true, api: service(opts), ...sessionOpts });
  const opened = await s.open();
  await state(opened.page, "ready");
  await opened.page.waitForSelector(row("id-waiting"));
  return { ...s, ...opened };
}

describe("the accounts list", () => {
  test("each account with its line and the one button the service names, waiting first; no address in an attribute", async () => {
    const { context, net, page, errors } = await withList({ list: [answer(200, { accounts: ACCOUNTS, more: true }), answer(200, { accounts: [], more: false })] });
    try {
      const drawn = await page.evaluate(() => [...document.querySelectorAll("[data-admin-list] > li")].map((li) => ({ lines: [...li.querySelectorAll("div > p")].map((p) => p.textContent), buttons: [...li.querySelectorAll("button")].map((b) => b.textContent) })));
      assert.deepEqual(drawn, [
        { lines: [OTHER, "Waiting for approval. Signed up 2026-12-09. No sign-in on record. 0 downloads, 1 live link."], buttons: [`Approve ${OTHER}`] },
        { lines: [PAUSED, "Paused. Signed up 2026-12-09. Last sign-in 2026-12-10 11:59 UTC. 3 downloads, 2 live links."], buttons: [`Resume ${PAUSED}`] },
        { lines: [EMAIL, "Approved. Signed up 2026-12-09. Last sign-in 2026-12-10 11:59 UTC. 3 downloads, 2 live links."], buttons: [] },
        { lines: ["banned@example.com", "Banned. Signed up 2026-12-09. Last sign-in 2026-12-10 11:59 UTC. 3 downloads, 2 live links."], buttons: [] },
        { lines: [LONG, "Approved. Signed up 2026-12-09. Last sign-in 2026-12-10 11:59 UTC. 3 downloads, 2 live links."], buttons: [`Pause ${LONG}`] },
      ]);
      // To a screen reader each button says whose it is.
      assert.equal(await page.getByRole("button", { name: `Approve ${OTHER}`, exact: true }).count(), 1);
      assert.equal(await page.isVisible("[data-admin-list-more]"), true);
      const attributes = await page.evaluate(() => [...document.querySelectorAll("*")].flatMap((el) => [...el.attributes].map((a) => a.value)).join("\n"));
      for (const secret of [OTHER, PAUSED, "id-waiting", SESSION.accessToken]) assert.ok(!attributes.includes(secret), `an attribute holds ${secret}`);
      assert.equal(page.url(), site.url + "/admin");
      assert.deepEqual(changes(net), []);
      // Read again: what the service says now, here that there is nobody.
      await page.click("[data-admin-list-again]");
      await saying(page, "[data-admin-list-status]", "No account yet.");
      assert.equal(await page.evaluate(() => document.querySelectorAll("[data-admin-list] > li").length), 0);
      assert.equal(await page.isVisible("[data-admin-list-more]"), false);
      assert.equal(calls(net, "/admin/accounts").length, 2);
      assert.deepEqual(net.external, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  test("with the keyboard alone: the button asks once more and changes nothing, Cancel goes back, Yes makes it, and the row, the count and the focus follow", async () => {
    const { context, net, page, errors } = await withList({ change: [made("id-waiting", "approved", "suspend")] });
    try {
      const act = page.getByRole("button", { name: `Approve ${OTHER}`, exact: true });
      await act.focus();
      await page.keyboard.press("Enter");
      assert.equal(await text(page, "#admin-ask"), `Approve ${OTHER}? The account can then make private links. The person gets an email that says so.`);
      // The question is the group's name, and the focus is on the answer that changes nothing.
      assert.equal(await page.getByRole("group", { name: `Approve ${OTHER}?` }).count(), 1);
      assert.equal(await focused(page), "Cancel");
      await page.keyboard.press("Enter");
      assert.equal(await page.locator("[data-admin-ask]").count(), 0);
      assert.equal(await focused(page), `Approve ${OTHER}`);
      assert.deepEqual(changes(net), []);
      await page.keyboard.press("Enter");
      await page.keyboard.press("Shift+Tab");
      assert.equal(await focused(page), "Yes, approve");
      await page.keyboard.press("Enter");
      await saying(page, said("id-waiting"), `${OTHER} is approved now. The email was sent.`);
      // One request, by the account's id, with the session's token and nothing in a body.
      assert.deepEqual(changes(net).map((c) => [c.path, c.query, c.body, c.headers.authorization]), [["/admin/accounts/id-waiting/approve", "", null, `Bearer ${SESSION.accessToken}`]]);
      assert.equal(await page.textContent(`${row("id-waiting")} .small`), "Approved. Signed up 2026-12-09. No sign-in on record. 0 downloads, 1 live link.");
      assert.equal(await focused(page), `Pause ${OTHER}`);
      assert.equal(await text(page, "[data-admin-accounts]"), "3 accounts: 0 waiting for approval, 3 approved, 0 paused, 0 banned.");
      // The other rows are as they were, their buttons included.
      assert.equal(await page.isEnabled(`${row("id-paused")} button`), true);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  test("one question at a time, and a row's question is about that row", async () => {
    const { context, net, page } = await withList({ change: [made("id-paused", "approved", "suspend")] });
    try {
      await page.click(`${row("id-long")} button`);
      assert.match(await text(page, "#admin-ask"), /^Pause .*make no new links until you resume it; the links it made keep working\. The person gets an email that says so\.$/);
      await page.click(`${row("id-paused")} button`);
      assert.equal(await page.locator("[data-admin-ask]").count(), 1);
      assert.ok((await text(page, "#admin-ask")).startsWith(`Resume ${PAUSED}?`));
      assert.equal(await page.textContent(`${row("id-long")} button`), `Pause ${LONG}`);
      await page.click("[data-admin-ask] .go");
      await saying(page, said("id-paused"), `${PAUSED} is approved now. The email was sent.`);
      assert.deepEqual(changes(net).map((c) => c.path), ["/admin/accounts/id-paused/unsuspend"]);
    } finally {
      await context.close();
    }
  });

  test("a code that is too old: a new one is asked for here, it buys a new session, and the change is shown again before it is made", async () => {
    const { context, net, page } = await withList({
      change: [(c) => (c.headers.authorization === `Bearer ${FRESH.accessToken}` ? made("id-waiting", "approved", "suspend") : TOO_OLD)],
      verified: [answer(200, { session: FRESH, account: ACCOUNT })],
    });
    try {
      await page.click(`${row("id-waiting")} button`);
      await page.click("[data-admin-ask] .go");
      await page.waitForSelector("[data-admin-code]:not([hidden])");
      assert.equal(await text(page, "[data-admin-code-why]"), `To approve ${OTHER}, enter a new code. The last one is more than ten minutes old.`);
      assert.equal(await focused(page), "Email me a code");
      assert.equal(await page.isVisible("#admin-code"), false);
      assert.equal(await page.locator("[data-admin-ask]").count(), 0);
      // The check is a widget of its own, for the same action as signing in.
      await page.waitForSelector("[data-admin-code] [data-stand-in-check]");
      assert.deepEqual((await page.evaluate(() => window.__turnstile.renders)).map((r) => r.action), ["signin", "signin"]);
      await page.waitForFunction(() => window.__turnstile.tokens >= 2);
      await page.click("[data-admin-code-send]");
      await saying(page, "[data-admin-code-status]", `We sent a 6-digit code to ${EMAIL}.`);
      const asked = calls(net, "/auth/code").map((c) => JSON.parse(c.body));
      assert.deepEqual(asked.map((b) => [b.email, typeof b.captchaToken, b.captchaToken.length > 0]), [[EMAIL, "string", true]]);
      assert.equal(await page.evaluate(() => document.activeElement.id), "admin-code");
      // Not six digits, then a wrong code: said, and nothing else happens.
      await page.fill("#admin-code", "12 34");
      await page.keyboard.press("Enter");
      assert.equal(await text(page, "[data-admin-code-status]"), "Enter the 6 digits of the code.");
      await page.fill("#admin-code", "000000");
      await page.keyboard.press("Enter");
      await saying(page, "[data-admin-code-status]", "That code is wrong or has expired.");
      assert.equal(changes(net).length, 1);
      await page.fill("#admin-code", CODE);
      await page.keyboard.press("Enter");
      await page.waitForSelector("[data-admin-ask]");
      // The new session took the old one's place in the tab, and the old one was ended at the service.
      assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem("manualyst-session"))), FRESH);
      assert.deepEqual(calls(net, "/auth/logout").map((c) => c.headers.authorization), [`Bearer ${SESSION.accessToken}`]);
      // The code alone makes no change: the question is there again, and the code is gone from the page.
      assert.equal(changes(net).length, 1);
      assert.equal(await text(page, said("id-waiting")), "The new code was accepted. The change is not made yet: confirm it.");
      assert.ok((await text(page, "#admin-ask")).startsWith(`Approve ${OTHER}?`));
      assert.equal(await page.isVisible("[data-admin-code]"), false);
      assert.equal(await page.inputValue("#admin-code"), "");
      await page.click("[data-admin-ask] .go");
      await saying(page, said("id-waiting"), `${OTHER} is approved now. The email was sent.`);
      assert.deepEqual(changes(net).map((c) => c.headers.authorization), [`Bearer ${SESSION.accessToken}`, `Bearer ${FRESH.accessToken}`]);
      // Still signed in as the owner, and signing out ends the new session.
      assert.equal(await text(page, "[data-account-line]"), `Signed in as ${EMAIL}.`);
      await page.click("[data-signout]");
      await state(page, "signedout");
      assert.equal(calls(net, "/auth/logout").at(-1).headers.authorization, `Bearer ${FRESH.accessToken}`);
    } finally {
      await context.close();
    }
  });

  test("the new code can be given up: the panel goes, the button is back, and the change is forgotten", async () => {
    const { context, net, page } = await withList({ change: [TOO_OLD] });
    try {
      await page.click(`${row("id-waiting")} button`);
      await page.click("[data-admin-ask] .go");
      await page.waitForSelector("[data-admin-code]:not([hidden])");
      await page.click("[data-admin-code-cancel]");
      assert.equal(await page.isVisible("[data-admin-code]"), false);
      assert.equal(await text(page, "[data-admin-code-why]"), "");
      assert.equal(await focused(page), `Approve ${OTHER}`);
      assert.equal(changes(net).length, 1);
      assert.deepEqual(calls(net, "/auth/code"), []);
    } finally {
      await context.close();
    }
  });

  test("every other outcome is said as it is: the email not sent, someone else was first, no mail key, gone, and no answer at all", async () => {
    const unsure = "The service did not say whether this was done. Read the list again to see. If it was done, the email may not have been sent: the admin script's notice command can send it.";
    const overtaken = answer(200, { changed: false, notice: "none", account: { ...ACCOUNTS[0], status: "suspended", change: "unsuspend" } });
    const cases = [
      [made("id-waiting", "approved", "suspend", "failed"), `${OTHER} is approved now, but the email was not sent. The admin script's notice command can send it.`, `Pause ${OTHER}`],
      [made("id-waiting", "approved", "suspend", "unknown"), `${OTHER} is approved now. The mail service did not answer in time, so the email may not have arrived. If it did not, the admin script's notice command can send it.`, `Pause ${OTHER}`],
      [overtaken, `Nothing was changed: ${OTHER} is paused now.`, `Resume ${OTHER}`],
      [answer(503, { error: "mail_not_set", message: "x" }), "Nothing was changed: the service has no key for sending email, so the person could not be told. Set RESEND_API_KEY for the service, or use the admin script.", `Approve ${OTHER}`],
      [answer(403, { error: "protected_account", message: "x" }), "Nothing was changed: the owner's account cannot be paused here.", `Approve ${OTHER}`],
      [errorAnswer("rate_limited", { retryAfter: 120 }), "Nothing was changed. Too many tries. Try again in 2 minutes.", `Approve ${OTHER}`],
      [errorAnswer("gone"), "That account no longer exists. Nothing was changed.", null],
      [errorAnswer("server_error"), unsure, `Approve ${OTHER}`],
      [{ abort: true }, unsure, `Approve ${OTHER}`],
      // An answer about another account, or of no known shape, is not read as a success.
      [made("id-paused", "approved", "suspend"), unsure, `Approve ${OTHER}`],
    ];
    for (const [reply, words, button] of cases) {
      const { context, net, page } = await withList({ change: [reply] });
      try {
        await page.click(`${row("id-waiting")} button`);
        await page.click("[data-admin-ask] .go");
        await saying(page, said("id-waiting"), words);
        assert.deepEqual(await page.evaluate((s) => [...document.querySelectorAll(`${s} button`)].map((b) => b.textContent), row("id-waiting")), button ? [button] : [], words);
        // The focus is on the row's button, or on the row when it has none.
        assert.equal(await page.evaluate((s) => document.querySelector(s).contains(document.activeElement), row("id-waiting")), true, words);
        assert.equal(await page.isEnabled("[data-admin-list-again]"), true);
        assert.equal(changes(net).length, 1);
      } finally {
        await context.close();
      }
    }
  });

  test("signing out takes the list, an open question and the code step off the page, and a change that is answered after it draws nothing", async () => {
    let release;
    const slow = () => new Promise((resolve) => (release = () => resolve(made("id-waiting", "approved", "suspend"))));
    const late = await withList({ change: [slow] });
    try {
      const { page } = late;
      await page.click(`${row("id-waiting")} button`);
      await page.click("[data-admin-ask] .go");
      await saying(page, said("id-waiting"), "Working on it.");
      // While the service works nothing else in the list can be pressed.
      assert.equal(await page.isEnabled(`${row("id-paused")} button`), false);
      assert.equal(await page.isEnabled("[data-admin-list-again]"), false);
      await page.click("[data-signout]");
      await state(page, "signedout");
      const html = await page.content();
      for (const gone of [OTHER, PAUSED, LONG, "banned@example.com", "Working on it."]) assert.ok(!html.includes(gone), `the page still holds ${gone}`);
      assert.equal(await page.evaluate(() => document.querySelector("[data-admin-list]").childElementCount), 0);
      // Signed in again in the same tab, with the stats and the list read anew: the old answer is not for them.
      await signIn(page);
      await page.waitForSelector(row("id-waiting"));
      const answered = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/admin/accounts/id-waiting/approve"));
      release();
      await (await answered).finished();
      await page.waitForTimeout(300);
      assert.equal(await text(page, "[data-admin-accounts]"), "3 accounts: 1 waiting for approval, 2 approved, 0 paused, 0 banned.");
      assert.ok(!(await page.content()).includes("is approved now"));
      assert.equal(await page.textContent(`${row("id-waiting")} button`), `Approve ${OTHER}`);
    } finally {
      await late.context.close();
    }
    const asked = await withList({ change: [TOO_OLD] });
    try {
      const { page } = asked;
      await page.click(`${row("id-waiting")} button`);
      await page.click("[data-admin-ask] .go");
      await page.waitForFunction(() => window.__turnstile.tokens >= 2);
      await page.click("[data-admin-code-send]");
      await page.waitForSelector("#admin-code");
      await page.fill("#admin-code", "123");
      await page.click("[data-signout]");
      await state(page, "signedout");
      assert.ok(!(await page.content()).includes(OTHER), "the code step still names the account");
      assert.equal(await page.inputValue("#admin-code"), "");
      assert.equal(await page.evaluate(() => document.querySelector("[data-admin-code]").hidden), true);
    } finally {
      await asked.context.close();
    }
  });

  test("a page the browser kept and shows again (Back) after a sign-out elsewhere: the list goes at once, and the page starts over, signed out", async () => {
    const { context, net, page } = await withList();
    try {
      await lookUp(page, OTHER);
      await page.waitForSelector("[data-admin-account]");
      // Playwright starts Chrome without its back/forward cache, so the event a kept page gets is sent by hand.
      // Nothing can be read after the reload it causes, so the page is read in the same turn as the event.
      const reloaded = page.waitForEvent("load");
      const left = await page.evaluate(() => {
        sessionStorage.removeItem("manualyst-session");
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
        return document.querySelector("[data-admin]").textContent;
      });
      for (const gone of [OTHER, PAUSED, LONG, "banned@example.com"]) assert.ok(!left.includes(gone), `the page still shows ${gone}`);
      await reloaded;
      await state(page, "signedout");
      assert.ok(!(await page.content()).includes(PAUSED));
      // Signed out, so the new start asked the service for nothing.
      assert.equal(calls(net, "/admin/accounts").length, 1);
      assert.equal(calls(net, "/admin/stats").length, 1);
    } finally {
      await context.close();
    }
  });

  test("a new code whose answer comes after signing out does not sign the tab in again, and its session is ended", async () => {
    let release;
    const { context, net, page } = await withList({ change: [TOO_OLD], verified: [() => new Promise((resolve) => (release = () => resolve(answer(200, { session: FRESH, account: ACCOUNT }))))] });
    try {
      await page.click(`${row("id-waiting")} button`);
      await page.click("[data-admin-ask] .go");
      await page.waitForFunction(() => window.__turnstile.tokens >= 2);
      await page.click("[data-admin-code-send]");
      await page.waitForSelector("#admin-code");
      await page.fill("#admin-code", CODE);
      await page.keyboard.press("Enter");
      await saying(page, "[data-admin-code-status]", "Checking the code.");
      await page.click("[data-signout]");
      await state(page, "signedout");
      release();
      await page.waitForFunction(() => !document.querySelector("[data-admin-code-send]").disabled);
      assert.equal(await page.evaluate(() => sessionStorage.getItem("manualyst-session")), null);
      assert.deepEqual(calls(net, "/auth/logout").map((c) => c.headers.authorization), [`Bearer ${SESSION.accessToken}`, `Bearer ${FRESH.accessToken}`]);
    } finally {
      await context.close();
    }
  });

  test("the 403 to anyone who is not the owner clears the page, from the list and from a change; a session that is over returns to signing in", async () => {
    for (const [opts, want] of [[{ list: [errorAnswer("forbidden")] }, "refused"], [{ change: [errorAnswer("forbidden")] }, "refused"], [{ change: [errorAnswer("unauthorized")] }, "signedout"]]) {
      const { context, open } = await session({ signedIn: true, api: service(opts) });
      try {
        const { page } = await open();
        if (opts.change) {
          await page.waitForSelector(row("id-waiting"));
          await page.click(`${row("id-waiting")} button`);
          await page.click("[data-admin-ask] .go");
        }
        await state(page, want);
        const d = await dataOf(page);
        assert.deepEqual([d.rows, d.statsShown], [0, false]);
        assert.ok(!(await page.content()).includes(OTHER));
      } finally {
        await context.close();
      }
    }
  });

  test("a list that cannot be read is said, leaves the stats, and can be read again; a wrong shape draws nothing, and an address is text", async () => {
    const { context, page } = await (async () => {
      const s = await session({ signedIn: true, api: service({ list: [errorAnswer("server_error"), answer(200, { accounts: [{ ...ACCOUNTS[0], change: "ban" }], more: false }), answer(200, { accounts: [{ ...ACCOUNTS[0], email: "<img src=x onerror=window.__ran=1>@example.com" }], more: false })] }) });
      return { ...s, ...(await s.open()) };
    })();
    try {
      await state(page, "ready");
      await saying(page, "[data-admin-list-status]", "Something went wrong.");
      assert.equal((await dataOf(page)).statsShown, true);
      await page.click("[data-admin-list-again]");
      await page.waitForFunction(() => document.querySelector("[data-admin-list-status]").textContent === "Something went wrong.");
      assert.equal(await page.evaluate(() => document.querySelector("[data-admin-list]").childElementCount), 0);
      await page.click("[data-admin-list-again]");
      await page.waitForSelector(row("id-waiting"));
      await page.click(`${row("id-waiting")} button`);
      assert.equal(await page.evaluate(() => document.querySelectorAll("[data-admin] img").length), 0);
      assert.equal(await page.evaluate(() => window.__ran), undefined);
    } finally {
      await context.close();
    }
  });
});

describe("the owner's page", () => {
  test("signed out: the sign-in step and no data, under the policy of /signin, and the service is asked nothing", async () => {
    const { context, net, open } = await session();
    try {
      const { page, res, errors } = await open();
      assert.equal(res.status(), 200);
      assert.equal(res.headers()["content-security-policy"], "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src https://api.manualyst.com; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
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
      assert.equal(await text(page, "[data-admin-totals]"), "In the last 30 days: 1 sign-up, sign-ins 4 (2 from the site, 1 from the app, 1 other), downloads without an account 3 (1 from the site, 1 from the app, 1 other), with one 2 (1 from the site, 1 from the app, 0 other).");
      // Each number under its own heading.
      const daily = await tableOf(page, "daily");
      assert.deepEqual(daily[0], ["Day", "Sign-ups", "Sign-ins", "Downloads, no account", "Downloads, signed in"]);
      assert.equal(daily.length, 31);
      assert.deepEqual(daily.slice(1, 4), [["2026-12-10", "1", "2", "1", "2"], ["2026-12-09", "0", "2", "2", "0"], ["2026-12-08", "0", "0", "0", "0"]]);
      assert.deepEqual(daily[30], ["2026-11-11", "0", "0", "0", "0"]);
      assert.deepEqual(await tableOf(page, "versions"), [["Version", "Downloads, no account", "Downloads, signed in", "Accounts"], ["0.1.12", "3", "2", "1"], ["0.1.11", "0", "1", "1"]]);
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

  test("a service that does not name the downloads without an account yet: they are shown as 0, and the rest as it is", async () => {
    const { context, open } = await session({ signedIn: true, api: service({ stats: [answer(200, OLDER)] }) });
    try {
      const { page, errors } = await open();
      await state(page, "ready");
      assert.ok((await text(page, "[data-admin-totals]")).endsWith("downloads without an account 0 (0 from the site, 0 from the app, 0 other), with one 2 (1 from the site, 1 from the app, 0 other)."));
      assert.deepEqual((await tableOf(page, "daily")).slice(1, 3), [["2026-12-10", "1", "2", "0", "2"], ["2026-12-09", "0", "2", "0", "0"]]);
      assert.deepEqual((await tableOf(page, "versions")).slice(1), [["0.1.12", "0", "2", "1"], ["0.1.11", "0", "1", "1"]]);
      assert.deepEqual(errors, []);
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

  test("axe finds nothing signed out, refused, with the stats, the accounts and a lookup shown, with a change being asked and with a new code being asked for, at 320, 390 and 1440 px, light and dark, and nothing scrolls sideways", { timeout: 240_000 }, async () => {
    const problems = [];
    // The longest address, with its question open and after an outcome is said; then the same change wanting a code.
    const askLong = async (page) => {
      await page.click(`${row("id-long")} button`);
      await page.waitForSelector("[data-admin-ask]");
    };
    const variants = [
      { name: "signed out", opts: {}, until: "signedout" },
      { name: "refused", opts: { signedIn: true, api: () => service({ stats: [errorAnswer("forbidden")] }) }, until: "refused" },
      { name: "ready", opts: { signedIn: true }, until: "ready", lookup: true },
      {
        name: "a change asked",
        opts: { signedIn: true, api: () => service({ change: [made("id-waiting", "approved", "suspend", "failed")] }) },
        until: "ready",
        then: async (page) => {
          await page.click(`${row("id-waiting")} button`);
          await page.click("[data-admin-ask] .go");
          await page.waitForFunction((w) => document.querySelector(w)?.textContent.includes("is approved now"), `${row("id-waiting")} [role="status"]`);
          await askLong(page);
        },
      },
      {
        name: "a new code asked",
        opts: { signedIn: true, api: () => service({ change: [TOO_OLD] }) },
        until: "ready",
        then: async (page) => {
          await askLong(page);
          await page.click("[data-admin-ask] .go");
          await page.waitForFunction(() => window.__turnstile.tokens >= 2);
          await page.click("[data-admin-code-send]");
          await page.waitForSelector("[data-admin-code-entry]:not([hidden])");
          // The real widget is 300 px wide and the stand-in is not: this step must have the width signing in has.
          const [here, main] = await page.evaluate(() => [document.querySelector("[data-admin-code-check]").clientWidth, document.querySelector("[data-signin]").clientWidth]);
          assert.equal(here, main);
        },
      },
    ];
    for (const colorScheme of ["light", "dark"])
      for (const width of [320, 390, 1440])
        for (const v of variants) {
          const { context, open } = await session({ ...v.opts, ...(v.opts.api ? { api: v.opts.api() } : {}), width, colorScheme });
          try {
            const { page } = await open();
            await state(page, v.until);
            if (v.until === "signedout") await page.waitForSelector("[data-stand-in-check]");
            if (v.until === "ready") await page.waitForSelector(row("id-long"));
            await v.then?.(page);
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
