// stats.mjs: what the owner's stats count and how they are read (#203). A sign-in and a download each
// keep the account, the time and which client it came from: never an IP address or a user agent. Rows
// are kept 12 months (KEEP_SECONDS; the hourly sweep deletes older ones) and go with their account. A
// download made without an account has a table of its own with no account in it, is kept as long, and is
// counted apart (publicDownloads), so every number of before means what it meant.
// `readStats` and `readActivity` take `sql`, a function that runs one statement and answers its rows, so
// the admin routes (D1's binding) and the admin script (wrangler d1 execute, which takes no bound
// parameters) run the same statements and answer the same data. Every value that goes into a statement
// here is therefore a number, or held to a narrow shape first and then quoted.
import { ACCOUNT_ID, SITE_ORIGINS, dayStart, iso, normalEmail } from "./util.mjs";

/** How long a sign-in or download row is kept: 12 months, as the privacy page says. */
export const KEEP_DAYS = 365;
export const KEEP_SECONDS = KEEP_DAYS * 86400;
/** The days the stats list one by one, today (UTC) included. */
export const STATS_DAYS = 30;
/** The most rows of each kind `activity` answers for one account, newest first. */
export const ACTIVITY_ROWS = 500;
export const CLIENTS = Object.freeze(["site", "app", "other"]);

const DAY = 86400;
const quote = (value) => `'${String(value).replace(/'/g, "''")}'`;

/**
 * Which client a sign-in came from. A browser cannot forge its Origin, so the site's own origin says
 * "site" whatever the body holds; the app sends no Origin and says so itself with `client: "app"`.
 * Anything else is "other": this is a count, so an unknown value never refuses a sign-in.
 */
export function signinClient(origin, said) {
  if (origin !== null && SITE_ORIGINS.includes(origin)) return "site";
  return said === "app" ? "app" : "other";
}

/**
 * Which client fetched a release file, as far as the request can tell (a signed link carries no client).
 * The download page sends the tab to the link: a browser marks that request same-site, and its referrer
 * is the site's origin. The app's updater fetches the zip its feed names, with no browser header at all,
 * so a .zip fetched with no Sec-Fetch-Site header is "app": that includes a zip's link pasted into a
 * terminal (curl), which the route cannot tell from the updater. Everything else is "other": a .dmg
 * fetched without a browser's headers, and any file opened from another site's page.
 */
export function downloadClient(headers, file) {
  const fetchSite = headers.get("sec-fetch-site");
  if (fetchSite === "same-site") return "site";
  try {
    if (SITE_ORIGINS.includes(new URL(headers.get("referer")).origin)) return "site";
  } catch {}
  return fetchSite === null && file.endsWith(".zip") ? "app" : "other";
}

/**
 * Notes one sign-in. An account that is banned, or deleted meanwhile, gets no row: a ban removes its
 * rows, and nothing may bring one back.
 */
export async function recordSignin(db, accountId, client, now) {
  await db
    .prepare("INSERT INTO signins (account_id, at, client) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?1 AND status != 'banned')")
    .bind(accountId, now, CLIENTS.includes(client) ? client : "other")
    .run();
}

/**
 * The sweep's part: rows older than 12 months go, downloads without an account among them, and so do the
 * sign-in rows of an account that is banned or gone (its delete removes them too; this finishes one that
 * failed partway). Each table is swept on its own, never in one batch: a batch is undone as a whole, so a
 * fault in one table would keep the others' old rows past their 12 months. The first error is thrown once
 * every delete has finished, for the caller to log.
 */
export async function sweepStats(db, now) {
  const before = now - KEEP_SECONDS;
  const deletes = [
    "DELETE FROM signins WHERE at <= ?1 OR account_id NOT IN (SELECT id FROM accounts WHERE status != 'banned')",
    "DELETE FROM downloads WHERE at <= ?1",
    "DELETE FROM public_downloads WHERE at <= ?1",
  ];
  // Async, so that a prepare that throws at once is that table's failure alone too.
  const results = await Promise.allSettled(deletes.map(async (sql) => db.prepare(sql).bind(before).run()));
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

const day = (index) => new Date(index * DAY * 1000).toISOString().slice(0, 10);
const byClient = () => ({ total: 0, site: 0, app: 0, other: 0 });

/**
 * The downloads per version over every row still kept, with an account (and how many accounts) and without
 * one. The version with the newest download of either kind is first. A version nobody with an account
 * downloaded has 0 for both of the first two. One statement, so the two tables are read at one moment.
 */
export async function readVersions(sql) {
  const rows = await sql(
    "SELECT version, COUNT(account_id) AS n, COUNT(DISTINCT account_id) AS accounts, COUNT(*) - COUNT(account_id) AS open FROM (SELECT version, at, account_id FROM downloads UNION ALL SELECT version, at, NULL FROM public_downloads) GROUP BY version ORDER BY MAX(at) DESC, version",
  );
  return rows.map((r) => ({ version: String(r.version), downloads: r.n, accounts: r.accounts, publicDownloads: r.open }));
}

/**
 * The totals: accounts by status, sign-ups, sign-ins and downloads per UTC day for the last STATS_DAYS
 * days (newest first, a day with nothing included), the same three summed with their clients, and
 * downloads per version. A deleted account is in none of them. `downloads` is always the accounts' own;
 * those without an account are `publicDownloads` beside it, and no number says how many people they are.
 */
export async function readStats(sql, now) {
  const today = dayStart(now) / DAY;
  const first = today - (STATS_DAYS - 1);
  const since = first * DAY;
  const accounts = { total: 0, pending: 0, approved: 0, suspended: 0, banned: 0 };
  for (const r of await sql("SELECT status, COUNT(*) AS n FROM accounts GROUP BY status")) {
    if (Object.hasOwn(accounts, r.status) && r.status !== "total") accounts[r.status] = r.n;
    accounts.total += r.n;
  }
  const days = new Map();
  for (let d = today; d >= first; d--) days.set(d, { day: day(d), signups: 0, signins: 0, downloads: 0, publicDownloads: 0 });
  const totals = { signups: 0, signins: byClient(), downloads: byClient(), publicDownloads: byClient() };
  for (const r of await sql(`SELECT created_at / ${DAY} AS d, COUNT(*) AS n FROM accounts WHERE created_at >= ${since} GROUP BY d`)) {
    if (days.has(r.d)) days.get(r.d).signups += r.n;
    totals.signups += r.n;
  }
  for (const [table, name] of [["signins", "signins"], ["downloads", "downloads"], ["public_downloads", "publicDownloads"]]) {
    for (const r of await sql(`SELECT at / ${DAY} AS d, COALESCE(client, 'other') AS client, COUNT(*) AS n FROM ${table} WHERE at >= ${since} GROUP BY d, COALESCE(client, 'other')`)) {
      if (days.has(r.d)) days.get(r.d)[name] += r.n;
      totals[name].total += r.n;
      totals[name][CLIENTS.includes(r.client) ? r.client : "other"] += r.n;
    }
  }
  return {
    generatedAt: iso(now),
    days: STATS_DAYS,
    accounts,
    totals,
    daily: [...days.values()],
    versions: await readVersions(sql),
  };
}

/**
 * One address's sign-ins and downloads with their times, newest first, for each account that holds it
 * (one, almost always). An address with no account answers an empty list. Throws a TypeError for
 * something that is not an address, before any statement runs.
 */
export async function readActivity(sql, address) {
  const email = normalEmail(address);
  if (!email) throw new TypeError("not an email address");
  const out = { email, accounts: [] };
  for (const a of await sql(`SELECT id, status, created_at FROM accounts WHERE email = ${quote(email)} ORDER BY created_at, id`)) {
    // The id came from our own table, but it goes back into SQL.
    if (!ACCOUNT_ID.test(a.id)) throw new Error("an account's id has an unexpected shape");
    const signins = await sql(`SELECT at, client FROM signins WHERE account_id = ${quote(a.id)} ORDER BY at DESC, id DESC LIMIT ${ACTIVITY_ROWS}`);
    const downloads = await sql(`SELECT at, version, file, COALESCE(client, 'other') AS client FROM downloads WHERE account_id = ${quote(a.id)} ORDER BY at DESC, id DESC LIMIT ${ACTIVITY_ROWS}`);
    out.accounts.push({
      status: String(a.status),
      createdAt: iso(a.created_at),
      signins: signins.map((r) => ({ at: iso(r.at), client: String(r.client) })),
      downloads: downloads.map((r) => ({ at: iso(r.at), version: String(r.version), file: String(r.file), client: String(r.client) })),
    });
  }
  return out;
}
