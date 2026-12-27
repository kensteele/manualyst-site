// privacy.test.mjs: what the privacy page says about sign-ins, downloads and page visits (app issue #203),
// held to what the Worker really keeps. The sentences are pinned whole, and each fact in them is read from
// the Worker's own files in workers/api: the table of migration 0004 (a sign-in row is the account, the
// time and the client, with no column for anything else), the 12 months of src/stats.mjs, the three
// clients, that only a successful code check writes a row, and that an account's delete removes its rows.
// The sentences about page visits are held to public/analytics.js and to the pages that carry it. The
// sentences about downloads are held to the Worker's two tables, column by column: one for a download without
// an account, one for a download as an account: an update of a copy at 0.1.11 to 0.1.15, and those made here while
// the download page asked for a sign-in. Their numbers are the Worker's constants, imported. A reworded claim has to be checked again, so the words are pinned.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT } from "../lib/build.mjs";
import { fingerprinted, pages } from "../lib/site.mjs";
import { NEVER_COUNTED } from "../../public/analytics.js";
import { LINK_SECONDS, PUBLIC_LINKS_PER_HOUR } from "../../workers/api/src/releases.mjs";
import { CLIENTS, KEEP_DAYS, KEEP_SECONDS } from "../../workers/api/src/stats.mjs";

const DIST = join(ROOT, "dist");
const WORKER = join(ROOT, "workers", "api");
const worker = (...p) => readFileSync(join(WORKER, ...p), "utf8");
const page = parse(readFileSync(join(DIST, "privacy", "index.html"), "utf8"));
const text = page.querySelector("main").text.replace(/\s+/g, " ");
/** One function of a Worker's file, from its name to its closing brace. */
const body = (source, name) => {
  const at = source.indexOf(`function ${name}(`);
  assert.ok(at >= 0, `no function ${name}`);
  return source.slice(at, source.indexOf("\n}\n", at));
};
const item = (name) => page.querySelector(`[data-privacy="${name}"]`)?.text.replace(/\s+/g, " ").trim();

const SIGNINS = "Each sign-in is noted: the account, the time, and which client it came from (this website, the Manualyst app, or neither). No IP address and nothing about your browser or device is kept with it, and renewing a sign-in that is already open is not noted. We keep this to see how many people use Manualyst. A sign-in's note is deleted after 12 months, and sooner when the account is deleted.";
const VISITS = "Page visits are counted by Cloudflare Web Analytics, without cookies and without keeping anything in your browser. A script from Cloudflare reports the page's address, the page that led to it, your browser's and system's versions and how fast the page loaded, so that we can see how many people visit and which pages they read. Cloudflare says it does not follow a person from one site to another. The viewer of a shared page is never counted, and neither are the Report and sign-in pages.";

// What goes to Claude without a question being asked (app issue #207): the app's lib/derive.mjs (DeriveQueue, on by
// default) and lib/enrich.mjs (decideEnrich: the four steps, by themselves only for a small document), and the two
// switches by their names in the project's settings. The app is another repository, so these words are pinned here
// and checked against it by hand.
const IMPORT = "Some of this starts without a question. After an import, Claude reads parts of your documents to draft the project's questions and profile. For a small document it also describes the figures, translates pages that are not in English, names the speakers of a recording that has speaker labels and, if document graphs are set up, reads the pages for the project's graph. For a large document these four wait for your go, and two switches in the project's settings turn them off: Describe, translate and name speakers, and Build a document graph of new documents. When a website you crawl has more pages than your limit, Claude gets their addresses and titles and picks among them. All of this goes to Claude under the same account and terms. Without Claude Code on your Mac, none of this runs. With it, this runs also when another model answers your questions, unless Claude Code is set to Never use it in Settings: Manualyst then does not start it for anything.";
const IMPORT_SHORT = "Some of this starts without a question, also when another model answers: after an import, Claude reads parts of your documents to draft the project's questions and profile, and for a small document it also describes figures, translates pages that are not in English, names a recording's speakers and reads pages for a document graph, if you use those. For a large document these wait for your go. Without Claude Code on your Mac, or with Never use it chosen for it in Settings, none of this runs.";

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
    assert.ok(text.includes("The only forms are the sign-in and Report forms of the sharing service, described below."));
    // /admin has a sign-in too; nothing links to it, and the Turnstile sentence names it.
    assert.deepEqual(pages(DIST).filter((p) => p.root.querySelector("form")).map((p) => p.path).sort(), ["/admin", "/report", "/signin"]);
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
  test("an update check of 0.1.11 to 0.1.15 is counted by its account and a download link by its IP address, one from 0.1.16 not at all, and Privacy says so", () => {
    assert.ok(text.includes("To count sign-in codes, code checks, sign-in renewals, uploads, reports, download links, and the update checks of the app at 0.1.11 to 0.1.15, the service keeps a hash of the email address, the IP address or the account being counted, with the time. A count is usually deleted within about two hours."));
    // "With the time": a row is the hash and the time, for the keyed hash of a download link too. And only "a hash":
    // all but the download link's are plain, and a plain hash of an IPv4 address is undone by trying every address.
    assert.deepEqual(columnsOf("rate_events"), ["key", "at"]);
    assert.match(body(worker("src", "limits.mjs"), "hit"), /sha256Hex\(`\$\{kind\}:\$\{value\}`\)/);
    const releases = worker("src", "releases.mjs");
    assert.ok(text.includes("From 0.1.16 the request carries no sign-in and nothing about you, your Mac or your library, and the service stores nothing of it."));
    // The two routes every update check as an account goes through.
    for (const fn of ["latestRelease", "releaseFeed"]) assert.match(body(releases, fn), /await hit\(env\.DB, "release", account\.id, RELEASE_CALLS_PER_HOUR, HOUR, now\);/, fn);
    // The two routes that make a link without one share a count; the read of the newest release, the download page's and from 0.1.16 the app's update check, has none, writes
    // no row and logs nothing; nor does Cloudflare log the request, which the Worker's settings keep off.
    for (const fn of ["publicDownload", "publicFeed"]) assert.match(body(releases, fn), /await startPublicLink\(request, env\);/, fn);
    assert.match(body(releases, "startPublicLink"), /await hitIp\(env, "public-link", clientIp\(request\), PUBLIC_LINKS_PER_HOUR, HOUR, now\);/);
    assert.doesNotMatch(body(releases, "publicLatest"), /\bhit|env\.DB|\blog\(/);
    assert.match(worker("wrangler.jsonc"), /"invocation_logs": false/);
    assert.match(worker("wrangler.jsonc"), /"traces": \{ "enabled": false \}/);
  });
});

// Seven days is Cloudflare's number for Workers Logs (developers.cloudflare.com/observability/logs/datasets/, read
// 2026-12-16), and that Cloudflare adds the address to each line was seen in the live log that day. Neither can be
// read here; what the service itself writes can.
const LOGS = "Logs. For some requests, such as a download, a report or one that fails, the service writes a line in its log, and Cloudflare adds the web address (URL) that was requested. Cloudflare keeps these lines for seven days. A download's line can have the link's random value (for an update by 0.1.11 to 0.1.15, your account's); a shared page's can have the link's id, never its key. No line has an IP address, a request's headers, what you type in a form or what a shared page says. One case has an email address: when the site owner looks up an account by its address and the lookup fails.";

describe("what the service's log has", () => {
  test("the page says it in these words, and the service's own lines have a fixed list of fields", () => {
    assert.equal(item("logs"), LOGS);
    assert.doesNotMatch(text, /no full link id/);
    assert.match(worker("src", "log.mjs"), /const FIELDS = new Set\(\["id", "size", "once", "count", "where", "kind", "status", "version", "file"\]\);/);
    assert.match(body(worker("src", "log.mjs"), "log"), /if \(!FIELDS\.has\(k\)\) continue;/);
    // A report's line has the reason chosen from a list, never the details typed; an error's has no message.
    assert.match(worker("src", "index.mjs"), /log\("report", \{ id: body\.id, kind: body\.reason \}\);/);
    assert.doesNotMatch(body(worker("src", "log.mjs"), "logError"), /message|stack/);
    // Cloudflare's own line for every request, and its traces, stay off.
    assert.match(worker("wrangler.jsonc"), /"logs": \{ "enabled": true, "invocation_logs": false \},\s*"traces": \{ "enabled": false \}/);
  });

  test("the one address with an email in it is the owner's lookup", () => {
    const read = ["index.mjs", "admin.mjs", "admin-accounts.mjs", "releases.mjs", "shares.mjs", "accounts.mjs"].flatMap((f) => [...worker("src", f).matchAll(/searchParams\.get\("(\w+)"\)/g)].map((m) => `${f} ${m[1]}`));
    assert.deepEqual(read.filter((r) => /mail/i.test(r)), ["admin.mjs email"]);
    assert.match(body(worker("src", "admin.mjs"), "adminActivity"), /await requireAdmin\(request, env\);[\s\S]*searchParams\.get\("email"\)/);
  });
});

describe("the hash of a banned or paused account's address", () => {
  test("it is a plain SHA-256, so Privacy says a hash and not one-way", () => {
    assert.ok(text.includes("only if the account was banned or paused, a hash of its email address with that status and the time it was kept, so that"));
    // The sentence is the row's columns: the hash, the status, the time.
    assert.deepEqual(columnsOf("held_addresses"), ["hash", "status", "held_at"]);
    assert.match(body(worker("src", "accounts.mjs"), "deleteAccount"), /prepare\(HOLD_SQL\)\.bind\(await sha256Hex\(row\.email\), row\.status, now\)/);
    assert.match(body(worker("src", "status.mjs"), "changeStatements"), /HOLD_FOR_SQL, values: \[\.\.\.still, await sha256Hex\(email\), "suspended", now\]/);
    assert.match(worker("scripts", "admin-core.mjs"), /const holdSql = async \(email, status, now\) => inline\(HOLD_SQL, \[await sha256Hex\(email\), status, now\]\);/);
  });
});

describe("what asking for a code gives away", () => {
  test("Supabase has the address from then on, entered code or not", () => {
    assert.equal(item("code-request"), "Supabase, which runs our sign-in, keeps your address from the moment you ask for a code, even if you never enter it.");
    // The sign-in record is made with the request for a code, not with the code.
    assert.match(body(worker("src", "supabase.mjs"), "requestCode"), /call\(env, "\/otp", \{[^}]*body: \{ email, create_user: true \} \}\)/);
  });
});

// What the page says of the download page, and of what a download keeps. "Described below" is a link to the second.
const PAGE = "The Mac download page needs no account. The download comes from our own service, which counts it without knowing who you are; what it keeps is described below. When the page opens, it asks that service for the newest release, with no sign-in, no cookie and no referrer, and the service keeps nothing of that request.";
const OPEN = "A download needs no account. A download link is made when you click, is good for ten minutes, and holds a random value that names only that link. Each link that is used is counted once: the version, the file, the time and which client fetched it, with the link's random value and the time it expires, so that it counts only once. The count holds no account, no IP address and no hash of one, and is deleted after 12 months. We keep this to see how often each version is downloaded.";
const LIMIT = "So that one network cannot make links without end, the service also keeps a keyed one-way hash of the IP address, with the time, usually for about two hours; its key changes every day.";
const NEWER = "An update by the app from 0.1.16 works the same way: its link is made when you choose Download and Install, and is counted and limited like any other.";
const UPDATES = "A copy of the app at 0.1.11 to 0.1.15 still downloads its updates as your account, as downloads from this website did while they needed one: for those we keep the account, the version, the file, the time, which client and when the link expires, for 12 months, and sooner when the account is deleted.";
const CLIENT = "The client is this website's download page, the app's updater, or neither.";

/** A table's columns as every migration together leaves it, so that one added later is seen here. */
function columnsOf(table) {
  const sql = readdirSync(join(WORKER, "migrations")).sort().map((f) => worker("migrations", f).replace(/--.*$/gm, "")).join("\n");
  const made = new RegExp(`CREATE TABLE ${table} \\(([^;]*)\\);`).exec(sql)[1].split(/,\n/).map((line) => line.trim().split(/\s+/)[0]);
  return [...made, ...[...sql.matchAll(new RegExp(`ALTER TABLE ${table} ADD COLUMN (\\w+)`, "g"))].map((m) => m[1])];
}
/** The columns the Worker's one statement for a table fills. */
function written(table) {
  const all = [...worker("src", "releases.mjs").matchAll(new RegExp(`INSERT[A-Z ]* INTO ${table} \\(([^)]*)\\)`, "g"))];
  assert.equal(all.length, 1, `one place writes ${table}`);
  return all[0][1].split(", ");
}

describe("what is kept of a download", () => {
  test("the page says it in these words, where the download page is named and where it points", () => {
    assert.equal(item("download-page"), PAGE);
    assert.ok(page.querySelector('section[aria-labelledby="site-h"] [data-privacy="download-page"] a[href="#sharing-h"]'));
    assert.equal(item("downloads"), `Downloads. ${OPEN} ${LIMIT} ${NEWER} ${UPDATES} ${CLIENT}`);
    assert.ok(page.querySelector('section[aria-labelledby="sharing-h"] [data-privacy="downloads"]'));
    // What it said while a download needed an account, and in a build without the download.
    assert.doesNotMatch(text, /asks you to sign in|Downloading (?:it|the app)[^.]* needs? (?:one|an account)|offers no download/i);
  });

  test("without an account: the sentence names every column of the row and nothing else is written", () => {
    const says = { version: "the version", file: "the file", at: "the time", client: "which client fetched it", link: "the link's random value", exp: "the time it expires" };
    // id is the row's own number.
    assert.deepEqual(columnsOf("public_downloads").filter((c) => c !== "id").sort(), Object.keys(says).sort());
    assert.deepEqual(written("public_downloads").sort(), Object.keys(says).sort());
    for (const words of Object.values(says)) assert.ok(OPEN.includes(words), words);
    // "counts only once": one link is one row, whatever its requests.
    assert.match(worker("migrations", "0005_public_downloads.sql"), /CREATE UNIQUE INDEX public_downloads_link ON public_downloads \(version, file, exp, link\);/);
    // "a random value that names only that link": made for each link, from nothing of the request.
    assert.match(body(worker("src", "releases.mjs"), "publicDownload"), /publicUrl\(key, version, file, now \+ LINK_SECONDS, randomToken\(16\)\)/);
    // Nothing of who asked reaches the count but the client, which is one of three words.
    assert.deepEqual([...CLIENTS], ["site", "app", "other"]);
    const count = body(worker("src", "releases.mjs"), "countDownload");
    assert.doesNotMatch(count, /clientIp|request|headers/);
  });

  test("an update from 0.1.16 is counted and limited like the page's download: the same kind of link, the same limit, the same table", () => {
    const releases = worker("src", "releases.mjs");
    for (const fn of ["publicDownload", "publicFeed"]) {
      assert.match(body(releases, fn), /await startPublicLink\(request, env\);/, fn);
      assert.match(body(releases, fn), /publicUrl\(key, version, [^;]*, now \+ LINK_SECONDS, randomToken\(16\)\)/, fn);
    }
    // What a used link is counted in follows from the link's kind alone, never from who made it.
    assert.match(body(releases, "countDownload"), /const insert = account\s*\?[\s\S]*INTO downloads [\s\S]*: env\.DB\.prepare\("INSERT OR IGNORE INTO public_downloads /);
    assert.match(body(releases, "download"), /const ofAccount = kind === "a";/);
  });

  test("the service's README says that the service is live, its routes without an account too", () => {
    const readme = worker("README.md");
    const row = readme.split("\n").filter((l) => l.startsWith("| Downloads and updates without an account:"));
    assert.equal(row.length, 1);
    assert.match(row[0], /Built and live since 2026-12-16/);
    assert.match(readme, /^\| Deployed \| Yes, at `https:\/\/api\.manualyst\.com`/m);
    assert.doesNotMatch(readme, /not live|not yet live|Nothing has been created|nothing here has been run/i);
  });

  test("a download as an account, an update of 0.1.11 to 0.1.15 or one made here before: the sentence is the row's columns, word for word", () => {
    const says = { account_id: "the account", version: "the version", file: "the file", at: "the time", client: "which client", exp: "when the link expires" };
    assert.deepEqual(columnsOf("downloads").filter((c) => c !== "id").sort(), Object.keys(says).sort());
    assert.deepEqual(written("downloads").sort(), Object.keys(says).sort());
    const words = Object.values(says);
    assert.ok(UPDATES.includes(`for those we keep ${words.slice(0, -1).join(", ")} and ${words.at(-1)}, for 12 months`));
    assert.match(worker("migrations", "0004_signins.sql"), /ALTER TABLE downloads ADD COLUMN client TEXT CHECK \(client IN \('site', 'app', 'other'\)\);/);
  });

  test("the numbers are the Worker's: ten minutes, 12 months, about two hours, a key for each day", () => {
    assert.equal(LINK_SECONDS, 10 * 60);
    assert.ok(OPEN.includes("is good for ten minutes"));
    assert.equal(KEEP_DAYS, 365);
    for (const s of [OPEN, UPDATES]) assert.ok(s.includes("12 months"));
    const stats = worker("src", "stats.mjs");
    assert.match(stats, /const before = now - KEEP_SECONDS;/);
    assert.match(stats, /DELETE FROM public_downloads WHERE at <= \?1/);
    // "cannot make links without end": so many in an hour.
    assert.ok(Number.isSafeInteger(PUBLIC_LINKS_PER_HOUR) && PUBLIC_LINKS_PER_HOUR > 0);
    // The sweep runs every hour and deletes what is older than one: between one hour and two, and "usually", because
    // the next run picks up what a failed one left.
    const limits = worker("src", "limits.mjs");
    assert.match(body(limits, "sweepEvents"), /DELETE FROM rate_events WHERE at <= \?1"\)\.bind\(now - 3600\)/);
    assert.match(worker("src", "sweep.mjs"), /await sweepEvents\(env\.DB, now\);/);
    assert.match(worker("wrangler.jsonc"), /"crons": \["0 \* \* \* \*"\]/);
    // Keyed, one way, and with another key each UTC day.
    const hitIp = body(limits, "hitIp");
    assert.match(hitIp, /const dayKey = await hmac\(fromBase64url\(secret\), iso\(now\)\.slice\(0, 10\)\);/);
    assert.match(hitIp, /const mac = await hmac\(dayKey, /);
    assert.match(body(limits, "hmac"), /hash: "SHA-256"/);
  });

  test("the download page's one read carries no sign-in, no cookie and no referrer", () => {
    const script = readFileSync(join(ROOT, "public", "share", "download.js"), "utf8");
    assert.deepEqual(script.match(/\bcall\([^;]*;/g), ['call("GET", "/public/releases/latest", { fetchImpl }));']);
    const call = body(readFileSync(join(ROOT, "public", "share", "api.js"), "utf8"), "call");
    assert.match(call, /credentials: "omit",/);
    assert.match(call, /referrerPolicy: "no-referrer",/);
    assert.match(call, /if \(token\) headers\.authorization = /);
  });
});

describe("an update and the account", () => {
  test("Privacy and the install guide say that from 0.1.16 an update needs none, and that 0.1.11 to 0.1.15 ask as the account", () => {
    assert.ok(text.includes("Versions 0.1.11 to 0.1.15 ask as your Manualyst account, and ask nothing while signed out."));
    // The link of an update as the service makes it: a value of its own (n), and the account's in an older copy (a).
    assert.ok(text.includes("From 0.1.16 the link for it holds a random value that names only that link; in versions 0.1.11 to 0.1.15 the value is your account's, never your email address."));
    assert.match(body(worker("src", "releases.mjs"), "publicFeed"), /publicUrl\(key, version, zipName\(version, arch\), now \+ LINK_SECONDS, randomToken\(16\)\)/);
    const guide = parse(readFileSync(join(DIST, "docs", "install-mac", "index.html"), "utf8")).querySelector("article.prose").text.replace(/\s+/g, " ");
    assert.ok(guide.includes("From 0.1.16 the request needs no account and carries nothing about you or your library. A copy at 0.1.11 to 0.1.15 asks as your Manualyst account, and asks nothing while signed out"));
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
