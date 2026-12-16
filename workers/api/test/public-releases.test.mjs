// public-releases.test.mjs: downloads and updates without an account, against the shared fixture
// download-contract-v2.json: that the fixture is the pinned file, that its signatures, addresses and bodies
// are true ones, and that its links and those of download-contract-v1.json can never pass for each other.
// Then the limit on a network address: what it counts as one address, and that what it stores leads nowhere
// without the secret, nor from one day to the next.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ERRORS } from "../src/errors.mjs";
import { hitIp } from "../src/limits.mjs";
import { LINK_SECONDS, canonicalUrl, checkFeedText, checkLatest, checkManifest, fileNames, signFeedText, zipName } from "../src/releases.mjs";
import { TOKEN_PATTERN, base64url, fromBase64url, sha256Hex } from "../src/util.mjs";
import { T0, captureLogs, done, downloadFixture as F1, env, fresh } from "./helpers.mjs";

/** The same bytes in the app and the site, each of which pins this sha256 too. */
const FIXTURE_SHA256 = "85c3af1799827890738f44b21ecd84378eaef90fd5db182b0cc924865a552522";
const F = JSON.parse(env.TEST_DOWNLOAD_FIXTURE_V2);
const V = F.bucket["release.json"].version;
const ORIGIN = "https://api.manualyst.com";
const example = (name) => F.examples.find((e) => e.name === name);
const refusal = (name) => F.refusals.find((r) => r.name === name);

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** HMAC-SHA256 of `message` under the 32 bytes that `key` (base64url) decodes to. */
async function hmac(key, message) {
  const k = await crypto.subtle.importKey("raw", fromBase64url(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, new TextEncoder().encode(message));
}

/** Every signed address a fixture's text holds, whole or as a path, each once. Templates (with "<") are not addresses. */
function signedAddresses(text) {
  const found = text.match(/\/v1\/dl\/[^\s"\\<]+\?[^\s"\\<]+(?=["\\])/g);
  return [...new Set(found)].map((path) => ORIGIN + path);
}

describe("the fixture itself", () => {
  it("is the pinned file, and for this Worker: its limits, secrets and codes are the code's", async () => {
    expect(await sha256Hex(env.TEST_DOWNLOAD_FIXTURE_V2)).toBe(FIXTURE_SHA256);
    expect([F.contract, F.version, F.extends]).toEqual(["download-contract-v2", 2, F1.contract]);
    expect(env[F.api.secret]).toBe(F.signature.vectors[0].key);
    // The tests' three keys differ, so a key taken for another shows.
    expect(env[F.api.limitSecret]).toMatch(TOKEN_PATTERN);
    expect(fromBase64url(env[F.api.limitSecret])).toHaveLength(32);
    expect(new Set([env[F.api.secret], env[F.api.limitSecret], env.DOWNLOAD_SIGNING_KEY]).size).toBe(3);
    expect(F.limits).toEqual({ linkSeconds: LINK_SECONDS, linksPerIpPerHour: 60, latestPerIp: null });
    expect(F.signature.ttlSeconds).toBe(LINK_SECONDS);
    expect(F.clock.now * 1000).toBe(Date.parse(F.clock.nowIso));
    expect(F.clock.e).toBe(F.clock.now + LINK_SECONDS);
    expect(F.newCodes).toEqual([]);
  });

  it("each vector's sig is the HMAC-SHA256 of its message under its key, and its url is the link they make", async () => {
    expect(F.signature.vectors.map((v) => [v.file, v.valid])).toEqual([[`Manualyst-${V}-arm64.dmg`, true], [`Manualyst-${V}-arm64.zip`, true]]);
    for (const v of F.signature.vectors) {
      const mac = await hmac(v.key, v.message);
      expect(base64url(mac), v.name).toBe(v.sig);
      expect(hex(mac), v.name).toBe(v.sigHex);
      expect(hex(fromBase64url(v.key)), v.name).toBe(v.keyHex);
      expect(hex(new TextEncoder().encode(v.message)), v.name).toBe(v.messageHex);
      expect(v.message, v.name).toBe(`public/${v.version}/${v.file}/${v.e}/${v.n}`);
      expect(v.n, v.name).toMatch(new RegExp(F.patterns.linkId));
      expect(v.url, v.name).toBe(`${canonicalUrl(v.version, v.file)}?e=${v.e}&n=${v.n}&s=${v.sig}`);
    }
  });

  it("its signed addresses have its own pattern and never the first contract's, and the other way round", async () => {
    const own = new RegExp(F.patterns.signedUrl);
    const first = new RegExp(F1.patterns.signedUrl);
    const [dmg, zip] = F.signature.vectors;
    const tampered = ORIGIN + refusal("dl.public.tampered").path;
    const crossed = ORIGIN + refusal("dl.accountShapeUnderPublicKey").path;
    // Nothing else is signed anywhere in the file.
    expect(signedAddresses(env.TEST_DOWNLOAD_FIXTURE_V2).sort()).toEqual([dmg.url, zip.url, tampered, crossed].sort());
    for (const url of [dmg.url, zip.url, tampered]) {
      expect(url).toMatch(own);
      expect(url).not.toMatch(first);
    }
    const old = signedAddresses(env.TEST_DOWNLOAD_FIXTURE);
    expect(old).toContain(F1.signature.vectors[0].url);
    for (const url of old) expect(url).not.toMatch(own);

    // The two refused for their signature: the first link's sig on a later e, and the first link spelled as
    // an account's. Under the same key an account's message still has another sig, so the second is refused
    // even should both secrets hold one value.
    expect(tampered).toBe(dmg.url.replace(`e=${dmg.e}`, `e=${dmg.e + 1}`));
    expect(crossed).toBe(dmg.url.replace("&n=", "&a="));
    expect(crossed).toMatch(first);
    expect(crossed).not.toMatch(own);
    expect(base64url(await hmac(dmg.key, `${V}/${dmg.file}/${dmg.e}/${dmg.n}`))).not.toBe(dmg.sig);
  });

  it("its answers are what the Worker's own checks make of its bucket", () => {
    const manifest = F.bucket["release.json"];
    const [dmg, zip] = F.signature.vectors;
    expect(checkLatest(F.bucket["latest.json"])).toBe(V);
    expect(manifest.files.map((f) => f.name)).toEqual(fileNames(V));
    expect(F.bucket.keys).toEqual(F1.bucket.keys.map((k) => k.replaceAll(F1.bucket["release.json"].version, V)));

    // The manifest without its v, and no link: the same bytes once written out.
    expect(JSON.stringify(example("public.latest").response)).toBe(JSON.stringify(checkManifest(manifest, V)));
    expect(example("public.download")).toMatchObject({ status: 302, responseHeaders: { Location: dmg.url }, responseText: "" });

    const entry = checkFeedText(F.feed.stored, V, F.feed.arch);
    const { name, size, sha256 } = manifest.files.find((f) => f.name === zipName(V, F.feed.arch));
    expect(entry).toMatchObject({ url: canonicalUrl(V, name), size, sha256, notes: manifest.notes });
    expect(Date.parse(entry.pub_date)).toBe(Date.parse(manifest.date));
    expect([F.feed.canonicalUrl, F.feed.signedUrl]).toEqual([canonicalUrl(V, name), zip.url]);
    expect(F.feed.signed).toBe(signFeedText(F.feed.stored, V, F.feed.arch, zip.url));
    expect(example("public.feed").responseText).toBe(F.feed.signed);

    expect(ORIGIN + example("dl.public").path).toBe(dmg.url);
    expect(example("dl.public").responseHeaders["Content-Length"]).toBe(String(manifest.files[0].size));
  });

  it("its refusals are the first contract's errors, word for word", () => {
    for (const r of F.refusals) {
      const { retryAfter, ...body } = r.response;
      const listed = F1.errors.find((e) => e.code === body.error);
      expect([r.status, body], r.name).toEqual([listed.status, { error: listed.code, message: listed.message }]);
      expect(ERRORS[body.error], r.name).toEqual([r.status, body.message]);
      expect(r.responseHeaders?.["retry-after"], r.name).toBe(r.status === 429 ? String(retryAfter) : undefined);
    }
  });
});

describe("the limit on a network address", () => {
  const KIND = "public-link";
  const IP = "203.0.113.7";
  const HOUR = 3600;
  const LIMIT = F.limits.linksPerIpPerHour;
  const NOON = T0 / 1000;
  beforeEach(() => fresh());
  afterEach(() => done());

  /** One event now: "counted", or the ApiError it was refused with. */
  const hitOnce = (ip, now, { kind = KIND, vars = {} } = {}) =>
    hitIp({ ...env, ...vars }, kind, ip, LIMIT, HOUR, now).then(
      () => "counted",
      (err) => err,
    );
  /** Uses the whole count of `ip` in the one second `now`. */
  const fill = async (ip, now) => {
    for (let i = 0; i < LIMIT; i++) expect(await hitOnce(ip, now), `call ${i + 1}`).toBe("counted");
  };
  const keys = async () => (await env.DB.prepare("SELECT key FROM rate_events ORDER BY rowid").all()).results.map((r) => r.key);

  it("60 an hour: the 61st is rate_limited with the seconds until the first leaves the window, and is not counted", async () => {
    await fill(IP, NOON);
    expect(await hitOnce(IP, NOON)).toMatchObject({ code: "rate_limited", retryAfter: HOUR });
    expect(await hitOnce(IP, NOON + 1000)).toMatchObject({ code: "rate_limited", retryAfter: HOUR - 1000 });
    expect(await hitOnce(IP, NOON + HOUR - 1)).toMatchObject({ code: "rate_limited", retryAfter: 1 });
    expect(await keys()).toHaveLength(LIMIT);
    // Another address is not held up, and the hour ends.
    expect(await hitOnce("198.51.100.1", NOON)).toBe("counted");
    expect(await hitOnce(IP, NOON + HOUR)).toBe("counted");
  });

  it("an IPv6 customer who changes address inside the /64 keeps one count, and the next /64 has its own", async () => {
    for (let i = 0; i < LIMIT; i++) expect(await hitOnce(`2001:db8:12:34::${(i + 1).toString(16)}`, NOON), `call ${i + 1}`).toBe("counted");
    expect(new Set(await keys()).size).toBe(1);
    expect(await hitOnce("2001:0DB8:0012:0034:aaaa:bbbb:cccc:dddd", NOON)).toMatchObject({ code: "rate_limited" });
    expect(await hitOnce("2001:db8:12:35::1", NOON)).toBe("counted");
    expect(new Set(await keys()).size).toBe(2);
  });

  it("what is stored is the keyed hash: never one that the address alone gives, and another for another secret or kind", async () => {
    const secret = env.IP_LIMIT_KEY;
    const dayKey = base64url(await hmac(secret, "2026-12-10"));
    await hitOnce(IP, NOON);
    await hitOnce("2001:db8:12:34::1", NOON);
    await hitOnce(IP, NOON, { vars: { IP_LIMIT_KEY: env.PUBLIC_DOWNLOAD_SIGNING_KEY } });
    await hitOnce(IP, NOON, { kind: "another-kind" });
    const stored = await keys();
    expect(stored[0]).not.toBe(await sha256Hex(`${KIND}:${IP}`));
    expect(stored[0]).toBe(hex(await hmac(dayKey, `${KIND}:${IP}`)));
    expect(stored[1]).toBe(hex(await hmac(dayKey, `${KIND}:2001:db8:12:34::/64`)));
    expect(new Set(stored).size).toBe(4);
  });

  it("the same address has another key from 00:00 UTC, so the hour that spans midnight can hold two counts and no more", async () => {
    const midnight = Date.parse("2026-12-11T00:00:00Z") / 1000;
    await fill(IP, midnight - 1);
    expect(await hitOnce(IP, midnight - 1)).toMatchObject({ code: "rate_limited" });
    await fill(IP, midnight);
    expect(await hitOnce(IP, midnight)).toMatchObject({ code: "rate_limited", retryAfter: HOUR });
    const stored = await keys();
    expect(stored).toHaveLength(2 * LIMIT);
    // The day is the date of the `now` it is given: the test's own clock still stands at noon.
    expect([...new Set(stored)]).toEqual(await Promise.all(["2026-12-10", "2026-12-11"].map(async (day) => hex(await hmac(base64url(await hmac(env.IP_LIMIT_KEY, day)), `${KIND}:${IP}`)))));
  });

  it("without a good secret nothing is counted or let through: server_error, logged as limit.key", async () => {
    const good = env.IP_LIMIT_KEY;
    for (const secret of [undefined, null, 43, "", "short", good.slice(1), `${good}x`, `${good}=`, `+${good.slice(1)}`, `${good}\n`]) {
      const logs = await captureLogs(async () => {
        expect(await hitOnce(IP, NOON, { vars: { IP_LIMIT_KEY: secret } }), String(secret)).toMatchObject({ code: "server_error" });
      });
      expect(logs, String(secret)).toBe('{"event":"error","where":"limit.key","kind":"TypeError"}');
    }
    expect(await keys()).toEqual([]);
  });

  it("a counted call and a refused one log nothing", async () => {
    const logs = await captureLogs(async () => {
      await fill(IP, NOON);
      expect(await hitOnce(IP, NOON)).toMatchObject({ code: "rate_limited" });
    });
    expect(logs).toBe("");
  });
});
