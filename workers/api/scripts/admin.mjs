// admin.mjs: the owner's admin commands for the Worker's accounts and shares (approve, suspend, ban,
// delete, quota, reports, takedown; admin-core.mjs has what each does). It reaches D1 and R2 only through
// the project's own wrangler (`d1 execute`, `r2 object delete`), started with an argv array, never a
// shell. Wrangler reads CLOUDFLARE_API_TOKEN from the environment by itself: this script never reads it
// for use, never puts it on argv and never prints it. --local works on wrangler's local state (tests, and
// trying a command out); without it every command is --remote, the real database and bucket.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { AdminError, USAGE, parseArgs, runAdmin } from "./admin-core.mjs";

export const DATABASE = "manualyst-api";
export const BUCKET = "manualyst-shares";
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
  for (const name of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_KEY", "SUPABASE_SECRET_KEY"]) {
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

/** The `io` admin-core needs, built on wrangler. `run`, `fetch` and `print` can be replaced in tests. */
export function makeIo(parsed, { run = wrangler, fetch = globalThis.fetch, env = process.env, print = console.log } = {}) {
  const target = { local: parsed.local, persistTo: parsed.persistTo, config: parsed.config };
  return {
    now: () => Math.floor(Date.now() / 1000),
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
