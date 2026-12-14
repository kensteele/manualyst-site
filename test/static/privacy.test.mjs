// privacy.test.mjs: what the privacy page says about sign-ins, downloads and page visits (app issue #203),
// held to what the Worker really keeps. The sentences are pinned whole, and each fact in them is read from
// the Worker's own files in workers/api: the table of migration 0004 (a sign-in row is the account, the
// time and the client, with no column for anything else), the 12 months of src/stats.mjs, the three
// clients, that only a successful code check writes a row, and that an account's delete removes its rows.
// The sentences about page visits are held to public/analytics.js and to the pages that carry it. The
// sentence about a download's count is behind PUBLIC_DOWNLOADS=signin and pinned with that build
// (test/static/download.test.mjs). A reworded claim has to be checked again, so the words are pinned.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT } from "../lib/build.mjs";
import { fingerprinted, pages } from "../lib/site.mjs";
import { NEVER_COUNTED } from "../../public/analytics.js";
import { CLIENTS, KEEP_DAYS, KEEP_SECONDS } from "../../workers/api/src/stats.mjs";

const DIST = join(ROOT, "dist");
const WORKER = join(ROOT, "workers", "api");
const worker = (...p) => readFileSync(join(WORKER, ...p), "utf8");
const page = parse(readFileSync(join(DIST, "privacy", "index.html"), "utf8"));
const text = page.querySelector("main").text.replace(/\s+/g, " ");
const item = (name) => page.querySelector(`[data-privacy="${name}"]`)?.text.replace(/\s+/g, " ").trim();

const SIGNINS = "Each sign-in is noted: the account, the time, and which client it came from (this website, the Manualyst app, or neither). No IP address and nothing about your browser or device is kept with it, and renewing a sign-in that is already open is not noted. We keep this to see how many people use Manualyst. A sign-in's note is deleted after 12 months, and sooner when the account is deleted.";
const VISITS = "Page visits are counted by Cloudflare Web Analytics, without cookies and without keeping anything in your browser. A script from Cloudflare reports the page's address, the page that led to it, your browser's and system's versions and how fast the page loaded, so that we can see how many people visit and which pages they read. Cloudflare says it does not follow a person from one site to another. The viewer of a shared page is never counted, and neither are the Report and sign-in pages.";
// The same sentence in src/pages/privacy.astro, shown only once downloads need an account.
const DOWNLOADS = "Each link that is used is counted once: the account, the version, the file, the time, and which client fetched it (this website's download page, the app's updater, or neither). We keep this to see how many people download and update Manualyst. A count is deleted after 12 months, and sooner when the account is deleted.";

// What goes to Claude without a question being asked (app issue #207): the app's lib/derive.mjs (DeriveQueue, on by
// default) and lib/enrich.mjs (decideEnrich: the four steps, by themselves only for a small document), and the two
// switches by their names in the project's settings. The app is another repository, so these words are pinned here
// and checked against it by hand.
const IMPORT = "Some of this starts without a question. After an import, Claude reads parts of your documents to draft the project's questions and profile. For a small document it also describes the figures, translates pages that are not in English, names the speakers of a recording that has speaker labels and, if document graphs are set up, reads the pages for the project's graph. For a large document these four wait for your go, and two switches in the project's settings turn them off: Describe, translate and name speakers, and Build a document graph of new documents. These pages and figures go to Claude under the same account and terms.";
const IMPORT_SHORT = "Some of this starts without a question: after an import, Claude reads parts of your documents to draft the project's questions and profile, and for a small document it also describes figures, translates pages that are not in English, names a recording's speakers and reads pages for a document graph, if you use those. For a large document these wait for your go.";

describe("what starts without a question", () => {
  test("Privacy says it in these words, and the home page and How it works say the short form", () => {
    assert.equal(item("import"), IMPORT);
    assert.ok(page.querySelector('section[aria-labelledby="app-h"] [data-privacy="import"]'));
    for (const [file, where] of [["index.html", "main"], ["how-it-works/index.html", 'section[aria-labelledby="leaves-h"]']]) {
      const other = parse(readFileSync(join(DIST, file), "utf8"));
      assert.ok(other.querySelector(where).text.replace(/\s+/g, " ").includes(IMPORT_SHORT), file);
    }
  });
});

describe("a share's record, the mail and the forms", () => {
  test("the record goes after its page, never on the day the link was made, as the Worker's sweep does", () => {
    assert.ok(text.includes("The record is deleted soon after the encrypted page is, but never on the day the link was made, because links are counted per day."));
    assert.match(worker("src", "sweep.mjs"), /DELETE FROM shares WHERE bytes_deleted_at IS NOT NULL AND created_at < \?1"\)\.bind\(dayStart\(now\)\)/);
  });

  test("Google is named for the support address's mail", () => {
    assert.equal(item("mail"), "Google handles manualyst.com's mail, so it holds what you write to our support address and what we answer.");
  });

  test("every public page with a form is named", () => {
    assert.ok(text.includes("The only forms are the sign-in form, on the sign-in and Mac download pages, and the Report form for shared pages, described below."));
    // /admin has a sign-in too; nothing links to it, and the Turnstile sentence names it.
    assert.deepEqual(pages(DIST).filter((p) => p.root.querySelector("form")).map((p) => p.path).sort(), ["/admin", "/download/mac", "/report", "/signin"]);
  });
});

describe("what is kept of a sign-in", () => {
  test("the page says it in these words", () => {
    assert.equal(item("signins"), SIGNINS);
    // Among the things the sharing and sign-in service keeps, where the page's footer link leads.
    assert.ok(page.querySelector('section[aria-labelledby="sharing-h"] [data-privacy="signins"]'));
  });

  test("the Worker's table has the account, the time and the client, and no column for anything else", () => {
    const sql = worker("migrations", "0004_signins.sql");
    const columns = /CREATE TABLE signins \(([^;]*)\);/.exec(sql)[1].split(",\n").map((line) => line.trim().split(/\s+/)[0]);
    assert.deepEqual(columns, ["id", "account_id", "at", "client"]);
    // "which client it came from (this website, the Manualyst app, or neither)": the table takes these three words only.
    assert.match(sql, /client TEXT NOT NULL CHECK \(client IN \('site', 'app', 'other'\)\)/);
    assert.deepEqual([...CLIENTS], ["site", "app", "other"]);
    // The one statement that writes a row binds three values: nothing of the request is in it.
    const stats = worker("src", "stats.mjs");
    assert.match(stats, /INSERT INTO signins \(account_id, at, client\) SELECT \?1, \?2, \?3 /);
    for (const header of ["user-agent", "cf-connecting-ip", "x-forwarded-for", "accept-language"]) assert.ok(!stats.toLowerCase().includes(header), `stats.mjs reads ${header}`);
  });

  test("only a code that was right writes one: a renewal does not", () => {
    const index = worker("src", "index.mjs");
    assert.equal(index.split("recordSignin(").length - 1, 1, "one place writes a sign-in");
    const fn = (name) => index.slice(index.indexOf(`async function ${name}(`), index.indexOf("\n}\n", index.indexOf(`async function ${name}(`)));
    assert.ok(fn("authVerify").includes("recordSignin("));
    assert.ok(!fn("authRefresh").includes("signin"), "a refresh notes nothing");
    // The row is written after the code passed Supabase and the Worker's own check of the token.
    assert.ok(fn("authVerify").indexOf("recordSignin(") > fn("authVerify").indexOf("await accountFor("));
  });

  test("12 months is what the Worker's sweep keeps, for a sign-in and for a download", () => {
    assert.equal(KEEP_DAYS, 365);
    assert.equal(KEEP_SECONDS, 365 * 24 * 3600);
    const stats = worker("src", "stats.mjs");
    assert.match(stats, /DELETE FROM signins WHERE at <= \?1/);
    assert.match(stats, /DELETE FROM downloads WHERE at <= \?1/);
    // Every hour, as work of its own in the Cron Trigger, so a failed sweep of the shares cannot keep old rows.
    const index = worker("src", "index.mjs");
    assert.match(index.slice(index.indexOf("async scheduled(")), /ctx\.waitUntil\(Promise\.resolve\(\)\.then\(\(\) => sweepStats\(env\.DB, nowSeconds\(\)\)\)/);
    assert.ok(SIGNINS.includes("deleted after 12 months"));
    assert.ok(DOWNLOADS.includes("deleted after 12 months"));
  });

  test("sooner when the account is deleted: the Worker's delete and the admin's remove the rows of both kinds", () => {
    const accounts = worker("src", "accounts.mjs");
    const del = accounts.slice(accounts.indexOf("export async function deleteAccount("));
    assert.match(del, /DELETE FROM signins WHERE account_id = \?1/);
    assert.match(del, /DELETE FROM downloads WHERE account_id = \?1/);
    const admin = worker("scripts", "admin-core.mjs");
    const adminDelete = admin.slice(admin.indexOf("  async delete(io, parsed) {"), admin.indexOf("  async notice(io, parsed) {"));
    // Through the script's one helper for it, which a ban uses too.
    assert.match(adminDelete, /await dropSignins\(io, account\);/);
    assert.match(admin.slice(admin.indexOf("async function dropSignins("), admin.indexOf("/** The notices there are")), /DELETE FROM signins WHERE account_id = /);
    assert.match(adminDelete, /DELETE FROM downloads WHERE account_id = /);
    assert.ok(text.includes("That deletes the account row, every page it shared with its record, the notes of its sign-ins and downloads, and the sign-in record."));
  });
});

describe("what is counted for the limits", () => {
  test("the update check and the download page's read are counted per account, and Privacy's Limits says so", () => {
    assert.ok(text.includes("To count sign-in codes, code checks, sign-in renewals, uploads, reports, and the app's update checks and the download page's reads of the newest release, the service keeps a one-way hash of the email address, the IP address or the account being counted, never the value itself."));
    // The two routes every update check and every read of the download page go through, each counted by account.
    const releases = worker("src", "releases.mjs");
    for (const fn of ["latestRelease", "releaseFeed"]) {
      const body = releases.slice(releases.indexOf(`export async function ${fn}(`), releases.indexOf("\n}\n", releases.indexOf(`export async function ${fn}(`)));
      assert.match(body, /await hit\(env\.DB, "release", account\.id, RELEASE_CALLS_PER_HOUR, HOUR, now\);/, fn);
    }
  });
});

describe("what is kept of a download", () => {
  test("the sentence behind the switch is the one pinned with that build, and the Worker keeps what it lists", () => {
    const source = readFileSync(join(ROOT, "src", "pages", "privacy.astro"), "utf8");
    assert.ok(source.includes(DOWNLOADS), "src/pages/privacy.astro no longer has the sentence");
    assert.ok(readFileSync(join(ROOT, "test", "static", "download.test.mjs"), "utf8").includes(DOWNLOADS), "download.test.mjs pins another sentence");
    // "the account, the version, the file, the time, and which client": the row's columns, with the link's
    // expiry (what makes one link count once) and nothing else.
    const columns = /CREATE TABLE downloads \(([^;]*)\);/.exec(worker("migrations", "0001_init.sql"))[1].split(",\n").map((line) => line.trim().split(/\s+/)[0]);
    assert.deepEqual(columns, ["id", "account_id", "version", "file", "at"]);
    assert.match(worker("migrations", "0003_downloads.sql"), /ALTER TABLE downloads ADD COLUMN exp INTEGER;/);
    assert.match(worker("migrations", "0004_signins.sql"), /ALTER TABLE downloads ADD COLUMN client TEXT CHECK \(client IN \('site', 'app', 'other'\)\);/);
    assert.match(worker("src", "releases.mjs"), /INSERT OR IGNORE INTO downloads \(account_id, version, file, at, exp, client\) SELECT \?1, \?2, \?3, \?4, \?5, \?6 /);
  });
});

describe("how page visits are counted", () => {
  test("the page says it in these words, and no longer says there are no analytics", () => {
    assert.equal(item("visits"), VISITS);
    assert.ok(page.querySelector('section[aria-labelledby="site-h"] [data-privacy="visits"]'));
    assert.doesNotMatch(text, /no analytics/i);
    assert.ok(text.includes("No cookies, and no advertising scripts."));
    // Cloudflare is named among those who handle data, for this too.
    assert.ok(text.includes("provides Turnstile, and counts this website's page visits."));
  });

  test("never the viewer, Report or sign-in: none of them carries the loader, and the loader refuses their addresses", () => {
    const all = pages(DIST);
    for (const path of ["/s", "/report", "/signin"]) {
      assert.ok(!/analytics\.[\w.]*js/.test(all.find((p) => p.path === path).html), `${path} carries the loader`);
      assert.match(path, NEVER_COUNTED);
    }
    assert.match("/s/q7Xb2LmN9pRtVw3yZa1cEf", NEVER_COUNTED);
    // The page that says so is itself counted, as the sentence implies.
    assert.ok(all.find((p) => p.path === "/privacy").html.includes(`src="${fingerprinted(DIST, "site-analytics", ".js")}"`));
  });

  test("without cookies and without keeping anything in the browser: the site's own loader keeps nothing either", () => {
    const code = readFileSync(join(ROOT, "public", "analytics.js"), "utf8").replace(/^\s*\/\/.*$/gm, "");
    for (const banned of ["document.cookie", "localStorage", "sessionStorage", "indexedDB"]) assert.ok(!code.includes(banned), banned);
  });
});
