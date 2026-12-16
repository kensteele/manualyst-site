// admin.test.mjs: the admin script's own side (scripts/admin.mjs): the wrangler argv it builds (an array,
// --remote unless --local), its exit codes, that no secret it could know is ever printed, and one real
// run of the script against wrangler's local D1 and R2 in a temporary folder. What each command does to
// the data is tested in ../accounts.test.mjs.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { BUCKET, DATABASE, d1Args, main, makeIo, r2Args, rowsOf, scrub } from "../../scripts/admin.mjs";
import { parseArgs } from "../../scripts/admin-core.mjs";

const ROOT = join(import.meta.dirname, "..", "..");
const TOKEN = "cf-token-marker-0123456789abcdef";
const SECRET = "sb-secret-marker-0123456789abcdef";

describe("the wrangler commands it builds", () => {
  it("d1 execute: the real database unless --local, one statement, JSON out", () => {
    expect(DATABASE).toBe("manualyst-api");
    expect(d1Args("SELECT 1")).toEqual(["d1", "execute", "manualyst-api", "--remote", "--json", "--yes", "--command", "SELECT 1"]);
    expect(d1Args("SELECT 1", { local: true })).toEqual(["d1", "execute", "manualyst-api", "--local", "--json", "--yes", "--command", "SELECT 1"]);
    expect(d1Args("SELECT 1", { local: true, persistTo: "/tmp/x" })).toEqual(["d1", "execute", "manualyst-api", "--local", "--persist-to", "/tmp/x", "--json", "--yes", "--command", "SELECT 1"]);
    // --persist-to never rides along with --remote.
    expect(d1Args("SELECT 1", { persistTo: "/tmp/x" })).not.toContain("--persist-to");
  });

  it("r2 object delete: the shares bucket, --remote unless --local", () => {
    expect(BUCKET).toBe("manualyst-shares");
    expect(r2Args("exp/abc")).toEqual(["r2", "object", "delete", "manualyst-shares/exp/abc", "--remote"]);
    expect(r2Args("keep/abc", { local: true, persistTo: "/tmp/x" })).toEqual(["r2", "object", "delete", "manualyst-shares/keep/abc", "--local", "--persist-to", "/tmp/x"]);
  });

  it("--config names the owner's wrangler file (the one with the real database id) on every wrangler call", async () => {
    expect(d1Args("SELECT 1", { config: "wrangler.deploy.jsonc" })).toEqual(["d1", "execute", "manualyst-api", "--remote", "--config", "wrangler.deploy.jsonc", "--json", "--yes", "--command", "SELECT 1"]);
    expect(r2Args("exp/abc", { config: "wrangler.deploy.jsonc" })).toEqual(["r2", "object", "delete", "manualyst-shares/exp/abc", "--remote", "--config", "wrangler.deploy.jsonc"]);
    const ran = [];
    const exit = await main(["accounts", "--config", "wrangler.deploy.jsonc"], { run: (args) => (ran.push(args), "[]"), print: () => {}, printError: () => {} });
    expect(exit).toBe(0);
    expect(ran[0].slice(3, 6)).toEqual(["--remote", "--config", "wrangler.deploy.jsonc"]);
    expect(parseArgs(["accounts"]).config).toBeNull();
  });

  it("the script starts wrangler by file with an argv array: no shell, no bare program name", () => {
    const text = readFileSync(join(ROOT, "scripts", "admin.mjs"), "utf8");
    expect(text).toContain("spawnSync(process.execPath, [bin, ...args]");
    expect(text).not.toMatch(/shell:\s*true/);
    expect(text).not.toMatch(/\bexec(Sync)?\(/);
    // The API token is wrangler's to read from the environment: this script only ever masks it.
    expect(text.match(/CLOUDFLARE_API_TOKEN/g).length).toBe(2);
  });

  it("reads the rows out of wrangler's JSON, whatever is printed before it", () => {
    expect(rowsOf('[{"results":[{"n":1}],"success":true,"meta":{}}]')).toEqual([{ n: 1 }]);
    expect(rowsOf('a banner line\n[{"results":[],"success":true}]')).toEqual([]);
    expect(() => rowsOf("no json here")).toThrow();
    // Strict, for the statement whose rows say whether it changed anything: no list of rows is not "no rows".
    expect(rowsOf('[{"results":[],"success":true}]', { strict: true })).toEqual([]);
    expect(rowsOf('[{"results":[{"id":"a"}]}]', { strict: true })).toEqual([{ id: "a" }]);
    for (const answer of ["[]", "[{}]", "[null]", '[{"success":true}]', '[{"results":null}]', '[{"results":{}}]', '[{"results":[],"success":false}]']) expect(() => rowsOf(answer, { strict: true }), answer).toThrow("cannot be read");
  });

  it("a change (#208) is made when wrangler gives its row back; no row is exit 1, an answer that cannot be read exit 4, and neither sends a notice", async () => {
    const account = { id: "sub-1", email: "person@example.com", status: "pending", created_at: 1765324800 };
    const fetched = [];
    // `answer` is what wrangler prints for the statement that sets the status.
    const go = async (answer) => {
      const errors = [];
      const out = [];
      const exit = await main(["approve", "person@example.com"], {
        run: (args) => (args.at(-1).startsWith("SELECT id, email") ? JSON.stringify([{ results: [account], success: true }]) : answer()),
        fetch: async (url) => (fetched.push(url), new Response("{}")),
        env: { RESEND_API_KEY: "re_test-key-0123456789" },
        print: (l) => out.push(l),
        printError: (l) => errors.push(l),
      });
      return { exit, errors: errors.join("\n"), out: out.join("\n") };
    };
    const lost = await go(() => '[{"results":[],"success":true}]');
    expect(lost.exit).toBe(1);
    expect(lost.errors).toContain("person@example.com was not changed here: the account was pending when this command read it, and has been changed or deleted since.");
    expect(lost.out).toBe("");
    for (const answer of [() => "[]", () => '[{"success":true}]', () => '[{"results":[{"id":', () => "done", () => { throw new TypeError("marker"); }]) {
      const unknown = await go(answer);
      expect(unknown.exit, String(answer)).toBe(4);
      expect(unknown.errors, String(answer)).toContain("It is not known whether person@example.com was changed: it was pending and may be approved now. No notice was sent.");
      expect(unknown.errors, String(answer)).toContain("`npm run admin -- notice approved person@example.com --yes`");
      expect(unknown.errors, String(answer)).not.toContain("marker");
      expect(unknown.out, String(answer)).toBe("");
    }
    expect(fetched).toEqual([]);
    expect((await go(() => '[{"results":[{"id":"sub-1"}],"success":true,"meta":{"duration":0}}]')).exit).toBe(0);
    expect(fetched).toHaveLength(1);
  });
});

describe("main", () => {
  /** Runs main with a stand-in for wrangler that answers canned rows and records its argv. */
  async function run(argv, { rows = {}, env = {}, fetch } = {}) {
    const ran = [];
    const out = [];
    const errors = [];
    const exit = await main(argv, {
      run: (args) => {
        ran.push(args);
        const sql = args[0] === "d1" ? args.at(-1) : "";
        const match = Object.keys(rows).find((k) => sql.startsWith(k));
        return JSON.stringify([{ results: match ? rows[match] : [], success: true }]);
      },
      fetch: fetch || (async () => new Response("{}", { status: 200 })),
      env,
      print: (l) => out.push(l),
      printError: (l) => errors.push(l),
    });
    return { exit, ran, out, errors };
  }
  const account = { "SELECT id, email, status, created_at FROM accounts": [{ id: "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f", email: "person@example.com", status: "approved", created_at: 1765324800 }] };

  it("no command prints the usage and exits 64; an unknown one too", async () => {
    const none = await run([]);
    expect(none.exit).toBe(64);
    expect(none.out.join("\n")).toContain("usage: node scripts/admin.mjs");
    expect((await run(["nonsense"])).exit).toBe(64);
    expect((await run(["help"])).exit).toBe(0);
    expect((await run(["accounts", "--persist-to", "/tmp/x"])).exit).toBe(64);
  });

  it("every command is --remote by default and --local only when asked", async () => {
    // The look, the address's hold and the change, which answers with its row.
    const rows = { ...account, "UPDATE accounts SET status": [{ id: account["SELECT id, email, status, created_at FROM accounts"][0].id }] };
    const remote = await run(["suspend", "person@example.com", "--no-email"], { rows });
    expect(remote.exit).toBe(0);
    expect(remote.ran).toHaveLength(3);
    for (const args of remote.ran) expect(args).toContain("--remote");
    const local = await run(["suspend", "person@example.com", "--local"], { rows });
    expect(local.ran).toHaveLength(3);
    for (const args of local.ran) expect(args).toContain("--local");
  });

  it("a destructive command without --yes exits 3 and changes nothing", async () => {
    for (const argv of [["ban", "person@example.com"], ["delete", "person@example.com"], ["takedown", "q7Xb2LmN9pRtVw3yZa1cEf"]]) {
      const r = await run(argv, { rows: account });
      expect(r.exit, argv[0]).toBe(3);
      expect(r.errors.join("\n")).toContain("--yes");
      for (const args of r.ran) expect(args.at(-1), argv[0]).toMatch(/^SELECT /);
    }
  });

  it("delete: asks Supabase to delete the user with the secret key from the environment, before anything else", async () => {
    const seen = [];
    const fetch = async (url, init) => {
      seen.push({ url, init });
      return new Response("{}", { status: 200 });
    };
    const r = await run(["delete", "person@example.com", "--yes", "--no-email"], { rows: account, env: { SUPABASE_URL: "https://project.supabase.test/", SUPABASE_SECRET_KEY: SECRET }, fetch });
    expect(r.exit).toBe(0);
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe("https://project.supabase.test/auth/v1/admin/users/8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f");
    expect(seen[0].init).toMatchObject({ method: "DELETE", headers: { apikey: SECRET } });
    expect(JSON.stringify(r.ran)).not.toContain(SECRET);
    // The shares are revoked before Supabase is asked; the id is remembered as the row goes.
    expect(r.ran.map((a) => a.at(-1).split(" ").slice(0, 3).join(" "))).toEqual(["SELECT id, email,", "UPDATE shares SET", "INSERT OR REPLACE", "UPDATE shares SET", "DELETE FROM accounts", "DELETE FROM downloads", "SELECT id, kept", "DELETE FROM shares", "DELETE FROM signins"]);
  });

  it("delete: without the Supabase settings nothing changes; when Supabase refuses, the shares are revoked and the account stays", async () => {
    const missing = await run(["delete", "person@example.com", "--yes"], { rows: account });
    expect(missing.exit).toBe(1);
    expect(missing.errors.join("\n")).toContain("SUPABASE_SECRET_KEY");
    expect(missing.errors.join("\n")).toContain("Nothing was changed");
    expect(missing.ran).toHaveLength(1);
    const refused = await run(["delete", "person@example.com", "--yes", "--no-email"], { rows: account, env: { SUPABASE_URL: "https://project.supabase.test", SUPABASE_SECRET_KEY: SECRET }, fetch: async () => new Response(`denied ${SECRET}`, { status: 500 }) });
    expect(refused.exit).toBe(1);
    expect(refused.ran.map((a) => a.at(-1).split(" ")[0])).toEqual(["SELECT", "UPDATE"]);
    expect(refused.errors.join("\n")).toContain("the account is still there");
    expect(refused.errors.join("\n")).not.toContain(SECRET);
    // --local never touches Supabase.
    let called = 0;
    const local = await run(["delete", "person@example.com", "--yes", "--local"], { rows: account, fetch: async () => { called++; } });
    expect(local.exit).toBe(0);
    expect(called).toBe(0);
  });

  it("never prints a secret it could know of, even when wrangler or the data repeats one", async () => {
    const env = { CLOUDFLARE_API_TOKEN: TOKEN, SUPABASE_SECRET_KEY: SECRET };
    expect(scrub(`error: token ${TOKEN} rejected, key ${SECRET}`, env)).toBe("error: token [hidden] rejected, key [hidden]");
    const io = makeIo(parseArgs(["accounts"]), { env, print: (l) => l, run: () => "[]" });
    expect(io.print(`x ${TOKEN}`)).toBe("x [hidden]");
    const r = await run(["accounts"], { env, rows: { "SELECT email": [{ email: `${TOKEN}@example.com`, status: "pending", can_keep: 0, created_at: 1 }] } });
    expect(r.out.join("\n")).not.toContain(TOKEN);
    expect(JSON.stringify(r.ran)).not.toContain(TOKEN);
  });

  it("an unexpected failure prints its kind, not its message", async () => {
    const errors = [];
    const exit = await main(["accounts"], { run: () => { throw new TypeError(`boom ${TOKEN}`); }, print: () => {}, printError: (l) => errors.push(l) });
    expect(exit).toBe(1);
    expect(errors).toEqual(["admin: unexpected TypeError"]);
  });
});

describe("a real run against wrangler's local D1 and R2", () => {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-admin-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const wranglerBin = join(dirname(createRequire(import.meta.url).resolve("wrangler/package.json")), "bin", "wrangler.js");
  // No credentials reach these children: everything is --local.
  const env = { PATH: process.env.PATH, HOME: dir, CI: "true", WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true", CLOUDFLARE_API_TOKEN: TOKEN };
  const wrangler = (...args) => spawnSync(process.execPath, [wranglerBin, ...args], { cwd: ROOT, env, encoding: "utf8" });
  const admin = (...args) => spawnSync(process.execPath, [join(ROOT, "scripts", "admin.mjs"), ...args, "--local", "--persist-to", dir], { cwd: ROOT, env, encoding: "utf8" });
  const ID = "q7Xb2LmN9pRtVw3yZa1cEf";

  it("migrates, then approve, quota, ban and takedown do what they say, and the token is never printed", () => {
    const migrated = wrangler("d1", "migrations", "apply", DATABASE, "--local", "--persist-to", dir);
    expect(migrated.status, migrated.stderr + migrated.stdout).toBe(0);
    const seeded = wrangler(...d1Args(`INSERT INTO accounts (id, email, status, download_key, created_at) VALUES ('sub-1', 'person@example.com', 'pending', 'dk-1', 1765324800)`, { local: true, persistTo: dir }));
    expect(seeded.status, seeded.stderr).toBe(0);
    wrangler(...d1Args(`INSERT INTO shares (id, account_id, size, created_at, expires_at, delete_token_hash) VALUES ('${ID}', 'sub-1', 5, 1765324800, 4102444800, 'x')`, { local: true, persistTo: dir }));
    const file = join(dir, "bytes.bin");
    writeFileSync(file, "12345");
    const put = wrangler("r2", "object", "put", `${BUCKET}/exp/${ID}`, "--file", file, "--local", "--persist-to", dir);
    expect(put.status, put.stderr).toBe(0);

    const outputs = [];
    const run = (...args) => {
      const r = admin(...args);
      outputs.push(r.stdout, r.stderr);
      return r;
    };
    const approved = run("approve", "person@example.com");
    expect(approved.status, approved.stderr).toBe(0);
    expect(approved.stdout.trim()).toBe("approved person@example.com (was pending)");
    // The form the script reads a change from, as this wrangler prints it: the changed row's id, or an empty list.
    const set = (from) => rowsOf(wrangler(...d1Args(`UPDATE accounts SET status = 'approved' WHERE id = 'sub-1' AND status = '${from}' RETURNING id`, { local: true, persistTo: dir })).stdout, { strict: true });
    expect(set("approved")).toEqual([{ id: "sub-1" }]);
    expect(set("pending")).toEqual([]);
    const repeat = run("approve", "person@example.com");
    expect([repeat.status, repeat.stdout.includes("was approved already: nothing was changed")]).toEqual([0, true]);
    expect(run("accounts", "approved").stdout).toContain("approved  2025-12-10 person@example.com");
    expect(run("quota", "person@example.com", "--shares-per-day", "5").stdout).toContain("shares-per-day 5");
    expect(run("approve", "nobody@example.com").status).toBe(1);
    // The owner's stats (#203) through the real wrangler: migration 0004's table and column are there,
    // and the statements the Worker's admin routes run are ones `d1 execute` takes as they are.
    wrangler(...d1Args("INSERT INTO signins (account_id, at, client) VALUES ('sub-1', 1765368000, 'app')", { local: true, persistTo: dir }));
    wrangler(...d1Args("INSERT INTO downloads (account_id, version, file, at, exp, client) VALUES ('sub-1', '0.1.12', 'Manualyst-0.1.12-arm64.dmg', 1765368060, 1765368660, 'site')", { local: true, persistTo: dir }));
    wrangler(...d1Args("INSERT INTO public_downloads (version, file, at, exp, link, client) VALUES ('0.1.16', 'Manualyst-0.1.16-arm64.dmg', 1765368120, 1765368720, 'AAAAAAAAAAAAAAAAAAAAAA', 'site')", { local: true, persistTo: dir }));
    const stats = run("stats");
    expect(stats.status, stats.stderr).toBe(0);
    expect(stats.stdout.split("\n")[0]).toBe("accounts: 1 (0 pending, 1 approved, 0 suspended, 0 banned)");
    expect(stats.stdout.trim().split("\n").slice(-2).map((line) => line.trim())).toEqual(["0  0.1.16  0 accounts; 1 more without an account", "1  0.1.12  1 account; 0 more without an account"]);
    const activity = run("activity", "person@example.com");
    expect(activity.status, activity.stderr).toBe(0);
    expect(activity.stdout.trim().split("\n")).toEqual([
      "person@example.com: approved, signed up 2025-12-10",
      "  1 sign-in",
      "    2025-12-10T12:00Z  app",
      "  1 download",
      "    2025-12-10T12:01Z  site   Manualyst-0.1.12-arm64.dmg",
    ]);
    expect(run("ban", "person@example.com").status).toBe(3);
    expect(run("takedown", ID).status).toBe(3);
    expect(wrangler("r2", "object", "get", `${BUCKET}/exp/${ID}`, "--pipe", "--local", "--persist-to", dir).stdout).toBe("12345");

    const banned = run("ban", "person@example.com", "--yes");
    expect(banned.status, banned.stderr).toBe(0);
    expect(banned.stdout.trim()).toBe("banned person@example.com; 1 share deleted");
    expect(wrangler("r2", "object", "get", `${BUCKET}/exp/${ID}`, "--pipe", "--local", "--persist-to", dir).status).not.toBe(0);
    const row = rowsOf(wrangler(...d1Args("SELECT a.status, s.revoked_at IS NOT NULL AS revoked, s.bytes_deleted_at IS NOT NULL AS deleted FROM accounts a JOIN shares s ON s.account_id = a.id", { local: true, persistTo: dir })).stdout);
    expect(row).toEqual([{ status: "banned", revoked: 1, deleted: 1 }]);
    // The ban removed the account's sign-in rows; its download count stays until the account goes.
    expect(rowsOf(wrangler(...d1Args("SELECT (SELECT COUNT(*) FROM signins) AS signins, (SELECT COUNT(*) FROM downloads) AS downloads", { local: true, persistTo: dir })).stdout)).toEqual([{ signins: 0, downloads: 1 }]);
    // The address is remembered by its SHA-256 only (the second migration's table).
    expect(rowsOf(wrangler(...d1Args("SELECT hash, status FROM held_addresses", { local: true, persistTo: dir })).stdout)).toEqual([{ hash: createHash("sha256").update("person@example.com").digest("hex"), status: "banned" }]);
    expect(run("unban", "person@example.com").stdout.trim()).toBe("unbanned person@example.com; 1 account back to pending");
    expect(run("reports").stdout.trim()).toBe("0 reports");
    expect(outputs.join("\n")).not.toContain(TOKEN);
    // About 30 wrangler processes, a second each on a quiet machine and several on a busy one (it
    // took 50 s, and once passed the old 60 s limit, while other suites were running): hence 5 minutes.
  }, 300_000);
});
