// public-releases.test.mjs: downloads and updates without an account, against the shared fixture
// download-contract-v2.json: that the fixture is the pinned file, that its signatures, addresses and bodies
// are true ones, and that its links and those of download-contract-v1.json can never pass for each other.
// Then the three routes that know no account (what each answers and refuses, in which order, and what they
// count), the links they make (which open, which are refused and at what cost, how a fetched one is
// counted, and that the file is answered as for an account's link), and the limit on a network address:
// what it counts as one address, and that what it stores leads nowhere without the secret, nor from one
// day to the next.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERRORS } from "../src/errors.mjs";
import { hitIp } from "../src/limits.mjs";
import { LINK_SECONDS, PUBLIC_LINKS_PER_HOUR, canonicalUrl, checkFeedText, checkLatest, checkManifest, download as serveFile, fileNames, signFeedText, zipName } from "../src/releases.mjs";
import { TOKEN_PATTERN, base64url, fromBase64url, sha256Hex } from "../src/util.mjs";
import { SITE, T0, advance, api, captureLogs, done, downloadFixture as F1, env, fresh, seedAccount } from "./helpers.mjs";

/** The same bytes in the app and the site, each of which pins this sha256 too. */
const FIXTURE_SHA256 = "773fb91bf271e1c1312158af530f61369c87ea944b30cd286c0a2123427dd1f4";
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
    expect(F.limits).toEqual({ linkSeconds: LINK_SECONDS, linksPerIpPerHour: PUBLIC_LINKS_PER_HOUR, latestPerIp: null });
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

  it("the one answer it marks as not sent today is public.latest with minMacos, and no example or refusal has the field", () => {
    expect(F.notSentToday.map((e) => [e.name, e.example, e.field])).toEqual([["public.latest.minMacos", "public.latest", "minMacos"]]);
    const [{ response }] = F.notSentToday;
    const { minMacos, files, ...rest } = response;
    const { files: all, ...today } = example("public.latest").response;
    expect(rest).toEqual(today);
    expect(files).toEqual(all.filter((f) => f.name.includes("-arm64.")));
    expect(minMacos).toBe("14.0");
    // Apart from the served ones: whoever serves or tests those never meets it.
    expect(JSON.stringify([F.examples, F.refusals, F.bucket])).not.toContain("minMacos");

    const shape = new RegExp(F.patterns.minMacos);
    for (const good of [minMacos, "14", "14.6.1", "26.0"]) expect(good).toMatch(shape);
    for (const bad of ["", "14.", ".14", "14.0.0.1", "v14", "14.0 ", "14.0\n", "14,0", "macOS 14"]) expect(shape.test(bad), JSON.stringify(bad)).toBe(false);
  });

  it("it says what a client of 0.1.16 ignores, waits for and relies on, since its copies cannot be told later", () => {
    for (const said of [
      "ignores every field it does not know, at every level of an answer, and every file name it does not know",
      "On the three public routes, any answer that is neither the success the examples show nor one of the contract's JSON refusals",
      "means: not available now, try later. So does a JSON server_error. A 404 is gone only with that JSON body. A client never reads any of these as \"no update\", and never as a reason to sign in",
      "may rely on content-type (the JSON answers), location (the 302) and retry-after (the 429), and on no other",
      "runs on an older macOS does not offer that release",
    ]) expect(F.choices.filter((c) => c.includes(said)), said).toHaveLength(1);
    // The two codes it names are spelled as they are answered, and gone is how "no release" is said.
    expect([ERRORS.server_error[0], refusal("public.latest.none").response.error]).toEqual([500, "gone"]);
    expect(refusal("public.latest.none").when).toContain("a version newer than latest.json's, whether or not the bucket holds its feed");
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

describe("the routes without an account", () => {
  const LATEST = "/v1/public/releases/latest";
  const download = (arch) => `/v1/public/download/${arch}`;
  const feed = (arch, version = V) => `/v1/public/releases/${version}/feed/${arch}`;
  const DMG = `Manualyst-${V}-arm64.dmg`;
  const ZIP = `Manualyst-${V}-arm64.zip`;
  const manifest = F.bucket["release.json"];
  const MANIFEST_KEY = `releases/${V}/release.json`;
  /** A binding that fails the test's answer when it is touched at all. */
  const untouchable = new Proxy({}, { get: (_, name) => { throw new Error(`touched: ${String(name)}`); } });

  /** The bucket's JSON objects as the fixture has them; `over` replaces or (null) leaves out a key. These routes never read a release's files. */
  async function stock(over = {}) {
    const objects = {
      "latest.json": JSON.stringify(F.bucket["latest.json"]),
      [MANIFEST_KEY]: JSON.stringify(manifest),
      [F.feed.key]: F.feed.stored,
      [`releases/${V}/update-mac-x64.json`]: F.feed.stored.replaceAll("arm64", "x64"),
      ...over,
    };
    for (const [key, value] of Object.entries(objects)) {
      if (value === null) await env.RELEASES.delete(key);
      else await env.RELEASES.put(key, value);
    }
  }

  /** What the Worker logged during the last `ask`. */
  let logged = "";
  /**
   * Every call here goes through this one, so that no line logged in the whole run holds the caller's
   * address, a hash of it, or a link: it is checked on each call, whatever the call was about.
   */
  async function ask(path, options = {}) {
    let r;
    logged = await captureLogs(async () => {
      r = await api(path, options);
    });
    for (const secret of [options.ip ?? "203.0.113.7", "/v1/dl/", "&n=", "&s="]) expect(logged.includes(secret), `${path} logged ${secret}`).toBe(false);
    expect(logged, path).not.toMatch(/[0-9a-f]{64}/);
    return r;
  }
  const refused = async (r) => [r.status, (await r.json()).error];
  const keys = async () => (await env.DB.prepare("SELECT key FROM rate_events ORDER BY rowid").all()).results.map((r) => r.key);
  /** The key the limit stores for an address on the fixture's day. */
  const limitKey = async (address) => hex(await hmac(base64url(await hmac(env.IP_LIMIT_KEY, F.clock.nowIso.slice(0, 10))), `public-link:${address}`));
  /** Makes `count` links for one caller, by the two routes in turn. */
  async function makeLinks(count, options) {
    for (let i = 0; i < count; i++) {
      const r = await ask(i % 2 ? feed("arm64") : download("arm64"), options);
      expect(r.status, `link ${i + 1}`).toBe(i % 2 ? 200 : 302);
      await r.text();
    }
  }
  /** Checks a link made just now for `file`, its signature worked out here, and returns its n. */
  async function checkLink(url, file, e = F.clock.e) {
    expect(url).toMatch(new RegExp(F.patterns.signedUrl));
    const n = new URL(url).searchParams.get("n");
    const sig = base64url(await hmac(F.signature.vectors[0].key, `public/${V}/${file}/${e}/${n}`));
    expect(url).toBe(`${canonicalUrl(V, file)}?e=${e}&n=${n}&s=${sig}`);
    expect(base64url(fromBase64url(n)), "n is 16 whole bytes").toBe(n);
    return n;
  }
  const feedUrl = (text) => JSON.parse(text).releases[0].updateTo.url;

  beforeEach(async () => {
    await fresh();
    vi.setSystemTime(F.clock.now * 1000);
    await stock();
  });
  afterEach(() => done());

  describe("the fixture's examples", () => {
    const expectHeaders = (r) => {
      for (const [k, v] of Object.entries(F1.api.commonHeaders)) expect(r.headers.get(k), k).toBe(v);
    };

    it("public.latest: the manifest without its v, byte for byte, and no link in it", async () => {
      const e = example("public.latest");
      const r = await ask(e.path);
      expect(r.status).toBe(e.status);
      expect(r.headers.get("content-type")).toBe(e.responseHeaders["content-type"]);
      expectHeaders(r);
      const text = await r.text();
      expect(text).toBe(JSON.stringify(e.response));
      expect(text).not.toContain("http");
      expect(logged).toBe("");
    });

    it("what the fixture marks as not sent today is not sent, even for a release.json that has it", async () => {
      await stock({ [MANIFEST_KEY]: JSON.stringify({ ...manifest, minMacos: "14.0" }) });
      for (const e of F.notSentToday) expect(await (await ask(example(e.example).path)).text(), e.name).toBe(JSON.stringify(example(e.example).response));
    });

    it("public.download: 302 to a new link for the chip's .dmg, with no body and no content type, and HEAD the same", async () => {
      const e = example("public.download");
      const [v] = F.signature.vectors;
      for (const method of ["GET", "HEAD"]) {
        const r = await ask(e.path, { method });
        expect(r.status, method).toBe(e.status);
        expect(r.headers.get("content-type"), method).toBeNull();
        expectHeaders(r);
        expect(await r.text(), method).toBe(e.responseText);
        const link = r.headers.get("location");
        const n = await checkLink(link, DMG);
        // But for what is new in each link, the fixture's own.
        expect(link.replace(n, v.n).replace(/s=.*$/, `s=${v.sig}`), method).toBe(e.responseHeaders.Location);
        expect(logged, method).toBe("");
      }
      await checkLink((await ask(download("x64"))).headers.get("location"), `Manualyst-${V}-x64.dmg`);
    });

    it("public.feed: the stored text with only its zip's address replaced by a new link", async () => {
      const e = example("public.feed");
      const r = await ask(e.path);
      expect(r.status).toBe(e.status);
      expect(r.headers.get("content-type")).toBe(e.responseHeaders["content-type"]);
      expectHeaders(r);
      const text = await r.text();
      const link = feedUrl(text);
      await checkLink(link, ZIP);
      expect(text.replace(link, F.feed.signedUrl)).toBe(e.responseText);
      expect(text.replace(link, F.feed.canonicalUrl)).toBe(F.feed.stored);
      expect(logged).toBe("");
      await checkLink(feedUrl(await (await ask(feed("x64"))).text()), `Manualyst-${V}-x64.zip`);
    });

    it("every example of these three routes is above: the fourth is the file's own", () => {
      expect(F.examples.map((e) => e.name)).toEqual(["public.latest", "public.download", "public.feed", "dl.public"]);
    });
  });

  describe("the fixture's refusals", () => {
    /** What each needs before its request. */
    const setups = {
      "public.download.badArch": () => {},
      "public.latest.none": () => stock({ "latest.json": null }),
      "public.download.limited": () => makeLinks(F.limits.linksPerIpPerHour),
      "public.feed.limited": () => makeLinks(F.limits.linksPerIpPerHour),
    };
    const own = F.refusals.filter((r) => !r.path.startsWith("/v1/dl/"));

    for (const r of own) {
      it(`${r.name}: ${r.status} ${r.response.error}`, async () => {
        await setups[r.name]();
        const answer = await ask(r.path, { method: r.method });
        expect(answer.status).toBe(r.status);
        expect(answer.headers.get("content-type")).toBe("application/json; charset=utf-8");
        expect(await answer.text()).toBe(JSON.stringify(r.response));
        for (const [k, v] of Object.entries({ ...r.responseHeaders, ...F1.api.commonHeaders })) expect(answer.headers.get(k), k).toBe(v);
        expect(logged).toBe("");
      });
    }

    it("every refusal of these three routes is above: the others are a link's", () => {
      expect(own.map((r) => r.name)).toEqual(Object.keys(setups));
      expect(F.refusals.length - own.length).toBe(F.refusals.filter((r) => r.name.startsWith("dl.")).length);
    });
  });

  it("latest is never limited and needs no D1 and neither secret: the 100th call of a minute is 200", async () => {
    const vars = { DB: undefined, PUBLIC_DOWNLOAD_SIGNING_KEY: undefined, IP_LIMIT_KEY: undefined };
    for (let i = 0; i < 100; i++) {
      const r = await ask(LATEST, { vars });
      expect(r.status, `call ${i + 1}`).toBe(200);
      await r.text();
    }
    // Nor does it answer otherwise to a caller whose links are used up.
    await makeLinks(PUBLIC_LINKS_PER_HOUR);
    expect((await ask(LATEST)).status).toBe(200);
    expect(await keys()).toHaveLength(PUBLIC_LINKS_PER_HOUR);
  });

  it("no account is known: whatever Authorization holds is not read, and no account is made", async () => {
    for (const [path, status] of [[LATEST, 200], [download("arm64"), 302], [feed("arm64"), 200]]) {
      for (const auth of ["not.a.token", true]) {
        const r = await ask(path, { auth });
        expect(r.status, path).toBe(status);
        await r.text();
      }
    }
    expect((await env.DB.prepare("SELECT COUNT(*) AS c FROM accounts").first()).c).toBe(0);
  });

  it("download and feed share one count of 60 an hour, HEAD uses it too, and each link has an n of its own", async () => {
    const ns = new Set();
    for (let i = 0; i < PUBLIC_LINKS_PER_HOUR; i++) {
      const [path, method] = [[download("arm64"), "GET"], [feed("arm64"), "GET"], [download("x64"), "HEAD"]][i % 3];
      const r = await ask(path, { method });
      const text = await r.text();
      ns.add(new URL(r.headers.get("location") ?? feedUrl(text)).searchParams.get("n"));
    }
    expect(ns.size).toBe(PUBLIC_LINKS_PER_HOUR);
    advance(1000);
    for (const [path, method] of [[download("arm64"), "GET"], [download("x64"), "GET"], [download("arm64"), "HEAD"], [feed("x64"), "GET"]]) {
      // A refused call reads nothing of the bucket.
      const r = await ask(path, { method, vars: { RELEASES: untouchable } });
      expect(r.status, `${method} ${path}`).toBe(429);
      expect(r.headers.get("retry-after")).toBe("2600");
      expect(r.headers.get("location")).toBeNull();
      expect((await r.json()).retryAfter).toBe(2600);
    }
    // One caller's count is not another's, and the hour ends.
    expect((await ask(download("arm64"), { ip: "198.51.100.1" })).status).toBe(302);
    advance(2600);
    const r = await ask(download("arm64"));
    expect(r.status).toBe(302);
    await checkLink(r.headers.get("location"), DMG, F.clock.e + 3600);
  });

  it("HEAD alone fills the count", async () => {
    for (let i = 0; i < PUBLIC_LINKS_PER_HOUR; i++) expect((await ask(download("arm64"), { method: "HEAD" })).status).toBe(302);
    expect(await refused(await ask(download("arm64")))).toEqual([429, "rate_limited"]);
  });

  it("what is counted is the keyed hash of the caller's address, or of its /64", async () => {
    await ask(download("arm64"), { ip: "203.0.113.9" });
    await ask(feed("arm64"), { ip: "203.0.113.9" });
    await ask(download("arm64"), { ip: "2001:db8:12:34::1" });
    expect(await keys()).toEqual([await limitKey("203.0.113.9"), await limitKey("203.0.113.9"), await limitKey("2001:db8:12:34::/64")]);
  });

  it("a request with no cf-connecting-ip is limited as one address, never let through uncounted", async () => {
    await makeLinks(PUBLIC_LINKS_PER_HOUR, { ip: null });
    expect(await refused(await ask(download("arm64"), { ip: null }))).toEqual([429, "rate_limited"]);
    expect(await refused(await ask(feed("arm64"), { ip: null }))).toEqual([429, "rate_limited"]);
    expect(new Set(await keys())).toEqual(new Set([await limitKey("unknown")]));
    expect((await ask(download("arm64"))).status).toBe(302);
  });

  it("an arch or a version of the wrong shape is 400 before anything else, and uses none of the count", async () => {
    const bad = [download("ppc"), download("ARM64"), download("arm64.dmg"), feed("ppc"), feed("universal"), ...["0.1", `v${V}`, "latest", "1234567.0.0", `${V}-beta`].map((version) => feed("arm64", version))];
    const nothing = { DB: untouchable, RELEASES: untouchable, PUBLIC_DOWNLOAD_SIGNING_KEY: undefined, IP_LIMIT_KEY: undefined };
    for (const path of bad) {
      expect(await refused(await ask(path)), path).toEqual([400, "bad_request"]);
      expect(await refused(await ask(path, { vars: nothing })), path).toEqual([400, "bad_request"]);
      expect(logged, path).toBe("");
    }
    expect(await keys()).toEqual([]);
    await makeLinks(PUBLIC_LINKS_PER_HOUR);
    expect(await refused(await ask(download("arm64")))).toEqual([429, "rate_limited"]);
    // Said even to a caller whose count is used up.
    expect(await refused(await ask(download("ppc")))).toEqual([400, "bad_request"]);
  });

  it("a newest release without one chip's .dmg: 404 for that chip, never a link to nothing, and the other chip's still works", async () => {
    await stock({ [MANIFEST_KEY]: JSON.stringify({ ...manifest, files: manifest.files.filter((f) => f.name !== `Manualyst-${V}-x64.dmg`) }) });
    const r = await ask(download("x64"));
    expect(r.headers.get("location")).toBeNull();
    expect(await refused(r)).toEqual([404, "gone"]);
    expect(logged).toBe("");
    expect((await ask(download("arm64"))).status).toBe(302);
  });

  it("no release yet, and a release or a chip with no feed: 404 gone", async () => {
    await stock({ [`releases/${V}/update-mac-x64.json`]: null });
    expect(await refused(await ask(feed("x64")))).toEqual([404, "gone"]);
    expect(await refused(await ask(feed("arm64", "0.1.15")))).toEqual([404, "gone"]);
    await stock({ "latest.json": null });
    expect(await refused(await ask(download("arm64")))).toEqual([404, "gone"]);
    expect(await refused(await ask(feed("arm64")))).toEqual([404, "gone"]);
    expect(logged).toBe("");
  });

  describe("the feed stops at the newest release", () => {
    const feedKey = (version) => `releases/${version}/${F.feed.key.split("/").at(-1)}`;
    /** Another version's objects, as a publish uploads them, without latest.json. */
    const release = (version) => ({
      [`releases/${version}/release.json`]: JSON.stringify(manifest).replaceAll(V, version),
      [feedKey(version)]: F.feed.stored.replaceAll(V, version),
    });
    const latest = (version) => ({ "latest.json": JSON.stringify({ v: 1, version }) });

    it("a newer version is one and the same 404, with its feed in the bucket, a broken one or none, and the feed is never read", async () => {
      const read = [];
      const RELEASES = { get: (key, ...rest) => (read.push(key), env.RELEASES.get(key, ...rest)) };
      // Each is newer by another of its three numbers; the second is older when compared as text.
      for (const version of ["0.1.17", "0.1.100", "0.2.0", "1.0.0"]) {
        for (const stored of [{}, release(version), { [feedKey(version)]: "{" }]) {
          await stock(stored);
          const r = await ask(feed("arm64", version), { vars: { RELEASES } });
          expect(r.status, version).toBe(404);
          expect(await r.text(), version).toBe(JSON.stringify(refusal("public.latest.none").response));
          expect(logged, version).toBe("");
        }
      }
      expect(new Set(read)).toEqual(new Set(["latest.json", MANIFEST_KEY]));
      // It used the count as any call of the right shape does.
      expect(await keys()).toHaveLength(12);
    });

    it("an older version's feed still answers, compared as numbers: 0.1.9 is older than 0.1.16", async () => {
      for (const version of ["0.1.9", "0.0.99"]) {
        await stock(release(version));
        const r = await ask(feed("arm64", version));
        expect(r.status, version).toBe(200);
        expect(feedUrl(await r.text()).startsWith(canonicalUrl(version, zipName(version, "arm64")) + "?"), version).toBe(true);
      }
    });

    it("a release is open once latest.json names it, and closed again when that is moved back; the signed-in feed does not change", async () => {
      await seedAccount({ downloadKey: F1.accounts.mayDownload.downloadKey });
      const signedIn = async () => (await ask("/v1/releases/0.1.17/feed/arm64", { auth: true })).status;
      const open = async () => (await ask(feed("arm64", "0.1.17"))).status;
      await stock(release("0.1.17"));
      expect([await open(), await signedIn()]).toEqual([404, 200]);
      await stock(latest("0.1.17"));
      expect([await open(), await signedIn()]).toEqual([200, 200]);
      await stock(latest(V));
      expect([await open(), await signedIn()]).toEqual([404, 200]);
      expect((await ask(feed("arm64"))).status).toBe(200);
    });
  });

  it("a broken manifest or feed is 500 with its own log line, never a half answer", async () => {
    const line = (where) => JSON.stringify({ event: "error", where, kind: "Error" });
    for (const over of [{ [MANIFEST_KEY]: null }, { [MANIFEST_KEY]: JSON.stringify({ ...manifest, files: [] }) }, { "latest.json": JSON.stringify({ v: 1 }) }]) {
      await stock(over);
      for (const path of [LATEST, download("arm64"), feed("arm64")]) {
        expect(await refused(await ask(path)), path).toEqual([500, "server_error"]);
        expect(logged, path).toBe(line("release.manifest"));
      }
    }
    await stock({ [F.feed.key]: F.feed.stored.replaceAll("arm64", "x64") });
    expect(await refused(await ask(feed("arm64")))).toEqual([500, "server_error"]);
    expect(logged).toBe(line("release.feed"));
  });

  it("without either secret: 500 and its log line, nothing counted and nothing of the bucket read", async () => {
    const line = (where) => JSON.stringify({ event: "error", where, kind: "TypeError" });
    const both = { PUBLIC_DOWNLOAD_SIGNING_KEY: undefined, IP_LIMIT_KEY: undefined };
    for (const path of [download("arm64"), feed("arm64")]) {
      for (const [vars, where] of [
        [{ PUBLIC_DOWNLOAD_SIGNING_KEY: undefined }, "release.key"],
        [{ PUBLIC_DOWNLOAD_SIGNING_KEY: "short" }, "release.key"],
        [{ IP_LIMIT_KEY: undefined }, "limit.key"],
        [both, "release.key"],
      ]) {
        const r = await ask(path, { vars: { ...vars, RELEASES: untouchable } });
        expect(await refused(r), `${path} ${where}`).toEqual([500, "server_error"]);
        expect(logged, `${path} ${where}`).toBe(line(where));
      }
    }
    expect(await keys()).toEqual([]);
  });

  it("each kind of link has its own secret: one missing stops only its own routes", async () => {
    await seedAccount({ downloadKey: F1.accounts.mayDownload.downloadKey });
    expect((await ask(download("arm64"), { vars: { DOWNLOAD_SIGNING_KEY: undefined } })).status).toBe(302);
    const signedIn = await ask("/v1/releases/latest", { auth: true, vars: { PUBLIC_DOWNLOAD_SIGNING_KEY: undefined, IP_LIMIT_KEY: undefined } });
    expect(signedIn.status).toBe(200);
    expect((await signedIn.json()).files[0].url).toMatch(new RegExp(F1.patterns.signedUrl));
  });

  it("a limit that cannot be counted makes no link: 500, and the log says nothing of who asked", async () => {
    const failing = { prepare: () => { throw new RangeError("D1 is down for 203.0.113.7"); } };
    for (const path of [download("arm64"), feed("arm64")]) {
      expect(await refused(await ask(path, { vars: { DB: failing, RELEASES: untouchable } })), path).toEqual([500, "server_error"]);
      expect(logged, path).toBe(JSON.stringify({ event: "error", where: "fetch", kind: "RangeError" }));
    }
  });

  it("the Origin rule holds: the site's origin gets CORS, any other and null are refused and not counted", async () => {
    for (const [path, status] of [[LATEST, 200], [download("arm64"), 302], [feed("arm64"), 200]]) {
      const r = await ask(path, { origin: SITE });
      expect([r.status, r.headers.get("access-control-allow-origin")], path).toEqual([status, SITE]);
      await r.text();
      for (const origin of ["null", "https://evil.example", "http://manualyst.com"]) {
        const other = await ask(path, { origin });
        expect(await refused(other), `${origin} ${path}`).toEqual([403, "forbidden"]);
        expect(other.headers.get("access-control-allow-origin")).toBeNull();
      }
    }
    expect(await keys()).toHaveLength(2);
  });

  it("only GET, with HEAD for the download alone, and only these paths: the rest is an unknown route", async () => {
    const unknown = [
      ...[LATEST, download("arm64"), feed("arm64")].flatMap((path) => ["POST", "DELETE"].map((method) => [method, path])),
      ["HEAD", LATEST],
      ["HEAD", feed("arm64")],
      ...["/v1/public", "/v1/public/releases", "/v1/public/download", "/v1/public/download/", `${download("arm64")}/x`, `/v1/public/releases/${V}/feed`, `${feed("arm64")}/x`].map((path) => ["GET", path]),
    ];
    for (const [method, path] of unknown) expect(await refused(await ask(path, { method })), `${method} ${path}`).toEqual([400, "bad_request"]);
    expect(await keys()).toEqual([]);
  });

  describe("a link made without an account", () => {
    const [dmg, zip] = F.signature.vectors;
    const MAY = F1.accounts.mayDownload;
    const BANNED = F1.accounts.banned;
    const ACCOUNT_KEY = F1.signature.vectors[0].key;
    const COMMON = Object.entries(F1.api.commonHeaders);
    const DMG_KEY = `releases/${V}/${DMG}`;
    const SERVED = JSON.stringify({ event: "download", version: V, file: DMG });
    const pathOf = (url) => url.slice(ORIGIN.length);
    const GOOD = pathOf(dmg.url);
    /** Neither D1 nor the bucket may be touched: what a refused link must answer without. */
    const NOTHING = { DB: untouchable, RELEASES: untouchable };
    const FORBIDDEN = JSON.stringify({ error: "forbidden", message: "Not allowed." });

    /** A stand-in release file: a few hundred bytes that differ per file, so a mix-up shows. */
    const fileBytes = (name) => new TextEncoder().encode(`${name} `.repeat(12));
    const whole = fileBytes(DMG);
    const bytesOf = async (r) => new Uint8Array(await r.arrayBuffer());

    /** A link of either kind, as `key` would sign it: what is signed starts with public/ for an n and not for an a. */
    async function makeLink(key, kind, id, { file = DMG, e = F.clock.e } = {}) {
      const sig = base64url(await hmac(key, `${kind === "n" ? "public/" : ""}${V}/${file}/${e}/${id}`));
      return `/v1/dl/${V}/${file}?e=${e}&${kind}=${id}&s=${sig}`;
    }
    const rows = async () => (await env.DB.prepare("SELECT * FROM public_downloads ORDER BY id").all()).results;
    const accountRows = async () => (await env.DB.prepare("SELECT account_id, file FROM downloads ORDER BY id").all()).results;
    /** Fetches a link to its end and answers the status. */
    async function fetchAll(path, options) {
      const r = await ask(path, options);
      await r.arrayBuffer();
      return r.status;
    }
    const seed = (who, over = {}) => seedAccount({ id: who.account.id, email: who.account.email, status: who.account.status, downloadKey: who.downloadKey, ...over });

    beforeEach(() => stock(Object.fromEntries(fileNames(V).map((name) => [`releases/${V}/${name}`, fileBytes(name)]))));

    it("dl.public: the file, as an attachment of the right type, with a length and an ETag", async () => {
      const e = example("dl.public");
      const r = await ask(e.path, { method: e.method });
      expect(r.status).toBe(e.status);
      for (const k of ["Content-Type", "Content-Disposition", "Accept-Ranges"]) expect(r.headers.get(k), k).toBe(e.responseHeaders[k]);
      expect(r.headers.get("Content-Length")).toBe(String(whole.byteLength));
      expect(r.headers.get("ETag")).toBe((await env.RELEASES.head(DMG_KEY)).httpEtag);
      expect(r.headers.get("Content-Range")).toBeNull();
      for (const [k, v] of COMMON) expect(r.headers.get(k), k).toBe(v);
      expect(await bytesOf(r)).toEqual(whole);
      expect(logged).toBe(SERVED);

      // The length and the ETag are a real release's there: an object with those gives every header as written.
      const object = { size: Number(e.responseHeaders["Content-Length"]), httpEtag: e.responseHeaders.ETag, uploaded: new Date() };
      const real = { head: async () => object, get: async () => ({ ...object, body: new Response(new Uint8Array(8)).body }) };
      for (const method of ["GET", "HEAD"]) {
        const answer = await ask(e.path, { method, vars: { RELEASES: real } });
        expect(answer.status, method).toBe(e.status);
        for (const [k, v] of Object.entries(e.responseHeaders)) expect(answer.headers.get(k), `${method}: ${k}`).toBe(v);
        await answer.arrayBuffer();
      }
    });

    const own = F.refusals.filter((r) => r.path.startsWith("/v1/dl/"));
    for (const r of own) {
      it(`${r.name}: ${r.status} ${r.response.error}, with D1 and the bucket taken away`, async () => {
        if (r.now) vi.setSystemTime(r.now * 1000);
        // Each also when both secrets hold one value, which matters to the one that is spelled as the other kind.
        for (const vars of [NOTHING, { ...NOTHING, DOWNLOAD_SIGNING_KEY: dmg.key }]) {
          const answer = await ask(r.path, { method: r.method, vars });
          expect(answer.status).toBe(r.status);
          expect(answer.headers.get("content-type")).toBe("application/json; charset=utf-8");
          expect(await answer.text()).toBe(JSON.stringify(r.response));
          for (const [k, v] of Object.entries({ ...r.responseHeaders, ...F1.api.commonHeaders })) expect(answer.headers.get(k), k).toBe(v);
          expect(logged).toBe("");
        }
      });
    }

    it("every example and refusal of a link is above, so with the three routes' own none of the fixture is left out", () => {
      expect(F.examples.filter((e) => e.path.startsWith("/v1/dl/")).map((e) => e.name)).toEqual(["dl.public"]);
      expect(own.map((r) => r.name)).toEqual(["dl.public.tampered", "dl.public.late", "dl.accountShapeUnderPublicKey"]);
    });

    it("the vectors' links give their own file until e, and are 403 from e + 1, with no leeway", async () => {
      for (const v of [dmg, zip]) {
        for (const at of [F.clock.now, v.e - 1, v.e]) {
          vi.setSystemTime(at * 1000);
          const r = await ask(pathOf(v.url));
          expect(r.status, `${v.name} at ${at}`).toBe(200);
          expect(await bytesOf(r), v.name).toEqual(fileBytes(v.file));
        }
        for (const at of [v.e + 1, v.e + 86400]) {
          vi.setSystemTime(at * 1000);
          for (const method of ["GET", "HEAD"]) expect((await ask(pathOf(v.url), { method, vars: NOTHING })).status, `${method} ${v.name} at ${at}`).toBe(403);
        }
      }
    });

    it("the links the two routes hand out are ones that open", async () => {
      const links = [(await ask(download("arm64"))).headers.get("location"), (await ask(download("x64"))).headers.get("location"), feedUrl(await (await ask(feed("arm64"))).text()), feedUrl(await (await ask(feed("x64"))).text())];
      for (const [i, file] of [DMG, `Manualyst-${V}-x64.dmg`, ZIP, `Manualyst-${V}-x64.zip`].entries()) {
        const r = await ask(pathOf(links[i]));
        expect(r.status, file).toBe(200);
        expect(await bytesOf(r), file).toEqual(fileBytes(file));
      }
      expect((await rows()).map((d) => d.link)).toEqual(links.map((url) => new URL(url).searchParams.get("n")));
    });

    it("any part changed, another order, an extra or a missing parameter, or both a and n: 403 with D1 and the bucket taken away", async () => {
      const link = ({ version = V, file = DMG, query = `?e=${dmg.e}&n=${dmg.n}&s=${dmg.sig}` } = {}) => `/v1/dl/${version}/${file}${query}`;
      expect(link()).toBe(GOOD);
      // The last character of each has spare bits: "w" and "x", "g" and "h" spell the same bytes.
      const respelled = (value, from, to) => {
        expect(value.endsWith(from)).toBe(true);
        const other = value.slice(0, -1) + to;
        expect(fromBase64url(other)).toEqual(fromBase64url(value));
        return other;
      };
      const changed = {
        version: link({ version: "0.1.17", file: DMG.replace(V, "0.1.17") }),
        "file's chip": link({ file: `Manualyst-${V}-x64.dmg` }),
        "file's kind": link({ file: ZIP }),
        "a file that is no download": link({ file: "release.json" }),
        "e later": link({ query: `?e=${dmg.e + 1}&n=${dmg.n}&s=${dmg.sig}` }),
        "e with a leading zero": link({ query: `?e=0${dmg.e}&n=${dmg.n}&s=${dmg.sig}` }),
        "another n": link({ query: `?e=${dmg.e}&n=A${dmg.n.slice(1)}&s=${dmg.sig}` }),
        "n spelled another way": link({ query: `?e=${dmg.e}&n=${respelled(dmg.n, "g", "h")}&s=${dmg.sig}` }),
        "n too short": link({ query: `?e=${dmg.e}&n=${dmg.n.slice(1)}&s=${dmg.sig}` }),
        "s of another link": link({ query: `?e=${dmg.e}&n=${dmg.n}&s=${zip.sig}` }),
        "s spelled another way": link({ query: `?e=${dmg.e}&n=${dmg.n}&s=${respelled(dmg.sig, "w", "x")}` }),
        "s padded": link({ query: `?e=${dmg.e}&n=${dmg.n}&s=${dmg.sig}=` }),
        "another order": link({ query: `?n=${dmg.n}&e=${dmg.e}&s=${dmg.sig}` }),
        "s before n": link({ query: `?e=${dmg.e}&s=${dmg.sig}&n=${dmg.n}` }),
        "an extra parameter": link({ query: `?e=${dmg.e}&n=${dmg.n}&s=${dmg.sig}&x=1` }),
        "an extra parameter first": link({ query: `?x=1&e=${dmg.e}&n=${dmg.n}&s=${dmg.sig}` }),
        "both, a first": link({ query: `?e=${dmg.e}&a=${MAY.downloadKey}&n=${dmg.n}&s=${dmg.sig}` }),
        "both, n first": link({ query: `?e=${dmg.e}&n=${dmg.n}&a=${MAY.downloadKey}&s=${dmg.sig}` }),
        "both, a last": link({ query: `?e=${dmg.e}&n=${dmg.n}&s=${dmg.sig}&a=${MAY.downloadKey}` }),
        "n twice": link({ query: `?e=${dmg.e}&n=${dmg.n}&n=${dmg.n}&s=${dmg.sig}` }),
        "another letter": link({ query: `?e=${dmg.e}&b=${dmg.n}&s=${dmg.sig}` }),
        "no n": link({ query: `?e=${dmg.e}&s=${dmg.sig}` }),
        "no s": link({ query: `?e=${dmg.e}&n=${dmg.n}` }),
      };
      for (const [what, path] of Object.entries(changed)) {
        for (const method of ["GET", "HEAD"]) {
          const r = await ask(path, { method, vars: NOTHING });
          expect(r.status, `${method}, ${what}`).toBe(403);
          if (method === "GET") expect(await r.text(), what).toBe(FORBIDDEN);
          expect(logged, what).toBe("");
        }
      }
      expect(await rows()).toEqual([]);
      // The stand-ins do bite: the link itself goes on to the bucket, and fails there.
      expect(await refused(await ask(GOOD, { vars: NOTHING }))).toEqual([500, "server_error"]);
    });

    it("each kind of link is checked under its own secret: signed under the other's it is 403", async () => {
      await seed(MAY);
      // The test's own signing is the Worker's: each kind under its own secret opens.
      expect(await makeLink(dmg.key, "n", dmg.n)).toBe(GOOD);
      expect(await fetchAll(GOOD)).toBe(200);
      expect(await fetchAll(await makeLink(ACCOUNT_KEY, "a", MAY.downloadKey))).toBe(200);
      for (const path of [await makeLink(ACCOUNT_KEY, "n", dmg.n), await makeLink(dmg.key, "a", MAY.downloadKey)]) {
        expect(await refused(await ask(path)), path).toEqual([403, "forbidden"]);
        expect(await refused(await ask(path, { vars: NOTHING })), path).toEqual([403, "forbidden"]);
      }
      expect([(await rows()).length, (await accountRows()).length]).toEqual([1, 1]);
    });

    it("a link of one kind passed off as the other is 403 even when both secrets hold one value", async () => {
      // Two accounts: one whose link is relabelled, one whose key is the n, so that only the signature can refuse.
      await seed(MAY);
      await seed(BANNED, { status: "approved", downloadKey: dmg.n });
      const one = { DOWNLOAD_SIGNING_KEY: dmg.key };
      const ofAccount = await makeLink(dmg.key, "a", MAY.downloadKey);
      for (const path of [GOOD, ofAccount, await makeLink(dmg.key, "a", dmg.n)]) expect(await fetchAll(path, { vars: one }), path).toBe(200);
      for (const path of [ofAccount.replace("&a=", "&n="), GOOD.replace("&n=", "&a=")]) {
        expect(await refused(await ask(path, { vars: one })), path).toEqual([403, "forbidden"]);
        expect(await refused(await ask(path, { vars: { ...one, ...NOTHING } })), path).toEqual([403, "forbidden"]);
      }
      expect([(await rows()).length, (await accountRows()).length]).toEqual([1, 2]);
    });

    it("no account is read for it: the count is the one statement of a GET, and HEAD, 304 and 412 have none", async () => {
      // Even one whose key is this n, and banned.
      await seed(BANNED, { downloadKey: dmg.n });
      const statements = [];
      const spy = { prepare: (sql) => (statements.push(sql), env.DB.prepare(sql)) };
      for (const auth of [undefined, "not.a.token"]) expect(await fetchAll(GOOD, { auth, vars: { DB: spy } })).toBe(200);
      expect(statements).toHaveLength(2);
      for (const sql of statements) expect(sql).toMatch(/^INSERT OR IGNORE INTO public_downloads \([^)]*\) VALUES \([^)]*\)$/);
      const { httpEtag } = await env.RELEASES.head(DMG_KEY);
      for (const [status, method, headers] of [[200, "HEAD", {}], [304, "GET", { "If-None-Match": httpEtag }], [412, "GET", { "If-Match": '"other"' }]]) {
        expect(await fetchAll(GOOD, { method, headers, vars: { DB: untouchable } }), `${method} ${status}`).toBe(status);
        expect(logged, `${method} ${status}`).toBe("");
      }
    });

    it("a banned account's own link is still 403, while a link without an account opens for whoever has it", async () => {
      await seed(BANNED);
      const ofBanned = await makeLink(ACCOUNT_KEY, "a", BANNED.downloadKey);
      for (const method of ["GET", "HEAD"]) expect((await ask(ofBanned, { method })).status, method).toBe(403);
      expect(await fetchAll(GOOD)).toBe(200);
      // It was the ban: the same link opens without it.
      await env.DB.prepare("UPDATE accounts SET status = 'approved'").run();
      expect(await fetchAll(ofBanned)).toBe(200);
    });

    it("one row per link however often it is fetched, in ranges too, and none for HEAD, a 304 or a 412", async () => {
      const { httpEtag } = await env.RELEASES.head(DMG_KEY);
      for (const [status, options] of [[200, { method: "HEAD" }], [304, { headers: { "If-None-Match": httpEtag } }], [412, { headers: { "If-Match": '"other"' } }]]) expect(await fetchAll(GOOD, options)).toBe(status);
      expect(await rows()).toEqual([]);
      const row = { id: expect.any(Number), version: V, file: DMG, at: F.clock.now, exp: dmg.e, link: dmg.n, client: "other" };
      expect(await fetchAll(GOOD, { headers: { Range: "bytes=0-9" } })).toBe(206);
      expect(await rows()).toEqual([row]);
      advance(30);
      for (const [status, headers] of [[200, {}], [206, { Range: "bytes=10-" }], [206, { Range: "bytes=-5" }]]) {
        expect(await fetchAll(GOOD, { headers })).toBe(status);
        // A repeat is not a failed count.
        expect(logged).toBe(SERVED);
      }
      await Promise.all(["bytes=0-99", "bytes=100-"].map(async (Range) => (await api(GOOD, { headers: { Range } })).arrayBuffer()));
      expect(await rows()).toEqual([row]);
      // Another file under the same n, and another n for the same file and second, are other links.
      expect(await fetchAll(pathOf(zip.url))).toBe(200);
      expect(await fetchAll(await makeLink(dmg.key, "n", MAY.downloadKey))).toBe(200);
      expect((await rows()).map((d) => [d.file, d.exp, d.link])).toEqual([[DMG, dmg.e, dmg.n], [ZIP, dmg.e, dmg.n], [DMG, dmg.e, MAY.downloadKey]]);
      // Nothing is counted among the accounts' downloads.
      expect(await accountRows()).toEqual([]);
    });

    it("a row's client is what the link's first request said: the site's page, the app's updater, or neither", async () => {
      const link = (file, i) => makeLink(dmg.key, "n", `${i}${dmg.n.slice(1)}`, { file });
      const cases = [
        ["site", DMG, { "Sec-Fetch-Site": "same-site", Referer: `${SITE}/` }],
        ["site", DMG, { Referer: `${SITE}/` }],
        ["app", ZIP, {}],
        ["other", ZIP, { "Sec-Fetch-Site": "cross-site" }],
        ["other", DMG, {}],
      ];
      for (const [i, [, file, headers]] of cases.entries()) expect(await fetchAll(await link(file, i), { headers })).toBe(200);
      const clients = async () => (await rows()).map((d) => [d.client, d.file]);
      expect(await clients()).toEqual(cases.map(([client, file]) => [client, file]));
      // A resume made another way changes nothing.
      expect(await fetchAll(await link(DMG, 0), { headers: { Range: "bytes=10-" } })).toBe(206);
      expect(await clients()).toEqual(cases.map(([client, file]) => [client, file]));
    });

    it("no column of a row holds the address, a hash of it, the signature or anything else of the request", async () => {
      for (const ip of ["203.0.113.9", "2001:db8:12:34::1"]) {
        const location = pathOf((await ask(download("arm64"), { ip })).headers.get("location"));
        expect(await fetchAll(location, { ip, headers: { "User-Agent": "Example/1.0", Referer: `${SITE}/download/mac` } })).toBe(200);
        const row = (await rows()).at(-1);
        // The limit did store a hash for this caller, and none of it is here.
        const hash = (await keys()).at(-1);
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
        const stored = JSON.stringify(row);
        for (const s of [ip, hash, await sha256Hex(ip), new URL(ORIGIN + location).searchParams.get("s"), "Example", SITE]) expect(stored.includes(s), s).toBe(false);
        // Every column is one of these, none of which comes from who asked but the one word.
        expect(row).toEqual({ id: expect.any(Number), version: V, file: DMG, at: F.clock.now, exp: F.clock.e, link: new URL(ORIGIN + location).searchParams.get("n"), client: "site" });
      }
    });

    it("a count that fails is logged as download.count and the file is served: the table missing, or D1 down", async () => {
      const down = () => { throw new RangeError(`boom ${dmg.n}`); };
      const failing = {
        "the table is missing": { prepare: (sql) => env.DB.prepare(sql.replace("public_downloads", "no_such_table")) },
        "the statement fails": { prepare: () => ({ bind: () => ({ run: async () => down() }) }) },
        "D1 fails at once": { prepare: down },
      };
      for (const [what, DB] of Object.entries(failing)) {
        const r = await ask(GOOD, { vars: { DB } });
        expect(r.status, what).toBe(200);
        expect(await bytesOf(r), what).toEqual(whole);
        const lines = logged.split("\n").map((line) => JSON.parse(line));
        expect(lines, what).toHaveLength(2);
        expect(lines, what).toContainEqual(JSON.parse(SERVED));
        expect(lines, what).toContainEqual({ event: "error", where: "download.count", kind: expect.stringMatching(/^(Range)?Error$/) });
        expect(logged, what).not.toContain(dmg.n);
      }
      expect(await rows()).toEqual([]);
    });

    it("so is an account's link whose count fails at once: D1 answers the account, then throws at the insert", async () => {
      await seed(MAY);
      const DB = { prepare: (sql) => { if (sql.startsWith("INSERT")) throw new RangeError(`boom ${MAY.downloadKey}`); return env.DB.prepare(sql); } };
      const r = await ask(await makeLink(ACCOUNT_KEY, "a", MAY.downloadKey), { vars: { DB } });
      expect(r.status).toBe(200);
      expect(await bytesOf(r)).toEqual(whole);
      expect(logged.split("\n").sort()).toEqual([SERVED, JSON.stringify({ event: "error", where: "download.count", kind: "RangeError" })].sort());
      expect(await accountRows()).toEqual([]);
    });

    it("a slow count holds nothing up: the file is answered while its insert still runs, in waitUntil", async () => {
      let finish;
      const slow = { prepare: () => ({ bind: () => ({ run: () => new Promise((resolve) => { finish = resolve; }) }) }) };
      const waited = [];
      await captureLogs(async () => {
        const r = await serveFile(new Request(ORIGIN + GOOD), { ...env, DB: slow }, { waitUntil: (p) => waited.push(p) }, new URL(ORIGIN + GOOD));
        expect(r.status).toBe(200);
        expect(await bytesOf(r)).toEqual(whole);
      });
      expect(waited).toHaveLength(1);
      finish();
      await waited[0];
    });

    it("HEAD, ranges, If-Range and the conditions answer as they do for an account's link: status, headers and bytes", async () => {
      await seed(MAY);
      const ofAccount = await makeLink(ACCOUNT_KEY, "a", MAY.downloadKey);
      const { httpEtag } = await env.RELEASES.head(DMG_KEY);
      const size = whole.byteLength;
      const cases = [
        [200, size, {}],
        [206, 10, { Range: "bytes=0-9" }],
        [206, size - 100, { Range: "bytes=100-" }],
        [206, 25, { Range: "bytes=-25" }],
        [200, size, { Range: `bytes=${size + 10}-` }],
        [200, size, { Range: "bytes=0-1,5-6" }],
        [206, size - 50, { Range: "bytes=50-", "If-Range": httpEtag }],
        [200, size, { Range: "bytes=50-", "If-Range": '"0123456789abcdef0123456789abcdef"' }],
        [304, 0, { "If-None-Match": httpEtag }],
        [304, 0, { "If-Modified-Since": "Fri, 01 Jan 2100 00:00:00 GMT" }],
        [412, 0, { "If-Match": '"0123456789abcdef0123456789abcdef"' }],
        [412, 0, { "If-Unmodified-Since": "Thu, 01 Jan 2004 00:00:00 GMT" }],
      ];
      const answer = async (path, options) => {
        const r = await ask(path, options);
        return { status: r.status, headers: Object.fromEntries(r.headers), bytes: await bytesOf(r), logged };
      };
      for (const [status, length, headers] of cases) {
        const what = JSON.stringify(headers);
        const got = await answer(GOOD, { headers });
        expect([got.status, got.bytes.byteLength], what).toEqual([status, length]);
        expect(got, what).toEqual(await answer(ofAccount, { headers }));
        const head = await answer(GOOD, { method: "HEAD", headers });
        // HEAD knows no range: the whole file's headers, and no bytes.
        expect([head.status, head.bytes.byteLength, head.logged], what).toEqual([status === 206 ? 200 : status, 0, ""]);
        expect(head, what).toEqual(await answer(ofAccount, { method: "HEAD", headers }));
      }
    });

    it("a true link to a file the bucket does not have is 404 gone, and not counted", async () => {
      await env.RELEASES.delete(DMG_KEY);
      expect(await refused(await ask(GOOD))).toEqual([404, "gone"]);
      expect((await ask(GOOD, { method: "HEAD" })).status).toBe(404);
      expect(await rows()).toEqual([]);
    });

    it("without its own secret it is 500 and logged by where; without the account links' it opens, and the other way round", async () => {
      await seed(MAY);
      const ofAccount = await makeLink(ACCOUNT_KEY, "a", MAY.downloadKey);
      const line = JSON.stringify({ event: "error", where: "release.key", kind: "TypeError" });
      for (const [path, own, other] of [[GOOD, "PUBLIC_DOWNLOAD_SIGNING_KEY", "DOWNLOAD_SIGNING_KEY"], [ofAccount, "DOWNLOAD_SIGNING_KEY", "PUBLIC_DOWNLOAD_SIGNING_KEY"]]) {
        for (const value of [undefined, "short"]) {
          expect(await refused(await ask(path, { vars: { [own]: value, ...NOTHING } })), own).toEqual([500, "server_error"]);
          expect(logged, own).toBe(line);
          expect(await fetchAll(path, { vars: { [other]: value, IP_LIMIT_KEY: value } }), other).toBe(200);
        }
      }
    });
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
