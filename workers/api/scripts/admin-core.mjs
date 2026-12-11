// admin-core.mjs: what the owner's admin commands do, with no knowledge of how SQL or R2 is reached:
// admin.mjs hands it `io` (run one SQL statement, delete one R2 object, fetch, print), and the tests hand
// it the local D1 and R2. `wrangler d1 execute` takes no bound parameters, so every value that goes into
// SQL here is validated to a narrow shape first and then quoted.
import { ID_PATTERN, normalEmail, sha256Hex } from "../src/util.mjs";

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
  suspend <email>        pause an approved account's sharing; its shares stay
  unsuspend <email>      back to approved
  ban <email> --yes      its shares are deleted at once, and the address stays banned after a delete
  unban <email>          forget the ban; an account it had goes back to pending
  delete <email> --yes   delete the account, its shares and its Supabase user
  quota <email> [--max-share-bytes N] [--shares-per-day N] [--max-total-bytes N]
                [--uploads-per-minute N] [--can-keep yes|no]   (N or "default"; no option: show)
  reports [--limit N]    the newest reports
  takedown <id> --yes    delete one share's bytes at once
When two accounts hold one address, add --id <account id> (the command lists them).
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
const ACCOUNT_ID = /^[A-Za-z0-9-]{1,64}$/;

/** Splits argv into the command, its positional arguments and its options. */
export function parseArgs(argv) {
  const out = { command: null, args: [], yes: false, local: false, persistTo: null, config: null, id: null, options: {} };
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
    else if (valued.has(a)) {
      if (i + 1 >= argv.length) throw usage(`${a} needs a value`);
      const v = argv[++i];
      if (a === "--persist-to") out.persistTo = v;
      else if (a === "--config") out.config = v;
      else if (a === "--id") out.id = v;
      else out.options[a] = v;
    }
    // A share id is base64url and an address's name part may hold "-": either can start with "--".
    else if (a.startsWith("--") && !ID_PATTERN.test(a) && !normalEmail(a)) throw usage(`unknown option ${a}`);
    else positional(a);
  }
  if (out.id !== null && !ACCOUNT_ID.test(out.id)) throw usage("--id takes an account id");
  return out;
}

function emailArg(parsed) {
  const email = normalEmail(parsed.args[0]);
  if (!email || parsed.args.length !== 1) throw usage("give one email address");
  return email;
}

const day = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);

/** The accounts holding this address (one, almost always), narrowed by --id. Ids are held to an id's shape. */
async function accountsByEmail(io, email, parsed) {
  const rows = await io.sql(`SELECT id, email, status, created_at FROM accounts WHERE email = ${quote(email)} ORDER BY created_at, id`);
  // The ids came from our own table, but they go back into SQL.
  for (const r of rows) if (!ACCOUNT_ID.test(r.id)) throw new AdminError("An account's id has an unexpected shape.");
  return parsed.id === null ? rows : rows.filter((r) => r.id === parsed.id);
}

/** The one account a command acts on. Two rows for one address: the command says which, and asks for --id. */
async function accountByEmail(io, email, parsed) {
  const rows = await accountsByEmail(io, email, parsed);
  if (rows.length === 0) throw new AdminError(parsed.id ? `No account ${parsed.id} for ${email}.` : `No account for ${email}. It appears once that person has signed in.`);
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

const banHash = async (email) => quote(await sha256Hex(email));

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
    await io.sql(`UPDATE accounts SET status = 'approved' WHERE id = ${quote(account.id)}`);
    io.print(`approved ${account.email} (was ${account.status})`);
  },

  async suspend(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed), parsed);
    // Only an approved account: unsuspend puts an account back to approved, so suspending a pending
    // one and lifting it again would approve it by the back door.
    if (account.status !== "approved") throw new AdminError(`That account is ${account.status}; only an approved account can be suspended.`);
    await io.sql(`UPDATE accounts SET status = 'suspended' WHERE id = ${quote(account.id)}`);
    io.print(`suspended ${account.email}; its shares stay`);
  },

  async unsuspend(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed), parsed);
    if (account.status !== "suspended") throw new AdminError(`That account is ${account.status}, not suspended.`);
    await io.sql(`UPDATE accounts SET status = 'approved' WHERE id = ${quote(account.id)}`);
    io.print(`unsuspended ${account.email}: approved`);
  },

  async ban(io, parsed) {
    const email = emailArg(parsed);
    const rows = await accountsByEmail(io, email, parsed);
    if (!parsed.yes) throw needsYes(`This bans ${email} and deletes every share it made (${rows.length} account${rows.length === 1 ? "" : "s"} now).`);
    const now = io.now();
    // The address first, by its hash: the ban holds for an account made later, and after a delete.
    await io.sql(`INSERT OR IGNORE INTO banned_emails (hash, banned_at) VALUES (${await banHash(email)}, ${now})`);
    let n = 0;
    for (const account of rows) {
      // The status next: from this statement on, none of its shares opens.
      await io.sql(`UPDATE accounts SET status = 'banned' WHERE id = ${quote(account.id)}`);
      await io.sql(`UPDATE shares SET revoked_at = ${now} WHERE account_id = ${quote(account.id)} AND revoked_at IS NULL`);
      n += await deleteBytes(io, `account_id = ${quote(account.id)}`, now);
    }
    io.print(`banned ${email}; ${n} share${n === 1 ? "" : "s"} deleted${rows.length === 0 ? " (no account yet: one made for this address will start banned)" : ""}`);
  },

  async unban(io, parsed) {
    const email = emailArg(parsed);
    await io.sql(`DELETE FROM banned_emails WHERE hash = ${await banHash(email)}`);
    const rows = (await accountsByEmail(io, email, parsed)).filter((r) => r.status === "banned");
    // Back to pending, not approved: sharing again takes a fresh `approve`.
    for (const account of rows) await io.sql(`UPDATE accounts SET status = 'pending' WHERE id = ${quote(account.id)}`);
    io.print(`unbanned ${email}${rows.length ? `; ${rows.length} account${rows.length === 1 ? "" : "s"} back to pending` : ""}`);
  },

  async delete(io, parsed) {
    const account = await accountByEmail(io, emailArg(parsed), parsed);
    if (!parsed.yes) throw needsYes(`This deletes ${account.email}: the account, every share it made and its sign-in.`);
    // Stops here, with nothing changed, when the sign-in could not be deleted from this machine at all.
    if (io.canDeleteUser) io.canDeleteUser();
    const now = io.now();
    // The same order as the Worker's own delete (src/accounts.mjs): shares stop opening, the sign-in
    // goes, the row goes and its id is remembered, then the bytes and the records.
    await io.sql(`UPDATE shares SET revoked_at = COALESCE(revoked_at, ${now}) WHERE account_id = ${quote(account.id)}`);
    if (account.status === "banned") await io.sql(`INSERT OR IGNORE INTO banned_emails (hash, banned_at) VALUES (${await banHash(account.email)}, ${now})`);
    await io.deleteUser(account.id);
    await io.sql(`INSERT OR REPLACE INTO deleted_accounts (id, deleted_at) VALUES (${quote(account.id)}, ${now})`);
    await io.sql(`DELETE FROM accounts WHERE id = ${quote(account.id)}`);
    const n = await deleteBytes(io, `account_id = ${quote(account.id)}`, now);
    await io.sql(`DELETE FROM shares WHERE account_id = ${quote(account.id)}`);
    io.print(`deleted ${account.email}; ${n} share${n === 1 ? "" : "s"} deleted`);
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
  await command(io, parsed);
}
