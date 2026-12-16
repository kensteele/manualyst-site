// public-releases.test.mjs: downloads and updates without an account, against the shared fixture
// download-contract-v2.json: that the fixture is the pinned file, that its signatures, addresses and bodies
// are true ones, and that its links and those of download-contract-v1.json can never pass for each other.
// Then the three routes that know no account (what each answers and refuses, in which order, and what they
// count), and the limit on a network address: what it counts as one address, and that what it stores leads nowhere
// without the secret, nor from one day to the next.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERRORS } from "../src/errors.mjs";
import { hitIp } from "../src/limits.mjs";
import { LINK_SECONDS, PUBLIC_LINKS_PER_HOUR, canonicalUrl, checkFeedText, checkLatest, checkManifest, fileNames, signFeedText, zipName } from "../src/releases.mjs";
import { TOKEN_PATTERN, base64url, fromBase64url, sha256Hex } from "../src/util.mjs";
import { SITE, T0, advance, api, captureLogs, done, downloadFixture as F1, env, fresh, seedAccount } from "./helpers.mjs";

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
    expect(await refused(await ask(feed("arm64", "0.1.99")))).toEqual([404, "gone"]);
    await stock({ "latest.json": null });
    expect(await refused(await ask(download("arm64")))).toEqual([404, "gone"]);
    expect(logged).toBe("");
  });

  it("a broken manifest or feed is 500 with its own log line, never a half answer", async () => {
    const line = (where) => JSON.stringify({ event: "error", where, kind: "Error" });
    for (const over of [{ [MANIFEST_KEY]: null }, { [MANIFEST_KEY]: JSON.stringify({ ...manifest, files: [] }) }, { "latest.json": JSON.stringify({ v: 1 }) }]) {
      await stock(over);
      for (const path of [LATEST, download("arm64")]) {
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
