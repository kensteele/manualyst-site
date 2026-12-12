// notices.test.mjs: the admin script's account notices (#201), its own side (scripts/admin.mjs): the one
// request to Resend for a real change (the address, the subject, both bodies, the sender, a Reply-To of
// the support mailbox unless NOTICE_REPLY_TO names another or, empty, none), none on a repeat, with --no-email, on --local unless --email, or without --yes; a missing
// key stops before anything changes (but never a ban); a failed send is exit 4 with the change made;
// and the key is never printed or put on a command line. Resend is a stand-in fetch: nothing is sent.
// Which changes count as real is tested on the real tables in ../accounts.test.mjs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_REPLY_TO, NOTICE_FAILED, RESEND_EMAILS, main, replyToFor, scrub } from "../../scripts/admin.mjs";
import { USAGE, parseArgs } from "../../scripts/admin-core.mjs";
import { renderNotice } from "../../emails/notices.mjs";

const ROOT = join(import.meta.dirname, "..", "..");
const KEY = "re_key-marker-0123456789abcdef";
const SECRET = "sb-secret-marker-0123456789abcdef";
const ID = "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f";
const NOW = 1765400000;
const ENV = { RESEND_API_KEY: KEY, SUPABASE_URL: "https://project.supabase.test", SUPABASE_SECRET_KEY: SECRET };

/**
 * Runs main for an account with this status. Wrangler is a stand-in answering canned rows, and every
 * fetch is recorded: `mail` holds the requests to Resend, `other` anything else (Supabase's delete).
 */
async function run(argv, { status = "approved", env = ENV, resend = () => new Response(JSON.stringify({ id: "email-1" }), { status: 200 }), noAccount = false, render } = {}) {
  const ran = [];
  const out = [];
  const errors = [];
  const mail = [];
  const other = [];
  const exit = await main(argv, {
    run: (args) => {
      ran.push(args);
      const sql = args[0] === "d1" ? args.at(-1) : "";
      const account = sql.startsWith("SELECT id, email, status, created_at FROM accounts") && !noAccount;
      // The statement that sets the status answers with the row it changed.
      const changed = /^UPDATE accounts SET status = .* RETURNING id$/.test(sql);
      const rows = account ? [{ id: ID, email: "person@example.com", status, created_at: 1765324800 }] : changed ? [{ id: ID }] : [];
      return JSON.stringify([{ results: rows, success: true }]);
    },
    fetch: async (url, init) => {
      if (url === RESEND_EMAILS) {
        mail.push({ url, init, body: JSON.parse(init.body) });
        return resend();
      }
      other.push({ url, init });
      return new Response("{}", { status: 200 });
    },
    env,
    // A fixed clock: the SQL holds the time, so two runs of one command are the same statements.
    now: () => NOW,
    ...(render ? { render } : {}),
    print: (l) => out.push(l),
    printError: (l) => errors.push(l),
  });
  const changed = ran.filter((a) => a[0] !== "d1" || !a.at(-1).startsWith("SELECT")).length;
  return { exit, ran, out: out.join("\n"), errors: errors.join("\n"), mail, other, changed };
}

/** Each command on an account it really changes, and the notice it sends. */
const CHANGES = [
  [["approve", "person@example.com"], "pending", "approved", "Your Manualyst account is approved"],
  [["suspend", "person@example.com"], "approved", "suspended", "Your Manualyst account is paused"],
  [["unsuspend", "person@example.com"], "suspended", "unsuspended", "Your Manualyst account can share again"],
  [["ban", "person@example.com", "--yes"], "approved", "banned", "Your Manualyst account is banned"],
  [["delete", "person@example.com", "--yes"], "approved", "deleted", "Your Manualyst account was deleted"],
];

describe("an account notice", () => {
  it("one email through Resend for each real change: the account's address, the subject, both bodies, the sender", async () => {
    expect(RESEND_EMAILS).toBe("https://api.resend.com/emails");
    for (const [argv, status, kind, subject] of CHANGES) {
      const r = await run(argv, { status });
      expect(r.exit, `${kind} ${r.errors}`).toBe(0);
      expect(r.mail, kind).toHaveLength(1);
      const { init, body } = r.mail[0];
      expect(init.method, kind).toBe("POST");
      expect(init.headers, kind).toEqual({ authorization: `Bearer ${KEY}`, "content-type": "application/json", "user-agent": "manualyst-admin" });
      expect(init.signal, kind).toBeInstanceOf(AbortSignal);
      // NOTICE_REPLY_TO is unset here: a reply goes to the support mailbox, so neither body turns replies away.
      const want = renderNotice(kind, { replies: true });
      expect(body, kind).toEqual({ from: "Manualyst <no-reply@mail.manualyst.com>", to: ["person@example.com"], subject, html: want.html, text: want.text, reply_to: "support@manualyst.com" });
      expect(body.html, kind).not.toContain("Replies to this email are not read.");
      expect(r.out.split("\n").at(-1), kind).toBe(`emailed person@example.com: ${subject}`);
      // The key goes in the one header and nowhere else: not to wrangler's command line, not to the terminal.
      expect(JSON.stringify(r.ran), kind).not.toContain(KEY);
      expect(r.out + r.errors, kind).not.toContain(KEY);
      expect(init.body, kind).not.toContain(KEY);
    }
    // Only a delete makes another request (Supabase's), and it never carries the mail key.
    const del = await run(["delete", "person@example.com", "--yes"]);
    expect(del.other).toHaveLength(1);
    expect(JSON.stringify(del.other[0].init.headers)).not.toContain(KEY);
  });

  it("none on a repeat, and none when no account changed", async () => {
    const again = await run(["approve", "person@example.com"], { status: "approved" });
    expect(again.exit).toBe(0);
    expect(again.out).toBe("person@example.com was approved already: nothing was changed and no notice was sent; use `npm run admin -- notice approved person@example.com --yes` if one is owed");
    expect(again.changed).toBe(0);
    expect(again.mail).toHaveLength(0);
    // A repeat needs no key either: nothing would be sent.
    expect((await run(["approve", "person@example.com"], { status: "approved", env: {} })).exit).toBe(0);
    expect((await run(["ban", "person@example.com", "--yes"], { status: "banned" })).mail).toHaveLength(0);
    expect((await run(["ban", "person@example.com", "--yes"], { noAccount: true })).mail).toHaveLength(0);
    for (const argv of [["accounts"], ["unban", "person@example.com"], ["quota", "person@example.com", "--can-keep", "yes"], ["reports"]]) expect((await run(argv, { status: "banned" })).mail, argv[0]).toHaveLength(0);
  });

  it("none with --no-email, and the change is still made, with or without the key", async () => {
    for (const [argv, status, kind] of CHANGES) {
      for (const env of [ENV, { SUPABASE_URL: ENV.SUPABASE_URL, SUPABASE_SECRET_KEY: SECRET }]) {
        const r = await run([...argv, "--no-email"], { status, env });
        expect(r.exit, `${kind} ${r.errors}`).toBe(0);
        expect(r.mail, kind).toHaveLength(0);
        expect(r.changed, kind).toBeGreaterThan(0);
        expect(r.out, kind).not.toContain("emailed");
      }
    }
    expect(parseArgs(["approve", "person@example.com"]).noEmail).toBe(false);
    expect(parseArgs(["approve", "--no-email", "person@example.com"]).noEmail).toBe(true);
  });

  it("none on --local unless --email asks; --email and --no-email together are refused", async () => {
    for (const [argv, status, kind] of CHANGES) {
      const local = await run([...argv, "--local"], { status });
      expect(local.exit, `${kind} ${local.errors}`).toBe(0);
      expect(local.mail, kind).toHaveLength(0);
      expect(local.changed, kind).toBeGreaterThan(0);
      const asked = await run([...argv, "--local", "--email"], { status });
      expect(asked.exit, `${kind} ${asked.errors}`).toBe(0);
      expect(asked.mail.map((m) => m.body.to), kind).toEqual([["person@example.com"]]);
    }
    // A --local run needs no key.
    expect((await run(["approve", "person@example.com", "--local"], { status: "pending", env: {} })).exit).toBe(0);
    const both = await run(["approve", "person@example.com", "--email", "--no-email"], { status: "pending" });
    expect(both.exit).toBe(64);
    expect(both.ran).toHaveLength(0);
  });

  it("none without --yes: the question a ban or a delete asks first sends nothing (the script's dry run)", async () => {
    for (const command of ["ban", "delete"]) {
      const r = await run([command, "person@example.com"]);
      expect(r.exit, command).toBe(3);
      expect(r.mail, command).toHaveLength(0);
      expect(r.other, command).toHaveLength(0);
      expect(r.changed, command).toBe(0);
    }
  });

  it("Reply-To, unset: the support mailbox, and the bodies do not say replies are unread", async () => {
    expect(DEFAULT_REPLY_TO).toBe("support@manualyst.com");
    expect("NOTICE_REPLY_TO" in ENV).toBe(false);
    const r = await run(["approve", "person@example.com"], { status: "pending" });
    expect(r.exit, r.errors).toBe(0);
    expect(r.mail[0].body.reply_to).toBe("support@manualyst.com");
    expect(r.mail[0].body.html).not.toContain("Replies to this email");
    expect(r.mail[0].body.text).not.toContain("Replies to this email");
    expect(replyToFor({})).toEqual({ address: "support@manualyst.com" });
    // The usage text names the same address the code uses.
    expect(USAGE).toContain(`A reply to a notice goes to ${DEFAULT_REPLY_TO};`);
  });

  it("Reply-To, set to an address: that address in place of the default", async () => {
    const r = await run(["approve", "person@example.com"], { status: "pending", env: { ...ENV, NOTICE_REPLY_TO: " Help@Example.com " } });
    expect(r.exit, r.errors).toBe(0);
    expect(r.mail[0].body.reply_to).toBe("help@example.com");
    expect(JSON.stringify(r.mail[0].body)).not.toContain(DEFAULT_REPLY_TO);
    expect(r.mail[0].body.html).not.toContain("Replies to this email");
    expect(r.mail[0].body.text).not.toContain("Replies to this email");
  });

  it("Reply-To, set and empty: none at all, and both bodies say replies are not read", async () => {
    for (const empty of ["", "   "]) {
      const r = await run(["approve", "person@example.com"], { status: "pending", env: { ...ENV, NOTICE_REPLY_TO: empty } });
      expect(r.exit, r.errors).toBe(0);
      const want = renderNotice("approved");
      expect(r.mail[0].body, JSON.stringify(empty)).toEqual({ from: "Manualyst <no-reply@mail.manualyst.com>", to: ["person@example.com"], subject: want.subject, html: want.html, text: want.text });
      expect("reply_to" in r.mail[0].body).toBe(false);
      expect(r.mail[0].body.html).toContain("Replies to this email are not read.");
      expect(r.mail[0].body.text).toContain("Replies to this email are not read.");
      expect(replyToFor({ NOTICE_REPLY_TO: empty })).toEqual({ address: null });
    }
    // A notice sent by hand follows the same three rules.
    const byHand = await run(["notice", "banned", "person@example.com", "--yes"], { noAccount: true, env: { ...ENV, NOTICE_REPLY_TO: "" } });
    expect("reply_to" in byHand.mail[0].body).toBe(false);
  });

  it("Reply-To, set to something that is not an address: nothing changes", async () => {
    // Not an address: nothing changes (but a ban goes through, and says the notice did not).
    const bad = await run(["approve", "person@example.com"], { status: "pending", env: { ...ENV, NOTICE_REPLY_TO: "help" } });
    expect(bad.exit).toBe(1);
    expect(bad.changed).toBe(0);
    expect(bad.errors).toContain("NOTICE_REPLY_TO");
    const ban = await run(["ban", "person@example.com", "--yes"], { env: { ...ENV, NOTICE_REPLY_TO: "help" } });
    expect(ban.exit).toBe(NOTICE_FAILED);
    expect(ban.changed).toBeGreaterThan(0);
    expect(ban.mail).toHaveLength(0);
  });

  it("without the key, a change that would send a notice stops before anything changes; a ban never waits on it", async () => {
    const env = { SUPABASE_URL: ENV.SUPABASE_URL, SUPABASE_SECRET_KEY: SECRET };
    for (const [argv, status, kind] of CHANGES.filter(([, , k]) => k !== "banned")) {
      const r = await run(argv, { status, env });
      expect(r.exit, kind).toBe(1);
      expect(r.changed, kind).toBe(0);
      expect(r.other, kind).toHaveLength(0);
      expect(r.errors, kind).toContain("RESEND_API_KEY");
      expect(r.errors, kind).toContain("--no-email");
      expect(r.errors, kind).toContain("Nothing was changed");
    }
    const ban = await run(["ban", "person@example.com", "--yes"], { env });
    expect(ban.exit).toBe(NOTICE_FAILED);
    expect(ban.out).toBe("banned person@example.com; 0 shares deleted");
    expect(ban.errors).toContain("RESEND_API_KEY is not set");
    expect(ban.errors).toContain("The change above stands");
  });

  it("a failed send is exit 4 after the change is made, says so, and never repeats what the service said", async () => {
    expect(NOTICE_FAILED).toBe(4);
    const failures = [() => new Response(JSON.stringify({ message: `API key is invalid: ${KEY}` }), { status: 403 }), () => new Response("down", { status: 500 }), () => { throw new TypeError(`fetch failed ${KEY}`); }];
    for (const [argv, status, kind] of CHANGES) {
      for (const resend of failures) {
        const r = await run(argv, { status, resend });
        expect(r.exit, kind).toBe(4);
        expect(r.mail, kind).toHaveLength(1);
        // Every statement of the command ran: the same ones as when the send works (one clock for both).
        expect(r.ran, kind).toEqual((await run(argv, { status })).ran);
        expect(r.errors, kind).toContain("The change above stands, but person@example.com was not told");
        expect(r.errors, kind).toContain("will not send the notice");
        // The line names the command that sends this notice by hand.
        expect(r.errors, kind).toContain(`\`npm run admin -- notice ${kind} person@example.com --yes\``);
        expect(r.out + r.errors, kind).not.toContain(KEY);
        expect(r.errors, kind).not.toContain("invalid");
        expect(r.out, kind).not.toContain("emailed");
      }
    }
    expect((await run(["approve", "person@example.com"], { status: "pending", resend: failures[0] })).errors).toContain("HTTP 403");
  });

  it("the clock can be handed in (tests only): every time in the SQL is that clock's, so a run is the same statements twice", async () => {
    for (const argv of [["suspend", "person@example.com"], ["ban", "person@example.com", "--yes"], ["delete", "person@example.com", "--yes"]]) {
      const a = await run(argv);
      const times = JSON.stringify(a.ran).match(/\b1[6-9]\d{8}\b/g);
      expect(times.length, argv[0]).toBeGreaterThan(0);
      expect([...new Set(times)], argv[0]).toEqual([String(NOW)]);
      expect((await run(argv)).ran, argv[0]).toEqual(a.ran);
    }
    // No flag or environment variable sets it.
    expect(readFileSync(join(ROOT, "scripts", "admin.mjs"), "utf8")).not.toMatch(/env\.\w*(NOW|CLOCK|TIME)|--now/);
    expect(() => parseArgs(["accounts", "--now", "1"])).toThrow();
  });

  it("a notice that cannot be built stops before anything changes; a ban goes through and says so", async () => {
    const render = () => {
      throw new Error(`broken ${KEY}`);
    };
    for (const [argv, status, kind] of CHANGES.filter(([, , k]) => k !== "banned")) {
      const r = await run(argv, { status, render });
      expect(r.exit, kind).toBe(1);
      expect(r.changed, kind).toBe(0);
      expect(r.other, kind).toHaveLength(0);
      expect(r.mail, kind).toHaveLength(0);
      expect(r.errors, kind).toBe("The notice could not be built from emails/code.html and emails/notices.mjs. Nothing was changed.");
    }
    const ban = await run(["ban", "person@example.com", "--yes"], { render });
    expect(ban.exit).toBe(NOTICE_FAILED);
    expect(ban.changed).toBeGreaterThan(0);
    expect(ban.errors).toContain("could not be built");
    expect(ban.errors).toContain("`npm run admin -- notice banned person@example.com --yes`");
    // The notice is built once, before the change, and that one is what is sent.
    const built = [];
    const ok = await run(["approve", "person@example.com"], { status: "pending", render: (kind, o) => (built.push(kind), renderNotice(kind, o)) });
    expect(ok.exit).toBe(0);
    expect(built).toEqual(["approved"]);
  });

  it("a send cut off by its time limit says the person may not have been told", async () => {
    for (const name of ["TimeoutError", "AbortError"]) {
      const r = await run(["approve", "person@example.com"], { status: "pending", resend: () => { throw new DOMException("The operation timed out", name); } });
      expect(r.exit, name).toBe(NOTICE_FAILED);
      expect(r.errors, name).toContain("did not answer in time");
      expect(r.errors, name).toContain("The change above stands, but person@example.com may not have been told.");
      expect(r.errors, name).toContain("if it did not arrive, send it with `npm run admin -- notice approved person@example.com --yes`");
      expect(r.errors, name).not.toContain("was not told");
    }
  });

  it("notice <kind> <email> --yes sends that notice by hand: the same template, no statement, no account read", async () => {
    for (const [, , kind, subject] of CHANGES) {
      // Whatever the account is, or with none at all, and also with --local: it is the send itself.
      for (const extra of [[], ["--local"]]) {
        const r = await run(["notice", kind, " Person@Example.com ", "--yes", ...extra], { noAccount: true });
        expect(r.exit, `${kind} ${r.errors}`).toBe(0);
        expect(r.ran, kind).toHaveLength(0);
        expect(r.other, kind).toHaveLength(0);
        expect(r.mail, kind).toHaveLength(1);
        const want = renderNotice(kind, { replies: true });
        expect(r.mail[0].body, kind).toEqual({ from: "Manualyst <no-reply@mail.manualyst.com>", to: ["person@example.com"], subject, html: want.html, text: want.text, reply_to: DEFAULT_REPLY_TO });
        expect(r.out, kind).toBe(`emailed person@example.com: ${subject}`);
      }
    }
    // It needs --yes, and says what it would do.
    const asked = await run(["notice", "banned", "person@example.com"]);
    expect(asked.exit).toBe(3);
    expect(asked.mail).toHaveLength(0);
    expect(asked.errors).toContain('This emails person@example.com the "banned" notice. It changes no account.');
    expect(asked.errors).toContain("--yes");
    // What it refuses: another kind, no address, two addresses, --no-email, --id.
    for (const argv of [["notice", "unbanned", "person@example.com", "--yes"], ["notice", "banned", "--yes"], ["notice", "person@example.com", "--yes"], ["notice", "banned", "person@example.com", "other@example.com", "--yes"], ["notice", "banned", "not-an-address", "--yes"], ["notice", "banned", "person@example.com", "--yes", "--no-email"], ["notice", "banned", "person@example.com", "--yes", "--id", ID]]) {
      const r = await run(argv);
      expect(r.exit, argv.join(" ")).toBe(64);
      expect(r.mail, argv.join(" ")).toHaveLength(0);
    }
    // Without the key nothing is sent; a refusal is exit 4 and says no account was changed.
    const noKey = await run(["notice", "banned", "person@example.com", "--yes"], { env: {} });
    expect(noKey.exit).toBe(1);
    expect(noKey.errors).toContain("RESEND_API_KEY is not set");
    expect(noKey.errors).toContain("Nothing was sent.");
    expect(noKey.errors).not.toContain("--no-email");
    const refused = await run(["notice", "banned", "person@example.com", "--yes"], { resend: () => new Response(`no ${KEY}`, { status: 422 }) });
    expect(refused.exit).toBe(NOTICE_FAILED);
    expect(refused.errors).toBe("The notice was not sent: the mail service answered HTTP 422. No account was changed, and person@example.com was not told.");
    const usage = await run(["help"]);
    expect(usage.out).toContain("notice <approved|suspended|unsuspended|banned|deleted> <email> --yes");
  });

  it("a rerun that finds nothing to change says no notice was sent and names the command that sends one", async () => {
    // A ban that failed after the status was set: the rerun sees a banned account.
    const ban = await run(["ban", "person@example.com", "--yes"], { status: "banned" });
    expect(ban.exit).toBe(0);
    expect(ban.mail).toHaveLength(0);
    expect(ban.out.split("\n")).toEqual(["banned person@example.com; 0 shares deleted", "no notice was sent: person@example.com was banned already; use `npm run admin -- notice banned person@example.com --yes` if one is owed"]);
    // A first ban, and a ban of an address with no account, do not say it.
    expect((await run(["ban", "person@example.com", "--yes"])).out).not.toContain("no notice was sent");
    expect((await run(["ban", "person@example.com", "--yes"], { noAccount: true })).out).not.toContain("no notice was sent");
    // A delete that failed after the row went: the rerun finds no account.
    const del = await run(["delete", "person@example.com", "--yes"], { noAccount: true });
    expect(del.exit).toBe(1);
    expect(del.mail).toHaveLength(0);
    expect(del.changed).toBe(0);
    expect(del.errors).toBe("No account for person@example.com. It appears once that person has signed in. Nothing was changed and no notice was sent; if this account was deleted by a run that failed partway, use `npm run admin -- notice deleted person@example.com --yes` if a notice is owed.");
    // Only a delete says so: another command's "no account" is as it was.
    expect((await run(["approve", "person@example.com"], { noAccount: true })).errors).toBe("No account for person@example.com. It appears once that person has signed in.");
  });

  it("approve refuses a suspended account and points to unsuspend: nothing changes, nothing is sent", async () => {
    const r = await run(["approve", "person@example.com"], { status: "suspended" });
    expect(r.exit).toBe(1);
    expect(r.changed).toBe(0);
    expect(r.mail).toHaveLength(0);
    expect(r.errors).toContain("`unsuspend` it instead");
    expect(r.errors).toContain("Nothing was changed");
  });

  it("the key is one of the secrets cut out of anything printed, and is read only from the environment", () => {
    expect(scrub(`x ${KEY} y`, { RESEND_API_KEY: KEY })).toBe("x [hidden] y");
    expect(scrub("x sbp_0123456789 y", { SUPABASE_ACCESS_TOKEN: "sbp_0123456789" })).toBe("x [hidden] y");
    const text = readFileSync(join(ROOT, "scripts", "admin.mjs"), "utf8");
    // Named where it is masked, where its absence is checked, and where it is read to be sent.
    expect(text.match(/env\.RESEND_API_KEY/g)).toHaveLength(1);
    expect(text).not.toMatch(/--resend|--key|--reply-to/);
    // No flag or environment variable moves where the notice is sent.
    expect(text).toContain("fetch(RESEND_EMAILS, {");
    expect(text).not.toMatch(/env\.RESEND_(?!API_KEY)/);
  });
});
