// public-releases.test.mjs: downloads and updates without an account, against the shared fixture
// download-contract-v2.json: that the fixture is the pinned file, that its signatures, addresses and bodies
// are true ones, and that its links and those of download-contract-v1.json can never pass for each other.
import { describe, expect, it } from "vitest";
import { ERRORS } from "../src/errors.mjs";
import { LINK_SECONDS, canonicalUrl, checkFeedText, checkLatest, checkManifest, fileNames, signFeedText, zipName } from "../src/releases.mjs";
import { TOKEN_PATTERN, base64url, fromBase64url, sha256Hex } from "../src/util.mjs";
import { downloadFixture as F1, env } from "./helpers.mjs";

/** The same bytes in the app and the site, each of which pins this sha256 too. */
const FIXTURE_SHA256 = "3ff73874571d94bbc1dcd8bbd0fa10d0c077def655ec8deb1237ed46a6d53db5";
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
