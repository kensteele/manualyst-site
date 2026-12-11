// admin.mjs: the owner's admin commands for the Worker's accounts and shares (approve, suspend, ban,
// delete, quota, reports, takedown; admin-core.mjs has what each does). It reaches D1 and R2 only through
// the project's own wrangler (`d1 execute`, `r2 object delete`), started with an argv array, never a
// shell. Wrangler reads CLOUDFLARE_API_TOKEN from the environment by itself: this script never reads it
// for use, never puts it on argv and never prints it. When a command really changes an account's status
// it emails the person one notice through Resend's HTTP API (emails/notices.mjs has the words), with
// RESEND_API_KEY from the environment only: never argv, never printed. --local works on wrangler's local state (tests, and
// trying a command out); without it every command is --remote, the real database and bucket.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { AdminError, USAGE, parseArgs, runAdmin } from "./admin-core.mjs";
import { FROM, renderNotice } from "../emails/notices.mjs";
import { normalEmail } from "../src/util.mjs";

export const DATABASE = "manualyst-api";
export const BUCKET = "manualyst-shares";
/** Where an account notice is sent (#201). A constant: no flag or environment variable moves it. */
export const RESEND_EMAILS = "https://api.resend.com/emails";
/** Where a reply to a notice goes unless NOTICE_REPLY_TO says otherwise: the support mailbox, read by a person. */
export const DEFAULT_REPLY_TO = "support@manualyst.com";

/**
 * A notice's Reply-To, from the environment: {address} or {error}. Unset: the support mailbox. Set to an
 * address: that address. Set and empty (or only spaces): none, and the notice then says that replies are
 * not read. Empty is the way to say none because the variable is the one place a Reply-To is chosen: a
 * flag beside it would be a second.
 */
export function replyToFor(env) {
  const set = env.NOTICE_REPLY_TO;
  if (set === undefined) return { address: DEFAULT_REPLY_TO };
  if (String(set).trim() === "") return { address: null };
  const address = normalEmail(set);
  return address ? { address } : { error: "NOTICE_REPLY_TO is not an email address." };
}

/** The exit code when the change was made and its notice was not sent. */
export const NOTICE_FAILED = 4;
const NOTICE_TIMEOUT_MS = 30_000;
const ROOT = join(import.meta.dirname, "..");

/** The argv (after `wrangler`) that runs one SQL statement and answers JSON. */
export function d1Args(sql, { local = false, persistTo = null, config = null } = {}) {
  return ["d1", "execute", DATABASE, ...where({ local, persistTo, config }), "--json", "--yes", "--command", sql];
}

/** The argv (after `wrangler`) that deletes one object. */
export function r2Args(key, { local = false, persistTo = null, config = null } = {}) {
  return ["r2", "object", "delete", `${BUCKET}/${key}`, ...where({ local, persistTo, config })];
}

// --config names the wrangler file with the real database id (the committed one holds a placeholder).
function where({ local, persistTo, config }) {
  return [local ? "--local" : "--remote", ...(local && persistTo ? ["--persist-to", persistTo] : []), ...(config ? ["--config", config] : [])];
}

/** Text safe to print: every secret this process could know of is cut out of it. */
export function scrub(text, env = process.env) {
  let out = String(text);
  for (const name of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_ACCESS_TOKEN", "RESEND_API_KEY"]) {
    if (env[name] && env[name].length >= 8) out = out.split(env[name]).join("[hidden]");
  }
  return out;
}

function wrangler(args) {
  // The project's own wrangler, by its file: never a bare name looked up on PATH.
  const pkg = createRequire(import.meta.url).resolve("wrangler/package.json");
  const bin = join(dirname(pkg), "bin", "wrangler.js");
  const r = spawnSync(process.execPath, [bin, ...args], {
    cwd: ROOT,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error || r.status !== 0) {
    const said = scrub(`${r.stderr || ""}\n${r.stdout || ""}`).trim().split("\n").slice(-12).join("\n");
    throw new AdminError(`wrangler ${args.slice(0, 3).join(" ")} failed:\n${said}`);
  }
  return r.stdout;
}

/** The rows of `wrangler d1 execute --json`'s answer: a list with one entry per statement. */
export function rowsOf(stdout) {
  const at = stdout.indexOf("[");
  if (at < 0) throw new AdminError("wrangler d1 execute answered without JSON.");
  const parsed = JSON.parse(stdout.slice(at));
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  return (first && first.results) || [];
}

/**
 * The `io` admin-core needs, built on wrangler. `run`, `fetch`, `print`, `now` (the clock, in seconds)
 * and `render` (a notice's bodies) can be replaced in tests; none of them is a flag or an env var.
 */
export function makeIo(parsed, { run = wrangler, fetch = globalThis.fetch, env = process.env, print = console.log, now = () => Math.floor(Date.now() / 1000), render = renderNotice } = {}) {
  const target = { local: parsed.local, persistTo: parsed.persistTo, config: parsed.config };
  // A notice goes out for a real (--remote) change unless --no-email; a --local run sends none unless
  // --email asks, so trying a command out never writes to a real person.
  // `notice` is the send itself, asked for by hand, so it goes whatever --local says.
  const byHand = parsed.command === "notice";
  const wantsEmail = byHand || (!parsed.noEmail && (!parsed.local || parsed.email));
  /** Everything a send needs, or `error`: the sentence saying what is missing. Reaches no service. */
  const prepare = (kind) => {
    const key = env.RESEND_API_KEY;
    if (!key) return { error: `This emails the person a notice, and RESEND_API_KEY is not set: set it in the environment first${byHand ? "" : ", or pass --no-email to send none"}.` };
    const reply = replyToFor(env);
    if (reply.error) return { error: reply.error };
    const replyTo = reply.address;
    try {
      return { kind, key, replyTo, notice: render(kind, { replies: Boolean(replyTo) }) };
    } catch {
      return { error: "The notice could not be built from emails/code.html and emails/notices.mjs." };
    }
  };
  let prepared = null;
  return {
    /**
     * Before a status changes: stops, with nothing changed, when its notice could not be sent from here.
     * The notice is built here too, so a broken template is found before the change, not after it.
     */
    notifyReady(kind) {
      if (!wantsEmail) return;
      const p = prepare(kind);
      if (p.error) throw new AdminError(`${p.error} ${byHand ? "Nothing was sent." : "Nothing was changed."}`);
      prepared = p;
    },
    /**
     * The notice for a change that is already made. A failure is exit 4 and says the change stands: the
     * owner has to know the person was not told, and running the command again would be a repeat, which
     * sends nothing, so the line names the command that sends it by hand. Only the HTTP status is
     * reported, never the service's words.
     */
    async notify(kind, to) {
      if (!wantsEmail) return;
      const byHandLine = `npm run admin -- notice ${kind} ${to} --yes`;
      /** What is left to do, for a send that failed (`told` false) or that may have gone anyway (null). */
      const after = (told) => {
        const whether = told === null ? "may not have been told" : "was not told";
        if (byHand) return `No account was changed, and ${to} ${whether}.`;
        return `The change above stands, but ${to} ${whether}. Running the command again will not send the notice: ${told === null ? "if it did not arrive" : "once the cause is fixed"}, send it with \`${byHandLine}\`.`;
      };
      // A ban does not check first (it must not wait on mail settings), so the notice is prepared here.
      const p = prepared && prepared.kind === kind ? prepared : prepare(kind);
      if (p.error) throw new AdminError(`No notice was sent. ${p.error} ${after(false)}`, NOTICE_FAILED);
      const { subject, html, text } = p.notice;
      let r;
      try {
        r = await fetch(RESEND_EMAILS, {
          method: "POST",
          // The service refuses a request with no User-Agent (its 403, code 1010).
          headers: { authorization: `Bearer ${p.key}`, "content-type": "application/json", "user-agent": "manualyst-admin" },
          body: JSON.stringify({ from: FROM, to: [to], subject, html, text, ...(p.replyTo ? { reply_to: p.replyTo } : {}) }),
          // A send that hangs must not hold the terminal after the change is made.
          signal: AbortSignal.timeout(NOTICE_TIMEOUT_MS),
        });
      } catch (err) {
        // Cut off while waiting for the answer: the request may have been taken, so "not told" would be a guess.
        if (err && (err.name === "TimeoutError" || err.name === "AbortError")) throw new AdminError(`The mail service did not answer in time, so the notice may or may not have been sent. ${after(null)}`, NOTICE_FAILED);
        throw new AdminError(`The notice could not be sent: the mail service could not be reached. ${after(false)}`, NOTICE_FAILED);
      }
      if (!r.ok) throw new AdminError(`The notice was not sent: the mail service answered HTTP ${r.status}. ${after(false)}`, NOTICE_FAILED);
      print(scrub(`emailed ${to}: ${subject}`, env));
    },
    now,
    print: (line) => print(scrub(line, env)),
    sql: async (sql) => rowsOf(run(d1Args(sql, target))),
    r2Delete: async (key) => {
      run(r2Args(key, target));
    },
    /** Before a delete changes anything: can the Supabase user be deleted from here at all? */
    canDeleteUser() {
      if (parsed.local) return;
      if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) throw new AdminError("Deleting an account also deletes its Supabase user: set SUPABASE_URL and SUPABASE_SECRET_KEY in the environment first. Nothing was changed.");
    },
    async deleteUser(sub) {
      if (parsed.local) {
        print("local: the Supabase user is not touched");
        return;
      }
      const url = env.SUPABASE_URL;
      const secret = env.SUPABASE_SECRET_KEY;
      // By now the account's shares are revoked (they stop opening first); the account itself is intact.
      const left = "The account's shares are revoked and the account is still there: run the command again.";
      let r;
      try {
        r = await fetch(`${url.replace(/\/+$/, "")}/auth/v1/admin/users/${encodeURIComponent(sub)}`, { method: "DELETE", headers: { apikey: secret, authorization: `Bearer ${secret}` } });
      } catch {
        throw new AdminError(`Supabase could not be reached. ${left}`);
      }
      if (!r.ok && r.status !== 404) throw new AdminError(`Supabase refused to delete the user (HTTP ${r.status}). ${left}`);
    },
  };
}

export async function main(argv, deps = {}) {
  const print = deps.print || console.log;
  const printError = deps.printError || console.error;
  try {
    const parsed = parseArgs(argv);
    if (!parsed.command || parsed.command === "help") {
      print(USAGE);
      return parsed.command ? 0 : 64;
    }
    if (parsed.persistTo && !parsed.local) throw new AdminError("--persist-to goes with --local", 64);
    await runAdmin(parsed, makeIo(parsed, deps));
    return 0;
  } catch (err) {
    if (err instanceof AdminError) {
      printError(scrub(err.message, deps.env || process.env));
      return err.exit;
    }
    // Not the message: an unexpected error could carry anything.
    printError(`admin: unexpected ${err && err.constructor ? err.constructor.name : "error"}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main(process.argv.slice(2)));
