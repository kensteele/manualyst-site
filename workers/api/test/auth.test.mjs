// auth.test.mjs: sign-in through the Worker: asking for a code (Turnstile for the site, the app's
// requests without a token while APP_CODE_REQUESTS is on, the per-address and per-IP limits, throwaway
// addresses), verifying it (the account row made on the first sign-in), refresh and sign-out. Supabase
// and Turnstile are stand-ins.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { limitKeyForIp, sha256Hex } from "../src/util.mjs";
import { EMAIL, SITE, SUB, advance, api, done, env, fixture, fresh, stubUpstream, token } from "./helpers.mjs";

let calls;
beforeEach(async () => {
  calls = await fresh();
});
afterEach(done);

const code = (init = {}) => api("/v1/auth/code", { method: "POST", json: { email: EMAIL }, ...init });
const error = async (r) => (await r.json()).error;
const res = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json", ...headers } });

describe("POST /v1/auth/code", () => {
  it("from the app (no Origin, no token): asks Supabase with the secret key, and never Turnstile", async () => {
    const r = await code();
    expect(r.status).toBe(202);
    expect(await r.json()).toEqual({ sent: true });
    const [otp] = calls.named("otp");
    expect(otp.method).toBe("POST");
    expect(otp.headers.apikey).toBe(env.SUPABASE_SECRET_KEY);
    expect(JSON.parse(otp.body)).toEqual({ email: EMAIL, create_user: true });
    expect(calls.named("turnstile")).toHaveLength(0);
  });

  it("from the site: a token is required and checked at siteverify before Supabase is asked", async () => {
    const none = await code({ origin: SITE });
    expect(none.status).toBe(403);
    expect(await none.json()).toEqual({ error: "captcha_failed", message: "The check did not pass. Try again." });
    expect(calls.named("otp")).toHaveLength(0);

    const ok = await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: EMAIL, captchaToken: "tok-1" }, ip: "198.51.100.9" });
    expect(ok.status).toBe(202);
    const [verify] = calls.named("turnstile");
    const form = new URLSearchParams(verify.body);
    expect(form.get("secret")).toBe(env.TURNSTILE_SECRET);
    expect(form.get("response")).toBe("tok-1");
    expect(form.get("remoteip")).toBe("198.51.100.9");
    expect(calls.named("otp")).toHaveLength(1);
  });

  it("a failed, foreign-host, wrong-action, unreachable or oversized Turnstile answer is captcha_failed", async () => {
    const cases = {
      failed: () => res({ success: false, "error-codes": ["invalid-input-response"] }),
      "other host": () => res({ success: true, hostname: "evil.example" }),
      "other action": () => res({ success: true, hostname: "manualyst.com", action: "report" }),
      "http 500": () => res({}, 500),
      "not json": () => new Response("<html>", { status: 200 }),
      throws: () => { throw new Error("network"); },
    };
    for (const [name, turnstile] of Object.entries(cases)) {
      const c = stubUpstream({ turnstile });
      const r = await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: EMAIL, captchaToken: "tok" } });
      expect(r.status, name).toBe(403);
      expect(await error(r), name).toBe("captcha_failed");
      expect(c.named("otp"), name).toHaveLength(0);
    }
    const c = stubUpstream();
    expect((await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: EMAIL, captchaToken: "x".repeat(2049) } })).status).toBe(403);
    expect(c.named("turnstile")).toHaveLength(0);
    // The widget's own action for this form passes.
    stubUpstream({ turnstile: () => res({ success: true, hostname: "www.manualyst.com", action: "signin" }) });
    expect((await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: EMAIL, captchaToken: "tok" } })).status).toBe(202);
  });

  it("with TURNSTILE_HOSTNAMES unset or empty every token fails closed, and siteverify is never asked", async () => {
    for (const TURNSTILE_HOSTNAMES of [undefined, "", " , ,"]) {
      const c = stubUpstream();
      const r = await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: EMAIL, captchaToken: "tok" }, vars: { TURNSTILE_HOSTNAMES } });
      expect(r.status, String(TURNSTILE_HOSTNAMES)).toBe(403);
      expect(await error(r)).toBe("captcha_failed");
      expect(c).toHaveLength(0);
      const report = await api("/v1/reports", { method: "POST", origin: SITE, json: { id: "q7Xb2LmN9pRtVw3yZa1cEf", reason: "abuse", captchaToken: "tok" }, vars: { TURNSTILE_HOSTNAMES } });
      expect(report.status).toBe(403);
    }
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM reports").first()).n).toBe(0);
  });

  it("APP_CODE_REQUESTS=off: the app needs a token too (the browser step); on is the default", async () => {
    const off = await code({ vars: { APP_CODE_REQUESTS: "off" } });
    expect(off.status).toBe(403);
    expect(await error(off)).toBe("captcha_failed");
    expect(calls.named("otp")).toHaveLength(0);
    const withToken = await api("/v1/auth/code", { method: "POST", json: { email: EMAIL, captchaToken: "tok" }, vars: { APP_CODE_REQUESTS: "off" } });
    expect(withToken.status).toBe(202);
    expect((await code({ vars: { APP_CODE_REQUESTS: "on" } })).status).toBe(202);
  });

  it("3 codes an hour per address: the 4th is rate_limited with retryAfter, another address is not, and the hour ends", async () => {
    expect(fixture.quotas.codesPerAddressPerHour).toBe(3);
    for (let i = 0; i < 3; i++) expect((await code({ ip: `203.0.113.${i}` })).status).toBe(202);
    advance(600);
    const r = await code({ ip: "203.0.113.50" });
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: "rate_limited", message: "Too many tries. Try again later.", retryAfter: 3000 });
    expect(r.headers.get("retry-after")).toBe("3000");
    expect(calls.named("otp")).toHaveLength(3);
    // Case and spaces do not make a new address.
    expect((await api("/v1/auth/code", { method: "POST", json: { email: "  Person@Example.COM " }, ip: "203.0.113.51" })).status).toBe(429);
    expect((await api("/v1/auth/code", { method: "POST", json: { email: "other@example.com" } })).status).toBe(202);
    advance(3001);
    expect((await code()).status).toBe(202);
  });

  it("10 codes an hour per IP: the 11th from that IP is rate_limited, another IP is not", async () => {
    expect(fixture.quotas.codesPerIpPerHour).toBe(10);
    for (let i = 0; i < 10; i++) expect((await api("/v1/auth/code", { method: "POST", json: { email: `p${i}@example.com` } })).status, String(i)).toBe(202);
    const r = await api("/v1/auth/code", { method: "POST", json: { email: "p10@example.com" } });
    expect(r.status).toBe(429);
    expect(await error(r)).toBe("rate_limited");
    expect((await api("/v1/auth/code", { method: "POST", json: { email: "p10@example.com" }, ip: "198.51.100.1" })).status).toBe(202);
  });

  it("the limits hold for the site's requests with a token as well", async () => {
    for (let i = 0; i < 3; i++) expect((await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: EMAIL, captchaToken: "t" } })).status).toBe(202);
    expect((await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: EMAIL, captchaToken: "t" } })).status).toBe(429);
  });

  it("no IP or address is stored for a limit, only a hash", async () => {
    await code({ ip: "203.0.113.77" });
    const rows = (await env.DB.prepare("SELECT key FROM rate_events").all()).results;
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r.key).toMatch(/^[0-9a-f]{64}$/);
  });

  it("asking which addresses are banned is as limited as asking for codes: per IP, per address, and behind the captcha", async () => {
    const addresses = Array.from({ length: 12 }, (_, i) => `banned${i}@example.com`);
    await env.DB.batch(await Promise.all(addresses.map(async (a) => env.DB.prepare("INSERT INTO held_addresses (hash, status, held_at) VALUES (?1, 'banned', 1)").bind(await sha256Hex(a)))));
    for (let i = 0; i < 10; i++) {
      const r = await api("/v1/auth/code", { method: "POST", json: { email: addresses[i] } });
      expect(r.status, String(i)).toBe(403);
      expect(await error(r)).toBe("banned");
    }
    const eleventh = await api("/v1/auth/code", { method: "POST", json: { email: addresses[10] } });
    expect(eleventh.status).toBe(429);
    expect(await error(eleventh)).toBe("rate_limited");
    // One address, many IPs: the fourth ask in an hour is limited too.
    for (let i = 0; i < 3; i++) expect((await api("/v1/auth/code", { method: "POST", json: { email: addresses[11] }, ip: `198.51.100.${i}` })).status).toBe(403);
    expect((await api("/v1/auth/code", { method: "POST", json: { email: addresses[11] }, ip: "198.51.100.9" })).status).toBe(429);
    // From the site without a Turnstile pass, nothing is said about the address.
    const site = await api("/v1/auth/code", { method: "POST", origin: SITE, json: { email: addresses[0] }, ip: "198.51.100.50" });
    expect(await error(site)).toBe("captcha_failed");
    expect(calls.named("otp")).toHaveLength(0);
  });

  it("a throwaway address is refused before anything is sent, subdomains included", async () => {
    for (const email of ["someone@mailinator.com", "someone@sub.mailinator.com", "SOMEONE@Mailinator.com"]) {
      const r = await api("/v1/auth/code", { method: "POST", json: { email } });
      expect(r.status, email).toBe(400);
      expect(await r.json()).toEqual({ error: "throwaway_email", message: "Use an address you keep." });
    }
    expect(calls).toHaveLength(0);
  });

  it("a wrong shape is bad_request", async () => {
    const bad = [
      { json: { email: "not-an-address" } },
      { json: { email: 5 } },
      { json: {} },
      { json: [EMAIL] },
      { json: { email: EMAIL, captchaToken: 5 } },
      { json: { email: `${"a".repeat(250)}@example.com` } },
      { body: "{not json", headers: { "content-type": "application/json" } },
      { body: JSON.stringify({ email: EMAIL, pad: "x".repeat(5000) }), headers: { "content-type": "application/json" } },
    ];
    for (const init of bad) {
      const r = await api("/v1/auth/code", { method: "POST", ...init });
      expect(r.status, JSON.stringify(init).slice(0, 60)).toBe(400);
      expect(await error(r)).toBe("bad_request");
    }
    expect(calls).toHaveLength(0);
  });

  it("Supabase down is upstream_error, its own rate limit is rate_limited, and nothing of its answer is passed on", async () => {
    stubUpstream({ otp: () => res({ msg: `internal error for ${EMAIL}` }, 500) });
    const down = await code();
    expect(down.status).toBe(502);
    expect(await down.json()).toEqual({ error: "upstream_error", message: "Sign-in is unavailable. Try again later." });
    stubUpstream({ otp: () => { throw new Error("connect failed"); } });
    expect((await code({ ip: "198.51.100.2" })).status).toBe(502);
    stubUpstream({ otp: () => res({ code: "over_email_send_rate_limit" }, 429, { "retry-after": "42" }) });
    const limited = await api("/v1/auth/code", { method: "POST", json: { email: "third@example.com" } });
    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({ error: "rate_limited", retryAfter: 42 });
  });
});

describe("POST /v1/auth/verify", () => {
  const verify = (json = { email: EMAIL, code: "123456" }, init = {}) => api("/v1/auth/verify", { method: "POST", json, ...init });

  it("checks the code at Supabase with the publishable key and makes the account row, pending", async () => {
    const r = await verify();
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.session).toMatchObject({ refreshToken: "refresh-token-1", expiresAt: Math.floor(Date.now() / 1000) + 3600 });
    expect(body.session.accessToken.split(".")).toHaveLength(3);
    expect(body.account).toMatchObject({ id: SUB, email: EMAIL, status: "pending", mode: "approved-only", canShare: false, canKeep: false, canDownload: true });
    const [call] = calls.named("verify");
    expect(call.headers.apikey).toBe(env.SUPABASE_PUBLISHABLE_KEY);
    expect(JSON.parse(call.body)).toEqual({ type: "email", email: EMAIL, token: "123456" });
    const row = await env.DB.prepare("SELECT * FROM accounts").first();
    expect(row).toMatchObject({ id: SUB, email: EMAIL, status: "pending", can_keep: 0 });
    expect(row.download_key).not.toContain("@");
  });

  it("a wrong or expired code is code_invalid; a code of the wrong shape never reaches Supabase", async () => {
    stubUpstream({ verify: () => res({ error_code: "otp_expired", msg: "Token has expired or is invalid" }, 403) });
    const wrong = await verify();
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toEqual({ error: "code_invalid", message: "That code is wrong or has expired." });
    const c = stubUpstream();
    for (const code of ["12345", "1234567", "12345a", 123456, undefined]) {
      const r = await verify({ email: EMAIL, code });
      expect(r.status, String(code)).toBe(400);
      expect(await error(r)).toBe("bad_request");
    }
    expect(c).toHaveLength(0);
  });

  it("10 wrong codes an hour per address, from any IP, so six digits cannot be guessed through the Worker", async () => {
    const c = stubUpstream({ verify: () => res({}, 403) });
    for (let i = 0; i < 10; i++) expect((await verify(undefined, { ip: `198.51.100.${i}` })).status).toBe(400);
    const r = await verify(undefined, { ip: "198.51.100.200" });
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ error: "rate_limited", retryAfter: 3600 });
    // Once the limit is reached Supabase is not asked again, and the right code would not help.
    expect(c.named("verify")).toHaveLength(10);
    expect((await verify({ email: "other@example.com", code: "123456" }, { ip: "198.51.100.201" })).status).toBe(400);
    advance(3601);
    stubUpstream();
    expect((await verify()).status).toBe(200);
  });

  it("a burst of parallel wrong codes cannot pass the cap together: at most 10 reach Supabase", async () => {
    const c = stubUpstream({ verify: () => res({}, 403) });
    const answers = await Promise.all(Array.from({ length: 25 }, (_, i) => verify(undefined, { ip: `198.51.100.${i}` })));
    expect(c.named("verify")).toHaveLength(10);
    expect(answers.map((r) => r.status).sort()).toEqual([...Array(10).fill(400), ...Array(15).fill(429)]);
    // A burst of right codes takes no slot in the end.
    stubUpstream();
    const right = await Promise.all(Array.from({ length: 8 }, (_, i) => verify({ email: "burst@example.com", code: "123456" }, { ip: `198.51.103.${i}` })));
    expect(right.map((r) => r.status)).toEqual(Array(8).fill(200));
    stubUpstream({ verify: () => res({}, 403) });
    for (let i = 0; i < 10; i++) expect((await verify({ email: "burst@example.com", code: "000000" }, { ip: `198.51.104.${i}` })).status).toBe(400);
  });

  it("a right code gives back its own slot only: wrong codes in the same second stay counted", async () => {
    stubUpstream({ verify: () => res({}, 403) });
    for (let i = 0; i < 9; i++) expect((await verify(undefined, { ip: `198.51.100.${i}` })).status).toBe(400);
    stubUpstream();
    expect((await verify(undefined, { ip: "198.51.100.20" })).status).toBe(200);
    stubUpstream({ verify: () => res({}, 403) });
    expect((await verify(undefined, { ip: "198.51.100.21" })).status).toBe(400);
    expect((await verify(undefined, { ip: "198.51.100.22" })).status).toBe(429);
  });

  it("the slot is given back through waitUntil, so it does not depend on the request living to its end", async () => {
    const worker = (await import("../src/index.mjs")).default;
    const waiting = [];
    const ctx = { waitUntil: (p) => waiting.push(p) };
    const request = new Request("https://api.manualyst.com/v1/auth/verify", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": "198.51.100.1" }, body: JSON.stringify({ email: EMAIL, code: "123456" }) });
    const slots = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_events WHERE key = ?1").bind(await sha256Hex(`wrong-code:${EMAIL}`)).first()).n;
    const r = await worker.fetch(request, env, ctx);
    expect(r.status).toBe(200);
    // The handler has answered; the release is work registered with the platform, not awaited by it.
    // So is the sign-in's row for the owner's stats (#203), registered once the code turned out right.
    expect(waiting).toHaveLength(2);
    await Promise.all(waiting);
    expect(await slots()).toBe(0);
    // While Supabase is still being asked the release is already registered: it hangs on Supabase's
    // answer, not on anything the handler does afterwards (which a caller hanging up could cut short).
    let answer;
    stubUpstream({ verify: () => new Promise((resolve) => { answer = resolve; }) });
    waiting.length = 0;
    const hung = worker.fetch(new Request(request.url, { method: "POST", headers: request.headers, body: JSON.stringify({ email: EMAIL, code: "123456" }) }), env, ctx);
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    expect(await slots()).toBe(1);
    answer(res({}, 503));
    await Promise.all(waiting);
    expect(await slots()).toBe(0);
    expect((await hung).status).toBe(502);
  });

  it("when giving the slot back fails, the answer is still the outcome's own, and the failure is logged by kind only", async () => {
    const failing = new Proxy(env.DB, {
      get(target, prop) {
        if (prop !== "prepare") return typeof target[prop] === "function" ? target[prop].bind(target) : target[prop];
        return (sql) => {
          if (sql.startsWith("DELETE FROM rate_events")) throw new Error(`release failed for ${EMAIL}`);
          return target.prepare(sql);
        };
      },
    });
    const lines = [];
    const spy = vi.spyOn(console, "log").mockImplementation((l) => lines.push(l));
    const ok = await verify(undefined, { vars: { DB: failing } });
    stubUpstream({ verify: () => res({}, 503) });
    const down = await verify(undefined, { vars: { DB: failing }, ip: "198.51.100.2" });
    spy.mockRestore();
    expect(ok.status).toBe(200);
    expect(down.status).toBe(502);
    expect(await error(down)).toBe("upstream_error");
    expect(lines).toEqual(['{"event":"error","where":"limit.release","kind":"Error"}', '{"event":"error","where":"limit.release","kind":"Error"}']);
  });

  it("per-IP limits count an IPv6 address by its /64, however it is written; IPv4 by the address", async () => {
    expect(limitKeyForIp("203.0.113.7")).toBe("203.0.113.7");
    expect(limitKeyForIp("2001:db8:12:34:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:12:34::/64");
    expect(limitKeyForIp("2001:0DB8:0012:0034::1")).toBe("2001:db8:12:34::/64");
    expect(limitKeyForIp("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(limitKeyForIp("::1")).toBe("0:0:0:0::/64");
    expect(limitKeyForIp("2001:db8:12:35::1")).toBe("2001:db8:12:35::/64");
    expect(limitKeyForIp("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(limitKeyForIp("unknown")).toBe("unknown");
    expect(limitKeyForIp("not:an:address")).toBe("not:an:address");
    // 20 code checks from 20 addresses of one /64 use that /64's hour up; the next /64 is untouched.
    for (let i = 0; i < 20; i++) expect((await verify({ email: `v6-${i}@example.com`, code: "123456" }, { ip: `2001:db8:12:34::${(i + 1).toString(16)}` })).status, String(i)).toBe(200);
    expect((await verify({ email: "v6-20@example.com", code: "123456" }, { ip: "2001:db8:12:34:ffff:ffff:ffff:ffff" })).status).toBe(429);
    expect((await verify({ email: "v6-20@example.com", code: "123456" }, { ip: "2001:db8:12:35::1" })).status).toBe(200);
    // The same for code requests, refreshes and reports.
    for (let i = 0; i < 10; i++) expect((await api("/v1/auth/code", { method: "POST", json: { email: `c6-${i}@example.com` }, ip: `2001:db8:aa:bb::${i + 1}` })).status).toBe(202);
    expect((await api("/v1/auth/code", { method: "POST", json: { email: "c6-10@example.com" }, ip: "2001:db8:aa:bb:1:2:3:4" })).status).toBe(429);
    for (let i = 0; i < 60; i++) await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: `r${i}` }, ip: `2001:db8:cc:dd::${i + 1}` });
    expect((await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "r60" }, ip: "2001:db8:cc:dd:9:9:9:9" })).status).toBe(429);
    for (let i = 0; i < 5; i++) await api("/v1/reports", { method: "POST", json: { id: "q7Xb2LmN9pRtVw3yZa1cEf", reason: "abuse", captchaToken: "t" }, ip: `2001:db8:ee:ff::${i + 1}` });
    expect((await api("/v1/reports", { method: "POST", json: { id: "q7Xb2LmN9pRtVw3yZa1cEf", reason: "abuse", captchaToken: "t" }, ip: "2001:db8:ee:ff:7:7:7:7" })).status).toBe(429);
    // Turnstile is still told the person's own address, not the /64.
    expect(new URLSearchParams(calls.named("turnstile").at(-1).body).get("remoteip")).toBe("2001:db8:ee:ff:7:7:7:7");
  });

  it("only codes Supabase refused count against the address: right codes and other failures cannot lock it out", async () => {
    for (let i = 0; i < 12; i++) expect((await verify(undefined, { ip: `198.51.100.${i}` })).status, String(i)).toBe(200);
    stubUpstream({ verify: () => res({}, 503) });
    for (let i = 0; i < 12; i++) expect((await verify(undefined, { ip: `198.51.101.${i}` })).status).toBe(502);
    stubUpstream();
    expect((await verify(undefined, { ip: "198.51.102.1" })).status).toBe(200);
    const kept = (await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_events").first()).n;
    expect(kept).toBe(25); // one per try, each for its IP; none for the address
  });

  it("20 tries an hour per IP, whatever the address or the outcome", async () => {
    for (let i = 0; i < 20; i++) expect((await verify({ email: `p${i}@example.com`, code: "123456" })).status, String(i)).toBe(200);
    const c = stubUpstream();
    const r = await verify({ email: "p20@example.com", code: "123456" });
    expect(r.status).toBe(429);
    expect(await error(r)).toBe("rate_limited");
    expect(c.named("verify")).toHaveLength(0);
    expect((await verify({ email: "p20@example.com", code: "123456" }, { ip: "198.51.100.77" })).status).toBe(200);
  });

  it("a throwaway address that signed up straight at Supabase gets no account row", async () => {
    stubUpstream({ verify: async () => res({ access_token: await token({ email: "x@mailinator.com" }), refresh_token: "r", expires_in: 3600 }) });
    const r = await verify({ email: "real@example.com", code: "123456" });
    expect(r.status).toBe(400);
    expect(await error(r)).toBe("throwaway_email");
    const direct = await api("/v1/account", { auth: await token({ email: "y@mailinator.com", sub: "another-sub" }) });
    expect(direct.status).toBe(400);
    expect(await error(direct)).toBe("throwaway_email");
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM accounts").first()).n).toBe(0);
  });

  it("a session whose token does not pass the Worker's own check is refused", async () => {
    stubUpstream({ verify: async () => res({ access_token: await token({ is_anonymous: true }), refresh_token: "r", expires_in: 3600 }) });
    expect((await verify()).status).toBe(401);
    stubUpstream({ verify: () => res({ user: {} }) });
    expect((await verify({ email: "b@example.com", code: "123456" })).status).toBe(502);
  });
});

describe("POST /v1/auth/refresh and /v1/auth/logout", () => {
  it("refresh passes the refresh token to Supabase and answers the new session only", async () => {
    const r = await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "refresh-token-1" } });
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(Object.keys(body)).toEqual(["session"]);
    expect(body.session.refreshToken).toBe("refresh-token-2");
    const [call] = calls.named("token");
    expect(call.path).toBe("/auth/v1/token?grant_type=refresh_token");
    expect(JSON.parse(call.body)).toEqual({ refresh_token: "refresh-token-1" });
  });

  it("60 refreshes an hour per IP", async () => {
    for (let i = 0; i < 60; i++) expect((await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: `r${i}` } })).status, String(i)).toBe(200);
    const c = stubUpstream();
    const r = await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "r60" } });
    expect(r.status).toBe(429);
    expect(await error(r)).toBe("rate_limited");
    expect(r.headers.get("retry-after")).toBe("3600");
    expect(c.named("token")).toHaveLength(0);
    expect((await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "r60" }, ip: "198.51.100.3" })).status).toBe(200);
    advance(3601);
    expect((await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "r61" } })).status).toBe(200);
  });

  it("a refresh token Supabase refuses is unauthorized; a wrong shape is bad_request", async () => {
    stubUpstream({ token: () => res({ error_code: "refresh_token_not_found" }, 400) });
    const r = await api("/v1/auth/refresh", { method: "POST", json: { refreshToken: "gone" } });
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ error: "unauthorized", message: "Sign in again." });
    for (const refreshToken of [undefined, 5, "", "has space", "x".repeat(1025)]) {
      expect((await api("/v1/auth/refresh", { method: "POST", json: { refreshToken } })).status).toBe(400);
    }
  });

  it("logout revokes this session at Supabase with the person's own token, and needs one", async () => {
    const t = await token();
    const r = await api("/v1/auth/logout", { method: "POST", auth: t });
    expect(r.status).toBe(204);
    const [call] = calls.named("logout");
    expect(call.path).toBe("/auth/v1/logout?scope=local");
    expect(call.headers.authorization).toBe(`Bearer ${t}`);
    expect(call.headers.apikey).toBe(env.SUPABASE_PUBLISHABLE_KEY);
    expect((await api("/v1/auth/logout", { method: "POST" })).status).toBe(401);
    expect((await api("/v1/auth/logout", { method: "POST", auth: "a.b.c" })).status).toBe(401);
  });

  it("logout is done when Supabase no longer knows the session, and upstream_error when it is down", async () => {
    stubUpstream({ logout: () => res({ msg: "session not found" }, 403) });
    expect((await api("/v1/auth/logout", { method: "POST", auth: true })).status).toBe(204);
    stubUpstream({ logout: () => res({}, 503) });
    expect((await api("/v1/auth/logout", { method: "POST", auth: true })).status).toBe(502);
  });
});
