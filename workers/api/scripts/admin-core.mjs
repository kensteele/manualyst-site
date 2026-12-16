// admin-core.mjs: what the owner's admin commands do, with no knowledge of how SQL or R2 is reached:
// admin.mjs hands it `io` (run one SQL statement, delete one R2 object, fetch, print), and the tests hand
// it the local D1 and R2. `wrangler d1 execute` takes no bound parameters, so every value that goes into
// SQL here is validated to a narrow shape first and then quoted. A command that really changes an
// account's status ends by handing `io.notify` the kind of notice and the address (#201): whether an
// email is then sent, and how, is admin.mjs's side. This file reads no disk and no environment.
// `stats` and `activity` (#203) only read, through the same functions as the Worker's admin routes
// (src/stats.mjs), so the terminal and the owner's page show the same numbers. `approve`, `suspend` and
// `unsuspend` take their rules and their SQL from src/status.mjs, as the owner's page does (#208).
import { readActivity, readStats, readVersions } from "../src/stats.mjs";
import { CHANGES, HOLD_SQL, LIFT_SQL, changeStatements, mayChange } from "../src/status.mjs";
import { ACCOUNT_ID, ID_PATTERN, normalEmail, sha256Hex } from "../src/util.mjs";

export class AdminError extends Error {
  constructor(message, exit = 1) {
    super(message);
    this.exit = exit;
  }
}
/** The exit code when the change was made, or may have been, and its notice was not sent. */
export const NOTICE_FAILED = 4;
/** A destructive command without --yes: exit 3, after saying what it would do. */
const needsYes = (what) => new AdminError(`${what}\nNothing was changed. Run it again with --yes to do it.`, 3);
const usage = (message) => new AdminError(message, 64);

export const USAGE = `usage: node scripts/admin.mjs <command> [--config <wrangler config>] [--local [--persist-to <dir>]] [--yes] [--no-email]
  accounts [pending|approved|suspended|banned]   list accounts (the approval list)
  approve <email>        let the account share (it must have signed in once)
  suspend <email>        pause an approved account's sharing; its shares stay; holds through a delete
  unsuspend <email>      back to approved
  ban <email> --yes      for the address: its shares are deleted at once, and it stays banned after a delete
  unban <email>          forget the ban; a banned account goes back to pending
  delete <email> --yes   delete the account, its shares, its download counts and its Supabase user
  quota <email> [--max-share-bytes N] [--shares-per-day N] [--max-total-bytes N]
                [--uploads-per-minute N] [--can-keep yes|no]   (N or "default"; no option: show)
  reports [--limit N]    the newest reports
  takedown <id> --yes    delete one share's bytes at once
  downloads [<email>]    the download counts: per version (with an account and without) and per account,
                         or one address's by file
  stats                  accounts by status; sign-ups, sign-ins and downloads (with an account and without)
                         per day for the last 30 days; downloads per version
  activity <email>       that address's sign-ins and downloads, each with its time and client
  notice <approved|suspended|unsuspended|banned|deleted> <email> --yes
                         send that notice by hand; changes no account
When two accounts hold one address, approve, suspend, unsuspend, delete and quota list them and
take --id <account id>. ban and unban are for the address and take no --id.
approve, suspend, unsuspend, ban and delete email the person a notice when the account's status really
changes (RESEND_API_KEY in the environment). --no-email skips it; with --local none is sent unless --email.
A reply to a notice goes to support@manualyst.com; NOTICE_REPLY_TO in the environment names another
address, and an empty NOTICE_REPLY_TO sends no Reply-To (the notice then says replies are not read).
An address or a share id that starts with "--" is still taken as the address or id; "--" ends the options.`;

/** A SQL string literal. Values are validated before they get here; this is the second lock. */
export const quote = (value) => `'${String(value).replace(/'/g, "''")}'`;

const QUOTA_OPTIONS = Object.freeze({
  "--max-share-bytes": "max_share_bytes",
  "--shares-per-day": "shares_per_day",
  "--max-total-bytes": "max_total_bytes",
  "--uploads-per-minute": "uploads_per_minute",
});
/** The envelope's limit in the contract: an override can lower an account's size cap, never raise it. */
export const MAX_SHARE_BYTES = 3145728;
const STATUSES = Object.freeze(["pending", "approved", "suspended", "banned"]);

/** Splits argv into the command, its positional arguments and its options. */
export function parseArgs(argv) {
  const out = { command: null, args: [], yes: false, local: false, persistTo: null, config: null, id: null, noEmail: false, email: false, options: {} };
  const valued = new Set([...Object.keys(QUOTA_OPTIONS), "--can-keep", "--limit", "--persist-to", "--config", "--id"]);
  const positional = (a) => {
    if (out.command === null) out.command = a;
    else out.args.push(a);
  };
  let optionsEnded = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (optionsEnded) positional(a);
    else if (a === "--") optionsEnded = true;
    else if (a === "--yes") out.yes = true;
    else if (a === "--local") out.local = true;
    else if (a === "--no-email") out.noEmail = true;
    else if (a === "--email") out.email = true;
    else if (valued.has(a)) {
      if (i + 1 >= argv.length) throw usage(`${a} needs a value`);
      const v = argv[++i];
      if (a === "--persist-to") out.persistTo = v;
      else if (a === "--config") out.config = v;
      else if (a === "--id") {
        // "--id --yes" must not swallow the option after it as the id.
        if (v.startsWith("--")) throw usage("--id needs an account id");
        out.id = v;
      }
      else out.options[a] = v;
    }
    // A share id is base64url and an address's name part may hold "-": either can start with "--".
    else if (a.startsWith("--") && !ID_PATTERN.test(a) && !normalEmail(a)) throw usage(`unknown option ${a}`);
    else positional(a);
  }
  if (out.id !== null && !ACCOUNT_ID.test(out.id)) throw usage("--id takes an account id");
  if (out.noEmail && out.email) throw usage("--email and --no-email cannot go together");
  return out;
}

function emailArg(parsed) {
  const email = normalEmail(parsed.args[0]);
  if (!email || parsed.args.length !== 1) throw usage("give one email address");
  return email;
}

const day = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);
/** A stored value on one line, with nothing that could drive the terminal. */
const safe = (value) => String(value).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").slice(0, 80);

/** The accounts holding this address (one, almost always), narrowed by --id. Ids are held to an id's shape. */
async function accountsByEmail(io, email, parsed) {
  const rows = await io.sql(`SELECT id, email, status, created_at FROM accounts WHERE email = ${quote(email)} ORDER BY created_at, id`);
  // The ids came from our own table, but they go back into SQL.
  for (const r of rows) if (!ACCOUNT_ID.test(r.id)) throw new AdminError("An account's id has an unexpected shape.");
  return parsed.id === null ? rows : rows.filter((r) => r.id === parsed.id);
}

/** The one account a command acts on. Two rows for one address: the command says which, and asks for --id. */
async function accountByEmail(io, email, parsed, whenNone = "") {
  const rows = await accountsByEmail(io, email, parsed);
  if (rows.length === 0) throw new AdminError((parsed.id ? `No account ${parsed.id} for ${email}.` : `No account for ${email}. It appears once that person has signed in.`) + whenNone);
  if (rows.length > 1) {
    const list = rows.map((r) => `  ${r.id}  ${r.status.padEnd(9)} since ${day(r.created_at)}`).join("\n");
    throw new AdminError(`${rows.length} accounts hold ${email}:\n${list}\nRun the command again with --id <one of these>.`);
  }
  return rows[0];
}

const key = (share) => `${share.kept ? "keep" : "exp"}/${share.id}`;

/** Deletes the bytes of the shares that still have them, each from R2 first and marked only then. */
async function deleteBytes(io, where, now) {
  const shares = await io.sql(`SELECT id, kept FROM shares WHERE ${where} AND bytes_deleted_at IS NULL`);
  for (const s of shares) {
    if (!ID_PATTERN.test(s.id)) continue;
    await io.r2Delete(key(s));
    await io.sql(`UPDATE shares SET bytes_deleted_at = ${now} WHERE id = ${quote(s.id)}`);
  }
  return shares.length;
}

/** One version's line in `downloads` and `stats`: the accounts' downloads, then those without an account. */
const versionLine = (v) => `${String(v.downloads).padStart(5)}  ${safe(v.version)}  ${v.accounts} account${v.accounts === 1 ? "" : "s"}; ${v.publicDownloads} more without an account`;

const addressHash = async (email) => quote(await sha256Hex(email));

/**
 * One of the Worker's statements (src/status.mjs) with its ?n parameters written in: a whole number as
 * itself, anything else quoted. In one pass, so a value that itself holds "?1" stays a value.
 */
export const inline = (sql, values) =>
  sql.replace(/\?(\d+)/g, (_, n) => {
    const value = values[n - 1];
    if (value === undefined) throw new Error(`no value for ?${n}`);
    return Number.isSafeInteger(value) ? String(value) : quote(value);
  });

/** Holds a status for an address, with the Worker's own statement: a ban is never weakened. */
const holdSql = async (email, status, now) => inline(HOLD_SQL, [await sha256Hex(email), status, now]);

/** The cause of a failed statement, when it is one of ours (its words are safe to print), on lines of its own. */
const causeOf = (err) => (err instanceof AdminError ? `${err.message}\n` : "");

/**
 * Makes one change of an account's status, with the statements the owner's page uses (src/status.mjs), and
 * returns only when this command made it: the notice that follows is owed then, and only then. Each
 * statement asks again for the status the change was decided on, so a change made on the page meanwhile is
 * never overwritten. The last one sets the status and answers with the id of the row it changed (wrangler's
 * local answer gives no count of changed rows). Nothing is read afterwards: a second look can fail after the
 * change, and cannot tell this command's change from the page's. No row: not changed here. No answer, or
 * one that cannot be read: the change may have been made, and the owner is told how to look and what to send.
 */
async function changeStatus(io, change, account) {
  const { to, notice: kind } = CHANGES[change];
  const statements = (await changeStatements(change, account, io.now())).map(({ sql, values }) => inline(sql, values));
  const last = statements.pop();
  try {
    for (const sql of statements) await io.sql(sql);
  } catch (err) {
    throw new AdminError(`${causeOf(err)}The status of ${account.email} was not changed, and no notice was sent. Run the command again.`);
  }
  let changed;
  try {
    changed = await io.sql(`${last} RETURNING id`, { strict: true });
    if (changed.length > 1 || (changed.length === 1 && changed[0].id !== account.id)) throw new Error("not this account's row");
  } catch (err) {
    throw new AdminError(
      `${causeOf(err)}It is not known whether ${account.email} was changed: it was ${account.status} and may be ${to} now. No notice was sent. Look with \`accounts\`: if it is still ${account.status}, run the command again; if it is ${to}, running it again sends no notice, so send it with \`${byHand(kind, account.email)}\` if one is owed.`,
      NOTICE_FAILED,
    );
  }
  if (changed.length === 0) throw new AdminError(`The status of ${account.email} was not changed here: the account was ${account.status} when this command read it, and has been changed or deleted since. No notice was sent. Look with \`accounts\`, and run the command again if it is still right.`);
}

/**
 * Before a command changes a status it will send a notice for: can the notice be sent from here at all?
 * (admin.mjs stops with "Nothing was changed" when the mail key is missing.) A ban never asks: taking
 * pages down must not wait on mail settings.
 */
const notifyReady = (io, kind) => {
  if (io.notifyReady) io.notifyReady(kind);
};
/** The notice, as a command's last step: by then the change is made, so a failed send undoes nothing. */
const notify = async (io, kind, email) => {
  if (io.notify) await io.notify(kind, email);
};

/**
 * Removes an account's sign-in rows (#203) as part of a ban or a delete, and never stops either: a ban
 * must go on to the address's other accounts and its notice, a delete to its notice. A failure (the
 * table is not there before migration 0004, or D1 refused) is said in one line and left to the Worker's
 * hourly sweep, which deletes the sign-in rows of every banned or deleted account. The cause is not
 * printed: wrangler's words can repeat the statement.
 */
async function dropSignins(io, account) {
  try {
    await io.sql(`DELETE FROM signins WHERE account_id = ${quote(account.id)}`);
  } catch {
    io.print(`the sign-in rows of ${account.email} were not removed here (is migration 0004 applied?); the hourly sweep removes them`);
  }
}

/** The notices there are: emails/notices.mjs has their words (a test holds the two lists together). */
export const NOTICE_KINDS = Object.freeze(["approved", "suspended", "unsuspended", "banned", "deleted"]);
/** The command that sends one notice by hand, as a line the owner can run. */
const byHand = (kind, email) => `npm run admin -- notice ${kind} ${email} --yes`;

/** The commands that act on one account, and so can take --id when two accounts hold one address. */
const TAKES_ID = Object.freeze(["approve", "suspend", "unsuspend", "delete", "quota"]);

const commands = {
  async accounts(io, parsed) {
    const status = parsed.args[0];
    if (status !== undefined && !STATUSES.includes(status)) throw usage(`status is one of ${STATUSES.join(", ")}`);
    const rows = await io.sql(`SELECT email, status, can_keep, created_at FROM accounts${status ? ` WHERE status = ${quote(status)}` : ""} ORDER BY created_at`);
    for (const r of rows) io.print(`${r.status.padEnd(9)} ${day(r.created_at)} ${r.email}${r.can_keep ? " (may keep)" : ""}`);
    io.print(`${rows.length} account${rows.length === 1 ? "" : "s"}`);
  },

  async approve(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed), parsed);
    if (account.status === "banned") throw new AdminError("That account is banned. `unban` it first if the ban was a mistake.");
    // A suspension has one way out, `unsuspend`: it also forgets the suspension held for the address
    // and sends the right notice. Approving here would leave that hold behind, to come back after a delete.
    if (account.status === "suspended") throw new AdminError("That account is suspended: `unsuspend` it instead, which also lifts the suspension held for the address. Nothing was changed.");
    // A repeat changes nothing for the person, so it runs nothing and sends nothing. It may also be the rerun
    // of an `approve` that could not say whether it worked: the line says how to send a notice still owed.
    if (!mayChange("approve", account.status)) {
      io.print(`${account.email} was ${account.status} already: nothing was changed and no notice was sent; use \`${byHand(CHANGES.approve.notice, account.email)}\` if one is owed`);
      return;
    }
    notifyReady(io, CHANGES.approve.notice);
    await changeStatus(io, "approve", account);
    io.print(`approved ${account.email} (was ${account.status})`);
    await notify(io, CHANGES.approve.notice, account.email);
  },

  async suspend(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed), parsed);
    // Only an approved account: unsuspend puts an account back to approved, so suspending a pending
    // one and lifting it again would approve it by the back door.
    if (account.status === "pending") throw new AdminError("That account is pending: approve it first, then suspend it. (A pending account cannot share yet.)");
    if (!mayChange("suspend", account.status)) throw new AdminError(`That account is ${account.status}; only an approved account can be suspended.`);
    notifyReady(io, CHANGES.suspend.notice);
    await changeStatus(io, "suspend", account);
    io.print(`suspended ${account.email}; its shares stay`);
    await notify(io, CHANGES.suspend.notice, account.email);
  },

  async unsuspend(io, parsed) {
    const email = emailArg(parsed);
    const rows = await accountsByEmail(io, email, parsed);
    const held = await io.sql(`SELECT status FROM held_addresses WHERE hash = ${await addressHash(email)}`);
    const suspended = rows.filter((r) => mayChange("unsuspend", r.status));
    if (rows.length > 1 && parsed.id === null && suspended.length > 0) await accountByEmail(io, email, parsed); // lists them and asks for --id
    if (suspended.length === 0 && !(held.length && held[0].status === "suspended")) {
      throw new AdminError(rows.length ? `That account is ${rows[0].status}, not suspended.` : `No suspended account, and no suspension held, for ${email}.`);
    }
    // Only an account that goes back to approved gets a notice: a suspension held for an address with
    // no account left has nobody to tell.
    if (suspended.length) notifyReady(io, CHANGES.unsuspend.notice);
    // With an account, its change lifts the hold too; without one, the hold is all there is.
    else await io.sql(inline(LIFT_SQL, [await sha256Hex(email)]));
    for (const account of suspended) await changeStatus(io, "unsuspend", account);
    io.print(suspended.length ? `unsuspended ${email}: approved` : `unsuspended ${email}: the suspension held for the address is lifted (no account now)`);
    if (suspended.length) await notify(io, CHANGES.unsuspend.notice, email);
  },

  async ban(io, parsed) {
    const email = emailArg(parsed);
    if (!parsed.yes) {
      const current = await accountsByEmail(io, email, parsed);
      throw needsYes(`This bans ${email} and deletes every share it made (${current.length} account${current.length === 1 ? "" : "s"} now).`);
    }
    const now = io.now();
    // The address first, by its hash: the ban holds for an account made later, and after a delete.
    await io.sql(await holdSql(email, "banned", now));
    // The accounts are read only now: one made a moment ago, before the hold was in place, is here too.
    const rows = await accountsByEmail(io, email, parsed);
    let n = 0;
    // One notice for the address, and only when an account of it was not banned already: a repeat, or
    // a ban of an address with no account, tells nobody.
    const changes = rows.some((r) => r.status !== "banned");
    for (const account of rows) {
      // The status next: from this statement on, none of its shares opens.
      await io.sql(`UPDATE accounts SET status = 'banned' WHERE id = ${quote(account.id)}`);
      await io.sql(`UPDATE shares SET revoked_at = ${now} WHERE account_id = ${quote(account.id)} AND revoked_at IS NULL`);
      n += await deleteBytes(io, `account_id = ${quote(account.id)}`, now);
      // A ban removes the account's sign-in rows (#203), after the takedown, which is the urgent part.
      await dropSignins(io, account);
    }
    io.print(`banned ${email}; ${n} share${n === 1 ? "" : "s"} deleted${rows.length === 0 ? " (no account yet: one made for this address will start banned)" : ""}`);
    // After the shares are gone, never before: the takedown is the urgent part and must not wait on a
    // mail service, and the notice says the pages have been deleted, which is only then true.
    if (changes) await notify(io, "banned", email);
    // A rerun of a ban that failed partway (the status was set, a share's bytes were not deleted) lands
    // here: nothing is left to change, so no notice goes by itself, and the line says how to send one.
    else if (rows.length) io.print(`no notice was sent: ${email} was banned already; use \`${byHand("banned", email)}\` if one is owed`);
  },

  async unban(io, parsed) {
    const email = emailArg(parsed);
    const held = await io.sql(`SELECT status FROM held_addresses WHERE hash = ${await addressHash(email)} AND status = 'banned'`);
    const rows = (await accountsByEmail(io, email, parsed)).filter((r) => r.status === "banned");
    if (held.length === 0 && rows.length === 0) {
      io.print(`${email} was not banned; nothing was changed`);
      return;
    }
    await io.sql(`DELETE FROM held_addresses WHERE hash = ${await addressHash(email)} AND status = 'banned'`);
    // Only a banned account changes, and back to pending, not approved: sharing again takes a fresh
    // `approve`. An account with any other status is left exactly as it is.
    for (const account of rows) await io.sql(`UPDATE accounts SET status = 'pending' WHERE id = ${quote(account.id)} AND status = 'banned'`);
    io.print(`unbanned ${email}${rows.length ? `; ${rows.length} account${rows.length === 1 ? "" : "s"} back to pending` : ""}`);
  },

  async delete(io, parsed) {
    const email = emailArg(parsed);
    // No account can also mean a delete that failed after the row went (its notice is the last step):
    // the rerun has nothing to delete and sends nothing, so it says how to send the notice by hand.
    const account = await accountByEmail(io, email, parsed, ` Nothing was changed and no notice was sent; if this account was deleted by a run that failed partway, use \`${byHand("deleted", email)}\` if a notice is owed.`);
    if (!parsed.yes) throw needsYes(`This deletes ${account.email}: the account, every share it made and its sign-in.`);
    // Stops here, with nothing changed, when the sign-in could not be deleted from this machine at all.
    if (io.canDeleteUser) io.canDeleteUser();
    notifyReady(io, "deleted");
    const now = io.now();
    // The same order as the Worker's own delete (src/accounts.mjs): shares stop opening, the sign-in
    // goes, the row goes and its id is remembered, then the bytes and the records.
    await io.sql(`UPDATE shares SET revoked_at = COALESCE(revoked_at, ${now}) WHERE account_id = ${quote(account.id)}`);
    // A banned or suspended account's address is held with that status, as the Worker's delete does.
    if (account.status === "banned" || account.status === "suspended") await io.sql(await holdSql(account.email, account.status, now));
    await io.deleteUser(account.id);
    await io.sql(`INSERT OR REPLACE INTO deleted_accounts (id, deleted_at) VALUES (${quote(account.id)}, ${now})`);
    // Again, for a share made while Supabase was being asked.
    await io.sql(`UPDATE shares SET revoked_at = COALESCE(revoked_at, ${now}) WHERE account_id = ${quote(account.id)}`);
    await io.sql(`DELETE FROM accounts WHERE id = ${quote(account.id)}`);
    // The download counts go with the account, as in the Worker's delete (#192).
    await io.sql(`DELETE FROM downloads WHERE account_id = ${quote(account.id)}`);
    const n = await deleteBytes(io, `account_id = ${quote(account.id)}`, now);
    await io.sql(`DELETE FROM shares WHERE account_id = ${quote(account.id)}`);
    // Its sign-in rows go too (#203), after everything the delete did before there were any.
    await dropSignins(io, account);
    io.print(`deleted ${account.email}; ${n} share${n === 1 ? "" : "s"} deleted`);
    await notify(io, "deleted", account.email);
  },

  /**
   * Sends one notice by hand and changes no account: for a change whose own notice failed (exit 4), or
   * a ban or delete that failed partway and whose rerun found nothing left to change. No table is read:
   * a deleted account has no row, and the owner is the one saying the notice is owed.
   */
  async notice(io, parsed) {
    const [kind, address] = parsed.args;
    if (parsed.args.length !== 2 || !NOTICE_KINDS.includes(kind)) throw usage(`notice takes one of ${NOTICE_KINDS.join(", ")} and then one email address`);
    const email = normalEmail(address);
    if (!email) throw usage("give one email address");
    if (parsed.noEmail) throw usage("notice sends an email: it does not go with --no-email");
    if (!io.notify) throw new AdminError("This run has no way to send email.");
    if (!parsed.yes) throw needsYes(`This emails ${email} the "${kind}" notice. It changes no account.`);
    notifyReady(io, kind);
    await notify(io, kind, email);
  },

  async quota(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed), parsed);
    const sets = [];
    for (const [option, column] of Object.entries(QUOTA_OPTIONS)) {
      const v = parsed.options[option];
      if (v === undefined) continue;
      if (v === "default") sets.push(`${column} = NULL`);
      else if (!/^[1-9]\d{0,11}$/.test(v)) throw usage(`${option} takes a whole number above 0, or "default"`);
      else if (option === "--max-share-bytes" && Number(v) > MAX_SHARE_BYTES) throw usage(`--max-share-bytes cannot pass ${MAX_SHARE_BYTES} (3 MiB, the limit for every share)`);
      else sets.push(`${column} = ${v}`);
    }
    const keep = parsed.options["--can-keep"];
    if (keep !== undefined) {
      if (keep !== "yes" && keep !== "no") throw usage("--can-keep takes yes or no");
      sets.push(`can_keep = ${keep === "yes" ? 1 : 0}`);
    }
    if (sets.length) await io.sql(`UPDATE accounts SET ${sets.join(", ")} WHERE id = ${quote(account.id)}`);
    const [row] = await io.sql(`SELECT max_share_bytes, shares_per_day, max_total_bytes, uploads_per_minute, can_keep FROM accounts WHERE id = ${quote(account.id)}`);
    const show = (v) => (v === null ? "default" : String(v));
    io.print(`${account.email}: max-share-bytes ${show(row.max_share_bytes)}, shares-per-day ${show(row.shares_per_day)}, max-total-bytes ${show(row.max_total_bytes)}, uploads-per-minute ${show(row.uploads_per_minute)}, can-keep ${row.can_keep ? "yes" : "no"}`);
  },

  async reports(io, parsed) {
    const limit = parsed.options["--limit"] ?? "50";
    if (!/^[1-9]\d{0,3}$/.test(limit)) throw usage("--limit takes a number from 1 to 9999");
    const rows = await io.sql(
      `SELECT r.share_id, r.reason, r.details, r.created_at, a.email, a.status FROM reports r LEFT JOIN accounts a ON a.id = r.account_id ORDER BY r.created_at DESC, r.id DESC LIMIT ${limit}`,
    );
    for (const r of rows) {
      io.print(`${new Date(r.created_at * 1000).toISOString().slice(0, 16)}Z ${r.reason.padEnd(8)} ${r.share_id} ${r.email ? `${r.email} (${r.status})` : "(account unknown)"}`);
      // Details are a stranger's text: one line, nothing that could drive the terminal.
      if (r.details) io.print(`    ${String(r.details).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").slice(0, 500)}`);
    }
    io.print(`${rows.length} report${rows.length === 1 ? "" : "s"}`);
  },

  /**
   * The download counts (#192): one row is one signed link that was fetched at least once. With no
   * address, a line per version and a line per account; with one, that address's downloads by file. A
   * download made without an account is in the version's line and the last one, and belongs to no account.
   */
  async downloads(io, parsed) {
    if (parsed.args.length > 1) throw usage("downloads takes at most one email address");
    if (parsed.args.length === 1) {
      const email = emailArg(parsed);
      const rows = await io.sql(
        `SELECT d.version, d.file, COUNT(*) AS n, MAX(d.at) AS last FROM downloads d JOIN accounts a ON a.id = d.account_id WHERE a.email = ${quote(email)} GROUP BY d.version, d.file ORDER BY last DESC, d.file`,
      );
      let total = 0;
      for (const r of rows) {
        total += r.n;
        io.print(`${String(r.n).padStart(5)}  ${safe(r.file)}  last ${day(r.last)}`);
      }
      io.print(`${total} download${total === 1 ? "" : "s"} by ${email}`);
      return;
    }
    const versions = await readVersions(io.sql);
    const accounts = await io.sql("SELECT a.email, COUNT(*) AS n, MAX(d.at) AS last FROM downloads d JOIN accounts a ON a.id = d.account_id GROUP BY d.account_id ORDER BY n DESC, a.email");
    let total = 0;
    let open = 0;
    for (const v of versions) {
      total += v.downloads;
      open += v.publicDownloads;
      io.print(versionLine(v));
    }
    for (const r of accounts) io.print(`${String(r.n).padStart(5)}  ${safe(r.email)}  last ${day(r.last)}`);
    io.print(`${total} download${total === 1 ? "" : "s"} with an account, ${open} without`);
  },

  /**
   * The totals (#203), read only: accounts by status, then one line per day for the last 30 days (UTC,
   * newest first) with that day's sign-ups, sign-ins and downloads, the 30 days summed with their
   * clients, and downloads per version; downloads with an account and without, each time. The data is
   * src/stats.mjs `readStats`, as the admin route answers it.
   */
  async stats(io, parsed) {
    if (parsed.args.length) throw usage("stats takes no argument");
    const s = await readStats(io.sql, io.now());
    const a = s.accounts;
    io.print(`accounts: ${a.total} (${a.pending} pending, ${a.approved} approved, ${a.suspended} suspended, ${a.banned} banned)`);
    const clients = (c) => `${c.total} (${c.site} site, ${c.app} app, ${c.other} other)`;
    io.print(`last ${s.days} days: ${s.totals.signups} sign-up${s.totals.signups === 1 ? "" : "s"}, sign-ins ${clients(s.totals.signins)}, downloads ${clients(s.totals.downloads)} with an account and ${clients(s.totals.publicDownloads)} without`);
    io.print("day         sign-ups  sign-ins  downloads with account  without");
    for (const d of s.daily) io.print(`${d.day}  ${String(d.signups).padStart(8)}  ${String(d.signins).padStart(8)}  ${String(d.downloads).padStart(22)}  ${String(d.publicDownloads).padStart(7)}`);
    io.print("downloads per version (every row still kept, 12 months):");
    for (const v of s.versions) io.print(versionLine(v));
    if (s.versions.length === 0) io.print("    none");
  },

  /**
   * One address's sign-ins and downloads with their times (#203), read only, newest first, for every
   * account that holds the address. The data is src/stats.mjs `readActivity`, as the admin route answers it.
   */
  async activity(io, parsed) {
    const email = emailArg(parsed);
    const r = await readActivity(io.sql, email);
    if (r.accounts.length === 0) {
      io.print(`No account for ${email}. It appears once that person has signed in.`);
      return;
    }
    const minute = (isoTime) => `${isoTime.slice(0, 16)}Z`;
    for (const a of r.accounts) {
      io.print(`${email}: ${safe(a.status)}, signed up ${a.createdAt.slice(0, 10)}`);
      io.print(`  ${a.signins.length} sign-in${a.signins.length === 1 ? "" : "s"}`);
      for (const s of a.signins) io.print(`    ${minute(s.at)}  ${safe(s.client)}`);
      io.print(`  ${a.downloads.length} download${a.downloads.length === 1 ? "" : "s"}`);
      for (const d of a.downloads) io.print(`    ${minute(d.at)}  ${safe(d.client).padEnd(5)}  ${safe(d.file)}`);
    }
  },

  async takedown(io, parsed) {
    const id = parsed.args[0];
    if (parsed.args.length !== 1 || !ID_PATTERN.test(id)) throw usage("give one share id (22 characters)");
    const rows = await io.sql(`SELECT id, kept FROM shares WHERE id = ${quote(id)}`);
    if (!parsed.yes) throw needsYes(`This deletes share ${id}${rows.length ? "" : " (no record of it; both possible objects would be deleted)"}.`);
    const now = io.now();
    // Revoked first, so it stops opening at once; the bytes next; and only then is the record marked
    // as having no bytes, so a failed delete is left for the sweep to finish.
    await io.sql(`UPDATE shares SET revoked_at = COALESCE(revoked_at, ${now}) WHERE id = ${quote(id)}`);
    // Without a record the prefix is unknown: delete under both, so nothing can be left behind.
    for (const k of rows.length ? [key(rows[0])] : [`exp/${id}`, `keep/${id}`]) await io.r2Delete(k);
    await io.sql(`UPDATE shares SET bytes_deleted_at = ${now} WHERE id = ${quote(id)}`);
    io.print(`took down ${id}`);
  },
};

/** Runs one admin command. Throws AdminError (with its exit code) for anything it will not do. */
export async function runAdmin(parsed, io) {
  const command = Object.hasOwn(commands, parsed.command) ? commands[parsed.command] : null;
  if (!command) throw usage(USAGE);
  // A ban is for the address, so for every account that holds it; the other commands have no account to pick.
  if (parsed.id !== null && !TAKES_ID.includes(parsed.command)) throw usage(`${parsed.command} does not take --id${parsed.command === "ban" || parsed.command === "unban" ? ": a ban is for the address, whichever accounts hold it" : ""}`);
  await command(io, parsed);
}
