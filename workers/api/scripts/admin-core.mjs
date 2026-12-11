// admin-core.mjs: what the owner's admin commands do, with no knowledge of how SQL or R2 is reached:
// admin.mjs hands it `io` (run one SQL statement, delete one R2 object, fetch, print), and the tests hand
// it the local D1 and R2. `wrangler d1 execute` takes no bound parameters, so every value that goes into
// SQL here is validated to a narrow shape first and then quoted.
import { ID_PATTERN, normalEmail } from "../src/util.mjs";

export class AdminError extends Error {
  constructor(message, exit = 1) {
    super(message);
    this.exit = exit;
  }
}
/** A destructive command without --yes: exit 3, after saying what it would do. */
const needsYes = (what) => new AdminError(`${what}\nNothing was changed. Run it again with --yes to do it.`, 3);
const usage = (message) => new AdminError(message, 64);

export const USAGE = `usage: node scripts/admin.mjs <command> [--config <wrangler config>] [--local [--persist-to <dir>]] [--yes]
  accounts [pending|approved|suspended|banned]   list accounts (the approval list)
  approve <email>        let the account share (it must have signed in once)
  suspend <email>        pause sharing; its shares stay
  unsuspend <email>      back to approved
  ban <email> --yes      final: its shares are deleted at once
  delete <email> --yes   delete the account, its shares and its Supabase user
  quota <email> [--max-share-bytes N] [--shares-per-day N] [--max-total-bytes N]
                [--uploads-per-minute N] [--can-keep yes|no]   (N or "default"; no option: show)
  reports [--limit N]    the newest reports
  takedown <id> --yes    delete one share's bytes at once`;

/** A SQL string literal. Values are validated before they get here; this is the second lock. */
export const quote = (value) => `'${String(value).replace(/'/g, "''")}'`;

const QUOTA_OPTIONS = Object.freeze({
  "--max-share-bytes": "max_share_bytes",
  "--shares-per-day": "shares_per_day",
  "--max-total-bytes": "max_total_bytes",
  "--uploads-per-minute": "uploads_per_minute",
});
const STATUSES = Object.freeze(["pending", "approved", "suspended", "banned"]);

/** Splits argv into the command, its positional arguments and its options. */
export function parseArgs(argv) {
  const out = { command: null, args: [], yes: false, local: false, persistTo: null, config: null, options: {} };
  const valued = new Set([...Object.keys(QUOTA_OPTIONS), "--can-keep", "--limit", "--persist-to", "--config"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--yes") out.yes = true;
    else if (a === "--local") out.local = true;
    else if (valued.has(a)) {
      if (i + 1 >= argv.length) throw usage(`${a} needs a value`);
      const v = argv[++i];
      if (a === "--persist-to") out.persistTo = v;
      else if (a === "--config") out.config = v;
      else out.options[a] = v;
    } else if (a.startsWith("--")) throw usage(`unknown option ${a}`);
    else if (out.command === null) out.command = a;
    else out.args.push(a);
  }
  return out;
}

function emailArg(parsed) {
  const email = normalEmail(parsed.args[0]);
  if (!email || parsed.args.length !== 1) throw usage("give one email address");
  return email;
}

async function accountByEmail(io, email) {
  const rows = await io.sql(`SELECT id, email, status FROM accounts WHERE email = ${quote(email)}`);
  if (rows.length === 0) throw new AdminError(`No account for ${email}. It appears once that person has signed in.`);
  if (rows.length > 1) throw new AdminError(`${rows.length} accounts share ${email}; settle that in D1 by id first.`);
  // The id came from our own table, but it goes back into SQL: hold it to an id's shape.
  if (!/^[A-Za-z0-9-]{1,64}$/.test(rows[0].id)) throw new AdminError("That account's id has an unexpected shape.");
  return rows[0];
}

const key = (share) => `${share.kept ? "keep" : "exp"}/${share.id}`;

/** Deletes the bytes of an account's shares that still have them, and marks them. */
async function deleteBytes(io, where, now) {
  const shares = await io.sql(`SELECT id, kept FROM shares WHERE ${where} AND bytes_deleted_at IS NULL`);
  for (const s of shares) {
    if (!ID_PATTERN.test(s.id)) continue;
    await io.r2Delete(key(s));
    await io.sql(`UPDATE shares SET bytes_deleted_at = ${now} WHERE id = ${quote(s.id)}`);
  }
  return shares.length;
}

const commands = {
  async accounts(io, parsed) {
    const status = parsed.args[0];
    if (status !== undefined && !STATUSES.includes(status)) throw usage(`status is one of ${STATUSES.join(", ")}`);
    const rows = await io.sql(`SELECT email, status, can_keep, created_at FROM accounts${status ? ` WHERE status = ${quote(status)}` : ""} ORDER BY created_at`);
    for (const r of rows) io.print(`${r.status.padEnd(9)} ${new Date(r.created_at * 1000).toISOString().slice(0, 10)} ${r.email}${r.can_keep ? " (may keep)" : ""}`);
    io.print(`${rows.length} account${rows.length === 1 ? "" : "s"}`);
  },

  async approve(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed));
    if (account.status === "banned") throw new AdminError("That account is banned, and a ban is final.");
    await io.sql(`UPDATE accounts SET status = 'approved' WHERE id = ${quote(account.id)}`);
    io.print(`approved ${account.email} (was ${account.status})`);
  },

  async suspend(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed));
    if (account.status === "banned") throw new AdminError("That account is banned, and a ban is final.");
    await io.sql(`UPDATE accounts SET status = 'suspended' WHERE id = ${quote(account.id)}`);
    io.print(`suspended ${account.email} (was ${account.status}); its shares stay`);
  },

  async unsuspend(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed));
    if (account.status !== "suspended") throw new AdminError(`That account is ${account.status}, not suspended.`);
    await io.sql(`UPDATE accounts SET status = 'approved' WHERE id = ${quote(account.id)}`);
    io.print(`unsuspended ${account.email}: approved`);
  },

  async ban(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed));
    if (!parsed.yes) throw needsYes(`This bans ${account.email} for good and deletes every share it made.`);
    const now = io.now();
    // The status first: from this statement on, none of its shares opens.
    await io.sql(`UPDATE accounts SET status = 'banned' WHERE id = ${quote(account.id)}`);
    await io.sql(`UPDATE shares SET revoked_at = ${now} WHERE account_id = ${quote(account.id)} AND revoked_at IS NULL`);
    const n = await deleteBytes(io, `account_id = ${quote(account.id)}`, now);
    io.print(`banned ${account.email}; ${n} share${n === 1 ? "" : "s"} deleted`);
  },

  async delete(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed));
    if (!parsed.yes) throw needsYes(`This deletes ${account.email}: the account, every share it made and its sign-in.`);
    await io.deleteUser(account.id);
    const n = await deleteBytes(io, `account_id = ${quote(account.id)}`, io.now());
    await io.sql(`DELETE FROM shares WHERE account_id = ${quote(account.id)}`);
    await io.sql(`DELETE FROM accounts WHERE id = ${quote(account.id)}`);
    io.print(`deleted ${account.email}; ${n} share${n === 1 ? "" : "s"} deleted`);
  },

  async quota(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed));
    const sets = [];
    for (const [option, column] of Object.entries(QUOTA_OPTIONS)) {
      const v = parsed.options[option];
      if (v === undefined) continue;
      if (v === "default") sets.push(`${column} = NULL`);
      else if (/^[1-9]\d{0,11}$/.test(v)) sets.push(`${column} = ${v}`);
      else throw usage(`${option} takes a whole number above 0, or "default"`);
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

  async takedown(io, parsed) {
    const id = parsed.args[0];
    if (parsed.args.length !== 1 || !ID_PATTERN.test(id)) throw usage("give one share id (22 characters)");
    const rows = await io.sql(`SELECT id, kept FROM shares WHERE id = ${quote(id)}`);
    if (!parsed.yes) throw needsYes(`This deletes share ${id}${rows.length ? "" : " (no record of it; both possible objects would be deleted)"}.`);
    const now = io.now();
    await io.sql(`UPDATE shares SET revoked_at = COALESCE(revoked_at, ${now}), bytes_deleted_at = ${now} WHERE id = ${quote(id)}`);
    // Without a record the prefix is unknown: delete under both, so nothing can be left behind.
    for (const k of rows.length ? [key(rows[0])] : [`exp/${id}`, `keep/${id}`]) await io.r2Delete(k);
    io.print(`took down ${id}`);
  },
};

/** Runs one admin command. Throws AdminError (with its exit code) for anything it will not do. */
export async function runAdmin(parsed, io) {
  const command = Object.hasOwn(commands, parsed.command) ? commands[parsed.command] : null;
  if (!command) throw usage(USAGE);
  await command(io, parsed);
}
