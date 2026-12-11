// releases.test.mjs: sign in to download (#192) against the shared fixture download-contract-v1.json:
// the newest release and a feed for every status but banned, the signed link (the fixture's vectors, every
// part tampered with, the expiry edge), the file itself with ranges and conditions, that a bad link costs
// no D1 or R2 read, the count (one per link), bad manifests and feeds, the hourly limit, the Origin rule,
// and what is logged. The release files here are a few hundred bytes: the fixture's sizes are a real
// release's, so a served file's Content-Length and ETag are checked by their shape, not its values.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReleaseError, parseArgs, runRelease } from "../scripts/release-core.mjs";
import { BANNED_MESSAGE, FEED_MAX_BYTES, LINK_SECONDS, NOTES_MAX_CHARS, RELEASE_CALLS_PER_HOUR, canonicalUrl, checkFeedText, checkLatest, checkManifest, fileNames, precondition, servedRange, signFeedText } from "../src/releases.mjs";
import { SITE, SUB, advance, api, captureLogs, done, downloadFixture as F, env, fresh, makeKey, seedAccount, token } from "./helpers.mjs";

const V = F.bucket["release.json"].version;
const NOW = F.clock.now;
const MAY = F.accounts.mayDownload;
const BANNED = F.accounts.banned;
const FORBIDDEN = { error: "forbidden", message: "Not allowed." };
const example = (name) => F.examples.find((e) => e.name === name);
const refusal = (name) => F.refusals.find((r) => r.name === name);
/** The path and query of a fixture link. */
const pathOf = (url) => url.slice("https://api.manualyst.com".length);
const GOOD = pathOf(F.signature.vectors[0].url);

/** A stand-in release file: a few hundred bytes that differ per file, so a mix-up shows. */
function fileBytes(name) {
  const bytes = new Uint8Array(300 + name.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 7 + name.charCodeAt(i % name.length)) % 251;
  return bytes;
}
const feedFor = (arch) => (arch === "arm64" ? F.feed.stored : F.feed.stored.replaceAll("arm64", "x64"));

/** Fills the bucket as the release script leaves it (the fixture's keys), `over` replacing or (null) leaving out a key. */
async function stock(over = {}) {
  const objects = {
    "latest.json": JSON.stringify(F.bucket["latest.json"]),
    [`releases/${V}/release.json`]: JSON.stringify(F.bucket["release.json"]),
    [`releases/${V}/update-mac-arm64.json`]: feedFor("arm64"),
    [`releases/${V}/update-mac-x64.json`]: feedFor("x64"),
    [`releases/${V}/SHA256SUMS.txt`]: "made up\n",
    ...Object.fromEntries(fileNames(V).map((name) => [`releases/${V}/${name}`, fileBytes(name)])),
    ...over,
  };
  expect(Object.keys(objects).sort()).toEqual([...F.bucket.keys].sort());
  for (const [key, value] of Object.entries(objects)) if (value !== null) await env.RELEASES.put(key, value);
}

const bannedToken = () => token({ sub: BANNED.account.id, email: BANNED.account.email });
const seedBanned = () => seedAccount({ id: BANNED.account.id, email: BANNED.account.email, status: "banned", downloadKey: BANNED.downloadKey });
const downloads = async () => (await env.DB.prepare("SELECT account_id, version, file, at, exp FROM downloads ORDER BY id").all()).results;
const bytesOf = async (r) => new Uint8Array(await r.arrayBuffer());
/** Reads the body (an unread R2 stream would outlive the test) and answers [status, error code]. */
const refused = async (r) => [r.status, (await r.json()).error];

beforeEach(async () => {
  await fresh();
  vi.setSystemTime(NOW * 1000);
  // Pending on purpose: a confirmed email is enough, approval is not needed.
  await seedAccount({ status: MAY.account.status, downloadKey: MAY.downloadKey });
});
afterEach(done);

describe("the fixture itself", () => {
  it("is for this Worker: its bucket, binding, secret, limits and wording are the code's", () => {
    expect(F.contract).toBe("download-contract-v1");
    expect(F.api.binding).toBe("RELEASES");
    expect(env.RELEASES).toBeTruthy();
    expect(JSON.parse(env.TEST_WRANGLER_CONFIG.replace(/^\s*\/\/.*$/gm, "")).r2_buckets).toContainEqual({ binding: F.api.binding, bucket_name: F.api.bucket });
    expect(env.DOWNLOAD_SIGNING_KEY).toBe(F.signature.vectors[0].key);
    expect(F.limits).toEqual({ linkSeconds: LINK_SECONDS, latestAndFeedPerAccountPerHour: RELEASE_CALLS_PER_HOUR, notesMaxChars: NOTES_MAX_CHARS, feedMaxBytes: FEED_MAX_BYTES });
    expect(F.signature.ttlSeconds).toBe(LINK_SECONDS);
    expect(F.messages.banned).toBe(BANNED_MESSAGE);
    expect(F.newCodes).toEqual([]);
    expect(MAY.account.id).toBe(SUB);
    expect(F.feed.canonicalUrl).toBe(canonicalUrl(V, `Manualyst-${V}-arm64.zip`));
    expect(F.bucket["release.json"].files.map((f) => f.name)).toEqual(fileNames(V));
  });
});

describe("the fixture's answers", () => {
  beforeEach(() => stock());

  it("releases.latest: the manifest with a link signed for this account on every file, byte for byte", async () => {
    const e = example("releases.latest");
    const r = await api(e.path, { auth: true });
    expect(r.status).toBe(e.status);
    expect(r.headers.get("content-type")).toBe(e.responseHeaders["content-type"]);
    const body = await r.json();
    expect(body).toEqual(e.response);
    for (const f of body.files) expect(f.url).toMatch(new RegExp(F.patterns.signedUrl));
    expect(body.files[0].expiresAt).toBe(F.clock.expiresAt);
    // Minting a link counts nothing.
    expect(await downloads()).toEqual([]);
  });

  it("releases.feed: the stored text with only its zip's address replaced by the signed one", async () => {
    const e = example("releases.feed");
    const r = await api(e.path, { auth: true });
    expect(r.status).toBe(e.status);
    expect(r.headers.get("content-type")).toBe(e.responseHeaders["content-type"]);
    const text = await r.text();
    expect(text).toBe(e.responseText);
    expect(text).toBe(F.feed.signed);
    expect(text.replace(F.feed.signedUrl, F.feed.canonicalUrl)).toBe(F.feed.stored);
    expect(new TextEncoder().encode(text).byteLength).toBeLessThanOrEqual(F.limits.feedMaxBytes);
    // The other feed is the other zip's, signed for the same account.
    const x64 = JSON.parse(await (await api(`/v1/releases/${V}/feed/x64`, { auth: true })).text());
    expect(x64.releases[0].updateTo.url).toBe(example("releases.latest").response.files[3].url);
  });

  it("dl.file and dl.zip: the bytes, as an attachment of the right type, with a length and an ETag", async () => {
    for (const name of ["dl.file", "dl.zip"]) {
      const e = example(name);
      const file = e.path.split("?")[0].split("/").pop();
      const r = await api(e.path);
      expect(r.status, name).toBe(e.status);
      for (const k of ["Content-Type", "Content-Disposition", "Accept-Ranges"]) expect(r.headers.get(k), `${name}: ${k}`).toBe(e.responseHeaders[k]);
      expect(r.headers.get("Content-Length")).toBe(String(fileBytes(file).byteLength));
      expect(r.headers.get("ETag")).toMatch(/^"[0-9a-f]{32}"$/);
      expect(e.responseHeaders.ETag).toMatch(/^"[0-9a-f]{32}"$/);
      expect(r.headers.get("Content-Range")).toBeNull();
      expect(await bytesOf(r)).toEqual(fileBytes(file));
      for (const [k, v] of Object.entries(F.api.commonHeaders)) expect(r.headers.get(k), `${name}: ${k}`).toBe(v);
    }
  });

  it("dl.range: 206 with the range's bytes, its length and a Content-Range", async () => {
    const e = example("dl.range");
    const whole = fileBytes(`Manualyst-${V}-arm64.dmg`);
    const r = await api(e.path, { headers: { Range: "bytes=10-49" } });
    expect(r.status).toBe(e.status);
    expect(Object.keys(e.responseHeaders).sort()).toEqual(["Accept-Ranges", "Content-Disposition", "Content-Length", "Content-Range", "Content-Type", "ETag"]);
    for (const k of ["Content-Type", "Content-Disposition", "Accept-Ranges"]) expect(r.headers.get(k), k).toBe(e.responseHeaders[k]);
    expect(r.headers.get("Content-Length")).toBe("40");
    expect(r.headers.get("Content-Range")).toBe(`bytes 10-49/${whole.byteLength}`);
    expect(e.responseHeaders["Content-Range"]).toMatch(/^bytes \d+-\d+\/\d+$/);
    expect(await bytesOf(r)).toEqual(whole.slice(10, 50));
  });

  it("covers every example the fixture lists", () => {
    expect(F.examples.map((e) => e.name)).toEqual(["releases.latest", "releases.feed", "dl.file", "dl.zip", "dl.range"]);
  });
});

describe("the fixture's refusals", () => {
  /** What each refusal needs before its request; the default is a stocked bucket. */
  const setups = {
    "latest.banned": seedBanned,
    "feed.banned": seedBanned,
    "dl.banned": seedBanned,
    "dl.expired": () => vi.setSystemTime(refusal("dl.expired").now * 1000),
    "latest.unknownRelease": async () => {
      await env.RELEASES.delete([...F.bucket.keys]);
    },
    "dl.unknownFile": () => env.RELEASES.delete(refusal("dl.unknownFile").missingObject),
    "latest.rateLimited": async () => {
      for (let i = 0; i < F.limits.latestAndFeedPerAccountPerHour; i++) expect((await api("/v1/releases/latest", { auth: true })).status).toBe(200);
      advance(1800);
    },
    "latest.badManifest": () => env.RELEASES.put(`releases/${V}/release.json`, JSON.stringify({ ...F.bucket["release.json"], files: [{ name: "Manualyst.dmg", size: 1, sha256: "0".repeat(64) }] })),
  };

  for (const r of F.refusals) {
    it(`${r.name}: ${r.status} ${r.response.error}`, async () => {
      await stock();
      if (setups[r.name]) await setups[r.name]();
      const auth = r.auth ? (r.name.includes("banned") ? await bannedToken() : true) : undefined;
      const answer = await api(r.path, { method: r.method, auth });
      expect(answer.status).toBe(r.status);
      expect(answer.headers.get("content-type")).toBe("application/json; charset=utf-8");
      expect(await answer.json()).toEqual(r.response);
      for (const [k, v] of Object.entries(r.responseHeaders || {})) expect(answer.headers.get(k), k).toBe(v);
      for (const [k, v] of Object.entries(F.api.commonHeaders)) expect(answer.headers.get(k), k).toBe(v);
      expect(await downloads()).toEqual([]);
    });
  }

  it("covers every refusal the fixture lists, and its error table is this Worker's", async () => {
    expect(F.refusals.map((r) => r.name)).toEqual([
      "latest.signedOut", "feed.signedOut", "latest.banned", "feed.banned", "dl.banned", "dl.expired", "dl.tampered", "dl.unsigned",
      "latest.unknownRelease", "feed.unknownRelease", "dl.unknownRelease", "dl.unknownFile", "dl.unknownFile.badName", "dl.unknownFile.otherVersion",
      "feed.badArch", "latest.rateLimited", "latest.badManifest",
    ]);
    const { ERRORS } = await import("../src/errors.mjs");
    for (const e of F.errors) expect(ERRORS[e.code], e.code).toEqual([e.status, e.message]);
  });
});

describe("who may ask for a release", () => {
  beforeEach(() => stock());

  it("pending, approved and suspended accounts get the release and a feed; only a banned one does not", async () => {
    expect(Object.keys(F.statuses)).toEqual(["pending", "approved", "suspended", "banned"]);
    for (const [status, { download }] of Object.entries(F.statuses)) {
      await env.DB.prepare("UPDATE accounts SET status = ?1 WHERE id = ?2").bind(status, SUB).run();
      for (const path of ["/v1/releases/latest", `/v1/releases/${V}/feed/arm64`]) {
        const r = await api(path, { auth: true });
        if (download) {
          expect(r.status, `${status} ${path}`).toBe(200);
          await r.text();
        } else {
          expect(r.status, `${status} ${path}`).toBe(403);
          expect(await r.json()).toEqual({ error: "banned", message: "This account cannot download Manualyst." });
        }
      }
      // The same holds for a link: the status is read when the file is asked for.
      const file = await api(GOOD);
      expect(file.status, `${status} link`).toBe(download ? 200 : 403);
      await file.arrayBuffer();
    }
  });

  it("an account's first call may be for a release: the row is made, pending, and the release answered", async () => {
    const r = await api("/v1/releases/latest", { auth: await token({ sub: "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e", email: "new@example.com" }) });
    expect(r.status).toBe(200);
    const row = await env.DB.prepare("SELECT status, download_key FROM accounts WHERE email = 'new@example.com'").first();
    expect(row.status).toBe("pending");
    expect(row.download_key).toMatch(new RegExp(F.patterns.accountKey));
    const { files } = await r.json();
    expect(files[0].url).toContain(`&a=${row.download_key}&s=`);
    // And that link opens.
    const file = await api(pathOf(files[0].url));
    expect(file.status).toBe(200);
    await file.arrayBuffer();
  });

  it("signed out, a bad token or an unconfirmed address: 401, and nothing about the release", async () => {
    const other = await makeKey("another-key");
    const tokens = [undefined, "not.a.token", await token({}, { key: other }), await token({ exp: NOW - 100, iat: NOW - 3700 }), await token({ amr: [{ method: "password", timestamp: 1 }] }), await token({ amr: undefined })];
    for (const auth of tokens) {
      for (const path of ["/v1/releases/latest", `/v1/releases/${V}/feed/arm64`, `/v1/releases/${V}/feed/universal`]) {
        const r = await api(path, { auth });
        expect(r.status, path).toBe(401);
        expect(await r.json()).toEqual({ error: "unauthorized", message: "Sign in again." });
      }
    }
  });

  it("the Origin rule holds for the new routes: the site's origin gets CORS, any other and null are refused", async () => {
    const site = await api("/v1/releases/latest", { auth: true, origin: SITE });
    expect(site.status).toBe(200);
    expect(site.headers.get("access-control-allow-origin")).toBe(SITE);
    await site.text();
    for (const origin of ["null", "https://evil.example", "http://manualyst.com"]) {
      for (const [path, auth] of [["/v1/releases/latest", true], [`/v1/releases/${V}/feed/arm64`, true], [GOOD, undefined]]) {
        const r = await api(path, { auth, origin });
        expect(await refused(r), `${origin} ${path}`).toEqual([403, "forbidden"]);
        expect(r.headers.get("access-control-allow-origin")).toBeNull();
      }
    }
    expect(await downloads()).toEqual([]);
  });

  it("only GET, and only these paths: the rest is an unknown route, and anything else under /v1/dl/ is forbidden", async () => {
    for (const [method, path] of [["POST", "/v1/releases/latest"], ["DELETE", `/v1/releases/${V}/feed/arm64`], ["POST", GOOD], ["GET", "/v1/releases"], ["GET", `/v1/releases/${V}/feed`], ["GET", "/v1/dl"]]) {
      expect(await refused(await api(path, { method, auth: true })), `${method} ${path}`).toEqual([400, "bad_request"]);
    }
    for (const path of ["/v1/dl/", `/v1/dl/${V}`, `/v1/dl/${V}/`, `/v1/dl/${V}/a/b`, `/v1/dl/${V}/release.json`, `/v1/dl/${V}/update-mac-arm64.json`, "/v1/dl/latest.json"]) {
      expect(await refused(await api(path)), path).toEqual([403, "forbidden"]);
    }
    for (const [version, arch] of [["0.1", "arm64"], ["v0.1.12", "arm64"], [V, "ARM64"], [V, "universal"], ["1234567.0.0", "x64"]]) {
      expect(await refused(await api(`/v1/releases/${version}/feed/${arch}`, { auth: true })), `${version} ${arch}`).toEqual([400, "bad_request"]);
    }
  });
});

describe("the signed link", () => {
  beforeEach(() => stock());

  it("the fixture's vectors: each key signs and checks as written, and the tampered one fails", async () => {
    expect(F.signature.vectors.map((v) => v.valid)).toEqual([true, true, false]);
    const other = { id: "5d6e7f80-9a0b-4c1d-8e2f-3a4b5c6d7e8f", email: "other@example.com" };
    await seedAccount({ ...other, downloadKey: F.signature.vectors[1].a });
    for (const v of F.signature.vectors) {
      expect(v.url).toBe(`https://api.manualyst.com/v1/dl/${v.message.split("/").slice(0, 2).join("/")}?e=${v.e}&a=${v.a}&s=${v.sig}`);
      const vars = { DOWNLOAD_SIGNING_KEY: v.key };
      // At e itself the link still passes.
      vi.setSystemTime(v.e * 1000);
      const r = await api(pathOf(v.url), { vars });
      expect(r.status, v.name).toBe(v.valid ? 200 : 403);
      await r.arrayBuffer();
      if (!v.valid) continue;
      // And the Worker mints exactly that link, ten minutes before e, for that account under that key.
      vi.setSystemTime((v.e - F.signature.ttlSeconds) * 1000);
      const auth = v.a === MAY.downloadKey ? true : await token({ sub: other.id, email: other.email });
      const { files } = await (await api("/v1/releases/latest", { auth, vars })).json();
      expect(files.find((f) => f.name === v.file).url, v.name).toBe(v.url);
      // Under the other key the same link is refused.
      const wrongKey = F.signature.vectors.find((o) => o.key !== v.key).key;
      expect(await refused(await api(pathOf(v.url), { vars: { DOWNLOAD_SIGNING_KEY: wrongKey } })), v.name).toEqual([403, "forbidden"]);
    }
  });

  it("passes until e and is refused from e + 1, with no leeway", async () => {
    const v = F.signature.vectors[0];
    for (const [at, status] of [[NOW, 200], [v.e - 1, 200], [v.e, 200], [v.e + 1, 403], [v.e + 86400, 403]]) {
      vi.setSystemTime(at * 1000);
      const r = await api(GOOD);
      expect(r.status, String(at)).toBe(status);
      await r.arrayBuffer();
    }
  });

  it("a link with any part changed is forbidden: version, file, e, a, s, their order, an extra or a missing one", async () => {
    await seedBanned();
    const v = F.signature.vectors[0];
    const link = ({ version = v.version, file = v.file, query = `?e=${v.e}&a=${v.a}&s=${v.sig}` } = {}) => `/v1/dl/${version}/${file}${query}`;
    expect(link()).toBe(GOOD);
    // "M" and "N" spell the same last four bits: the same 32 bytes, another spelling.
    expect(v.sig.endsWith("M")).toBe(true);
    const respelled = `${v.sig.slice(0, -1)}N`;
    const changed = {
      version: link({ version: "0.1.13", file: v.file.replace(V, "0.1.13") }),
      file: link({ file: `Manualyst-${V}-x64.dmg` }),
      "file kind": link({ file: `Manualyst-${V}-arm64.zip` }),
      "e later": link({ query: `?e=${v.e + 1}&a=${v.a}&s=${v.sig}` }),
      "e with a leading zero": link({ query: `?e=0${v.e}&a=${v.a}&s=${v.sig}` }),
      "e too long": link({ query: `?e=${"9".repeat(13)}&a=${v.a}&s=${v.sig}` }),
      "another account's a": link({ query: `?e=${v.e}&a=${F.signature.vectors[1].a}&s=${v.sig}` }),
      "s of another link": link({ query: `?e=${v.e}&a=${v.a}&s=${F.signature.vectors[1].sig}` }),
      "s with one character changed": link({ query: `?e=${v.e}&a=${v.a}&s=A${v.sig.slice(1)}` }),
      "s spelled another way": link({ query: `?e=${v.e}&a=${v.a}&s=${respelled}` }),
      "s too short": link({ query: `?e=${v.e}&a=${v.a}&s=${v.sig.slice(1)}` }),
      "s padded": link({ query: `?e=${v.e}&a=${v.a}&s=${v.sig}=` }),
      "another order": link({ query: `?a=${v.a}&e=${v.e}&s=${v.sig}` }),
      "an extra parameter": link({ query: `?e=${v.e}&a=${v.a}&s=${v.sig}&x=1` }),
      "an extra parameter first": link({ query: `?x=1&e=${v.e}&a=${v.a}&s=${v.sig}` }),
      "no e": link({ query: `?a=${v.a}&s=${v.sig}` }),
      "no a": link({ query: `?e=${v.e}&s=${v.sig}` }),
      "no s": link({ query: `?e=${v.e}&a=${v.a}` }),
      "no query": link({ query: "" }),
      "an encoded path": link({ file: v.file.replace("-arm64", "%2Darm64") }),
    };
    for (const [what, path] of Object.entries(changed)) {
      const r = await api(path);
      expect(r.status, what).toBe(403);
      expect(await r.json(), what).toEqual(FORBIDDEN);
    }
    expect(await downloads()).toEqual([]);
    const good = await api(GOOD);
    expect(good.status).toBe(200);
    await good.arrayBuffer();
  });

  it("e is 1 to 12 digits even when the signature is true: a longer one is refused on its shape", async () => {
    const v = F.signature.vectors[0];
    const key = await crypto.subtle.importKey("raw", Uint8Array.from(v.keyHex.match(/../g), (h) => parseInt(h, 16)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signed = async (e) => {
      const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${v.version}/${v.file}/${e}/${v.a}`)));
      return `/v1/dl/${v.version}/${v.file}?e=${e}&a=${v.a}&s=${btoa(String.fromCharCode(...mac)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
    };
    // The test's own signing is the Worker's: it makes the fixture's link.
    expect(await signed(v.e)).toBe(GOOD);
    const twelve = await api(await signed("9".repeat(12)));
    expect(twelve.status).toBe(200);
    await twelve.arrayBuffer();
    expect(await refused(await api(await signed("9".repeat(13))))).toEqual([403, "forbidden"]);
    expect("9".repeat(13)).not.toMatch(new RegExp(F.patterns.expires));
  });

  it("a bad link costs no read: with D1 and R2 taken away, a bad shape, a bad signature and an expired link are still 403", async () => {
    const v = F.signature.vectors[0];
    const none = { DB: null, RELEASES: null };
    const bad = [`/v1/dl/${V}/Manualyst-${V}-arm64.pkg?e=${v.e}&a=${v.a}&s=${v.sig}`, `/v1/dl/${V}/${v.file}`, pathOf(F.signature.vectors[2].url), GOOD.replace(v.sig, `A${v.sig.slice(1)}`)];
    for (const path of bad) expect(await refused(await api(path, { vars: none })), path).toEqual([403, "forbidden"]);
    vi.setSystemTime((v.e + 1) * 1000);
    expect(await refused(await api(GOOD, { vars: none }))).toEqual([403, "forbidden"]);
    // The stand-in does bite: a link that passes all three goes on to D1, and fails there.
    vi.setSystemTime(NOW * 1000);
    expect(await refused(await api(GOOD, { vars: none }))).toEqual([500, "server_error"]);
    expect(await refused(await api(GOOD, { vars: { RELEASES: null } }))).toEqual([500, "server_error"]);
  });

  it("a banned account's link stops at once and comes back with an unban; a deleted account's never does", async () => {
    const open = async () => {
      const r = await api(GOOD);
      await r.arrayBuffer();
      return r.status;
    };
    expect(await open()).toBe(200);
    await env.DB.prepare("UPDATE accounts SET status = 'banned' WHERE id = ?1").bind(SUB).run();
    expect(await open()).toBe(403);
    await env.DB.prepare("UPDATE accounts SET status = 'pending' WHERE id = ?1").bind(SUB).run();
    expect(await open()).toBe(200);
    expect((await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" } })).status).toBe(204);
    expect(await open()).toBe(403);
  });

  it("without the signing key nothing is signed or served: 500, logged by where, never 200", async () => {
    for (const key of [undefined, "", "short", `${F.signature.vectors[0].key}x`, "!".repeat(43)]) {
      const vars = { DOWNLOAD_SIGNING_KEY: key };
      const logs = await captureLogs(async () => {
        expect(await refused(await api("/v1/releases/latest", { auth: true, vars })), String(key)).toEqual([500, "server_error"]);
        expect(await refused(await api(`/v1/releases/${V}/feed/arm64`, { auth: true, vars })), String(key)).toEqual([500, "server_error"]);
        expect(await refused(await api(GOOD, { vars })), String(key)).toEqual([500, "server_error"]);
      });
      expect(logs).toContain('"where":"release.key"');
    }
  });
});

describe("the file", () => {
  beforeEach(() => stock());
  const NAME = `Manualyst-${V}-arm64.dmg`;
  const whole = fileBytes(NAME);
  const size = whole.byteLength;

  it("ranges: from an offset, a suffix, to past the end; one that cannot be served is the whole file", async () => {
    const cases = [
      ["bytes=0-0", 206, 0, 1],
      [`bytes=100-`, 206, 100, size - 100],
      ["bytes=-25", 206, size - 25, 25],
      [`bytes=${size - 5}-${size + 500}`, 206, size - 5, 5],
      ["bytes=0-", 200, 0, size],
      [`bytes=${size + 10}-${size + 20}`, 200, 0, size],
      ["bytes=0-1,5-6", 200, 0, size],
      ["bytes=abc", 200, 0, size],
    ];
    for (const [range, status, offset, length] of cases) {
      const r = await api(GOOD, { headers: { Range: range } });
      expect(r.status, range).toBe(status);
      expect(r.headers.get("Content-Length"), range).toBe(String(length));
      expect(r.headers.get("Content-Range"), range).toBe(status === 206 ? `bytes ${offset}-${offset + length - 1}/${size}` : null);
      expect(r.headers.get("Accept-Ranges")).toBe("bytes");
      expect(await bytesOf(r), range).toEqual(whole.slice(offset, offset + length));
    }
  });

  it("a resume names the object it began with (If-Range): the same one continues, a replaced one starts over", async () => {
    const first = await api(GOOD);
    const etag = first.headers.get("ETag");
    await first.arrayBuffer();
    const same = await api(GOOD, { headers: { Range: "bytes=50-", "If-Range": etag } });
    expect(same.status).toBe(206);
    expect(await bytesOf(same)).toEqual(whole.slice(50));
    for (const stale of ['"0123456789abcdef0123456789abcdef"', "Sat, 12 Dec 2026 00:00:00 GMT"]) {
      const other = await api(GOOD, { headers: { Range: "bytes=50-", "If-Range": stale } });
      expect(other.status, stale).toBe(200);
      expect(other.headers.get("Content-Range")).toBeNull();
      expect(other.headers.get("Content-Length")).toBe(String(size));
      expect(await bytesOf(other)).toEqual(whole);
    }
  });

  it("a condition that does not hold sends no bytes and counts nothing: 304 for If-None-Match, 412 for If-Match", async () => {
    const stored = await env.RELEASES.head(`releases/${V}/${NAME}`);
    const unchanged = await api(GOOD, { headers: { "If-None-Match": stored.httpEtag } });
    expect(unchanged.status).toBe(304);
    expect(unchanged.headers.get("ETag")).toBe(stored.httpEtag);
    expect(unchanged.headers.get("Content-Length")).toBeNull();
    expect((await unchanged.arrayBuffer()).byteLength).toBe(0);
    const failed = await api(GOOD, { headers: { "If-Match": '"0123456789abcdef0123456789abcdef"' } });
    expect(failed.status).toBe(412);
    expect((await failed.arrayBuffer()).byteLength).toBe(0);
    // The date conditions the same way: a cache's question is 304, a guard is 412.
    const notSince = await api(GOOD, { headers: { "If-Modified-Since": "Fri, 01 Jan 2100 00:00:00 GMT" } });
    expect(notSince.status).toBe(304);
    await notSince.arrayBuffer();
    const changedSince = await api(GOOD, { headers: { "If-Unmodified-Since": "Thu, 01 Jan 2004 00:00:00 GMT" } });
    expect(changedSince.status).toBe(412);
    await changedSince.arrayBuffer();
    // Which one it is comes from the comparison, not from which headers came: a guard that holds beside
    // a cache's question that says "unchanged" is 304, and a guard that fails wins over it.
    const other = '"0123456789abcdef0123456789abcdef"';
    const both = await api(GOOD, { headers: { "If-Match": stored.httpEtag, "If-None-Match": stored.httpEtag } });
    expect(both.status).toBe(304);
    await both.arrayBuffer();
    const guardFails = await api(GOOD, { headers: { "If-Match": other, "If-None-Match": stored.httpEtag } });
    expect(guardFails.status).toBe(412);
    await guardFails.arrayBuffer();
    const dateHolds = await api(GOOD, { headers: { "If-Unmodified-Since": "Fri, 01 Jan 2100 00:00:00 GMT", "If-None-Match": stored.httpEtag } });
    expect(dateHolds.status).toBe(304);
    await dateHolds.arrayBuffer();
    expect(await downloads()).toEqual([]);
    // No bytes, and still every common header: nothing here may be kept by a cache.
    for (const r of [unchanged, failed, notSince, changedSince, both, guardFails]) {
      for (const [k, v] of Object.entries(F.api.commonHeaders)) expect(r.headers.get(k), `${r.status}: ${k}`).toBe(v);
    }
    // One that holds is served as usual.
    const held = await api(GOOD, { headers: { "If-Match": stored.httpEtag } });
    expect(held.status).toBe(200);
    expect(await bytesOf(held)).toEqual(whole);
  });

  it("the conditions by themselves: guards before a cache's questions, entity tags before dates, whole seconds", () => {
    const object = { httpEtag: '"abc"', uploaded: new Date("2026-12-20T18:00:00.900Z") };
    const status = (h) => precondition(new Headers(h), object);
    expect(status({})).toBeNull();
    expect(status({ "if-match": '"abc"' })).toBeNull();
    expect(status({ "if-match": "*" })).toBeNull();
    expect(status({ "if-match": '"x", "abc"' })).toBeNull();
    expect(status({ "if-match": '"x"' })).toBe(412);
    // If-Match decides alone: a date beside it is not read.
    expect(status({ "if-match": '"abc"', "if-unmodified-since": "Thu, 01 Jan 2004 00:00:00 GMT" })).toBeNull();
    expect(status({ "if-unmodified-since": "Sun, 20 Dec 2026 17:59:59 GMT" })).toBe(412);
    expect(status({ "if-unmodified-since": "Sun, 20 Dec 2026 18:00:00 GMT" })).toBeNull();
    expect(status({ "if-unmodified-since": "not a date" })).toBeNull();
    expect(status({ "if-none-match": '"abc"' })).toBe(304);
    expect(status({ "if-none-match": 'W/"abc"' })).toBe(304);
    expect(status({ "if-none-match": "*" })).toBe(304);
    expect(status({ "if-none-match": '"x"' })).toBeNull();
    // If-None-Match decides alone too.
    expect(status({ "if-none-match": '"x"', "if-modified-since": "Fri, 01 Jan 2100 00:00:00 GMT" })).toBeNull();
    expect(status({ "if-modified-since": "Sun, 20 Dec 2026 18:00:00 GMT" })).toBe(304);
    expect(status({ "if-modified-since": "Sun, 20 Dec 2026 17:59:59 GMT" })).toBeNull();
    expect(status({ "if-match": '"abc"', "if-none-match": '"abc"' })).toBe(304);
    expect(status({ "if-match": '"x"', "if-none-match": '"abc"' })).toBe(412);
  });

  it("206 carries the common headers too", async () => {
    const r = await api(GOOD, { headers: { Range: "bytes=0-9" } });
    expect(r.status).toBe(206);
    await r.arrayBuffer();
    for (const [k, v] of Object.entries(F.api.commonHeaders)) expect(r.headers.get(k), k).toBe(v);
  });

  /** A stand-in for the bucket whose one object answers as `make(options)` says. */
  const standIn = (make) => {
    const seen = [];
    return { seen, get: async (key, options) => (seen.push(options), make(options)) };
  };
  const objectWith = (range, size = 100) => ({ size, httpEtag: '"0123456789abcdef0123456789abcdef"', uploaded: new Date(), range, body: new Response(new Uint8Array(8)).body });

  it("every shape R2 may give a served range: offset and length, either alone, a suffix, or none", async () => {
    const cases = [
      [{ offset: 0, length: 100 }, 200, 100, null],
      [undefined, 200, 100, null],
      [{ offset: 10, length: 20 }, 206, 20, "bytes 10-29/100"],
      [{ offset: 95 }, 206, 5, "bytes 95-99/100"],
      [{ length: 10 }, 206, 10, "bytes 0-9/100"],
      [{ suffix: 10 }, 206, 10, "bytes 90-99/100"],
      [{ suffix: 100 }, 200, 100, null],
      // A suffix longer than the file is the whole file, never a negative offset.
      [{ suffix: 500 }, 200, 100, null],
      [{ offset: 90, length: 500 }, 206, 10, "bytes 90-99/100"],
    ];
    for (const [range, status, length, contentRange] of cases) {
      const r = await api(GOOD, { headers: { Range: "bytes=1-2" }, vars: { RELEASES: standIn(() => objectWith(range)) } });
      await r.arrayBuffer();
      expect(r.status, JSON.stringify(range)).toBe(status);
      expect(r.headers.get("Content-Length"), JSON.stringify(range)).toBe(String(length));
      expect(r.headers.get("Content-Range"), JSON.stringify(range)).toBe(contentRange);
    }
    expect(servedRange({ suffix: 10 }, 100)).toEqual({ offset: 90, length: 10 });
    expect(servedRange({ suffix: 500 }, 100)).toEqual({ offset: 0, length: 100 });
    expect(servedRange({ offset: 500 }, 100)).toEqual({ offset: 100, length: 0 });
  });

  it("a bucket that throws for a range it cannot serve: the whole file as 200, never a 500; without a Range the failure is real", async () => {
    const throwing = standIn((options) => {
      if (options.range) throw new RangeError("The requested range is not satisfiable (10039)");
      return env.RELEASES.get(`releases/${V}/${NAME}`, options);
    });
    const logs = await captureLogs(async () => {
      const r = await api(GOOD, { headers: { Range: `bytes=${size + 10}-` }, vars: { RELEASES: throwing } });
      expect(r.status).toBe(200);
      expect(r.headers.get("Content-Length")).toBe(String(size));
      expect(r.headers.get("Content-Range")).toBeNull();
      expect(await bytesOf(r)).toEqual(whole);
    });
    expect(logs).toContain(JSON.stringify({ event: "error", where: "download.range", kind: "RangeError" }));
    // The second read asks for no range, and still carries the request's conditions.
    expect(throwing.seen.map((o) => Object.keys(o).sort())).toEqual([["onlyIf", "range"], ["onlyIf"]]);
    expect(await downloads()).toHaveLength(1);
    const broken = standIn(() => { throw new Error("bucket down"); });
    expect(await refused(await api(GOOD, { vars: { RELEASES: broken } }))).toEqual([500, "server_error"]);
    expect(broken.seen).toHaveLength(1);
    // With a Range and a bucket that is simply down, the fallback fails too: 500, after two tries.
    expect(await refused(await api(GOOD, { headers: { Range: "bytes=0-1" }, vars: { RELEASES: broken } }))).toEqual([500, "server_error"]);
    expect(broken.seen).toHaveLength(3);
  });

  it("HEAD: the same checks and the whole file's headers, no body, no count, no log line", async () => {
    const logs = await captureLogs(async () => {
      const r = await api(GOOD, { method: "HEAD", headers: { Range: "bytes=0-9" } });
      expect(r.status).toBe(200);
      const e = example("dl.file");
      for (const k of ["Content-Type", "Content-Disposition", "Accept-Ranges"]) expect(r.headers.get(k), k).toBe(e.responseHeaders[k]);
      expect(r.headers.get("Content-Length")).toBe(String(size));
      expect(r.headers.get("Content-Range")).toBeNull();
      expect(r.headers.get("ETag")).toBe((await env.RELEASES.head(`releases/${V}/${NAME}`)).httpEtag);
      expect((await r.arrayBuffer()).byteLength).toBe(0);
      for (const [k, v] of Object.entries(F.api.commonHeaders)) expect(r.headers.get(k), k).toBe(v);
    });
    expect(logs).toBe("");
    expect(await downloads()).toEqual([]);
    // It reads the object's record only, never its bytes.
    const used = [];
    const spy = { head: (key) => (used.push(key), env.RELEASES.head(key)), get: () => { throw new Error("HEAD must not get"); } };
    expect((await api(GOOD, { method: "HEAD", vars: { RELEASES: spy } })).status).toBe(200);
    expect(used).toEqual([`releases/${V}/${NAME}`]);
    // Every refusal a GET has, in the same order, and before any read.
    const v = F.signature.vectors[0];
    const none = { DB: null, RELEASES: null };
    expect((await api(`/v1/dl/${V}/${NAME}`, { method: "HEAD", vars: none })).status).toBe(403);
    expect((await api(GOOD.replace(v.sig, `A${v.sig.slice(1)}`), { method: "HEAD", vars: none })).status).toBe(403);
    expect((await api(refusal("dl.unknownRelease").path, { method: "HEAD" })).status).toBe(404);
    const etag = (await env.RELEASES.head(`releases/${V}/${NAME}`)).httpEtag;
    expect((await api(GOOD, { method: "HEAD", headers: { "If-None-Match": etag } })).status).toBe(304);
    expect((await api(GOOD, { method: "HEAD", headers: { "If-Match": '"nope"' } })).status).toBe(412);
    await env.DB.prepare("UPDATE accounts SET status = 'banned' WHERE id = ?1").bind(SUB).run();
    expect((await api(GOOD, { method: "HEAD" })).status).toBe(403);
    vi.setSystemTime((v.e + 1) * 1000);
    expect((await api(GOOD, { method: "HEAD", vars: none })).status).toBe(403);
    // HEAD is for files only: the release routes stay GET.
    expect((await api("/v1/releases/latest", { method: "HEAD", auth: true })).status).toBe(400);
  });

  it("only a release's four files are ever read: the manifest, a feed and the sums are not downloads", async () => {
    const got = [];
    const spy = { get: (key, ...rest) => (got.push(key), env.RELEASES.get(key, ...rest)) };
    const r = await api(GOOD, { vars: { RELEASES: spy } });
    expect(r.status).toBe(200);
    await r.arrayBuffer();
    expect(got).toEqual([`releases/${V}/${NAME}`]);
  });

  it("logs a served file by its version and name only: never the account's key, the signature or the link", async () => {
    const v = F.signature.vectors[0];
    const logs = await captureLogs(async () => {
      await (await api(GOOD)).arrayBuffer();
      await (await api("/v1/releases/latest", { auth: true })).text();
      await (await api(GOOD.replace(v.sig, `A${v.sig.slice(1)}`))).text();
    });
    expect(logs.split("\n")).toEqual([JSON.stringify({ event: "download", version: V, file: NAME })]);
    for (const secret of [v.a, v.sig, String(v.e), "e=", "/v1/dl", env.DOWNLOAD_SIGNING_KEY]) expect(logs.includes(secret), secret).toBe(false);
  });
});

describe("counting", () => {
  beforeEach(() => stock());
  const NAME = `Manualyst-${V}-arm64.dmg`;
  const fetchAll = async (path, headers) => {
    const r = await api(path, { headers });
    await r.arrayBuffer();
    return r.status;
  };

  it("one download is one link fetched at least once: a retry, a range and a resume of it count nothing more", async () => {
    expect(await fetchAll(GOOD)).toBe(200);
    expect(await downloads()).toEqual([{ account_id: SUB, version: V, file: NAME, at: NOW, exp: F.clock.e }]);
    advance(30);
    // A repeat is not a failed count: nothing but the served files is logged.
    const logs = await captureLogs(async () => {
      expect(await fetchAll(GOOD)).toBe(200);
      expect(await fetchAll(GOOD, { Range: "bytes=0-9" })).toBe(206);
      expect(await fetchAll(GOOD, { Range: "bytes=10-" })).toBe(206);
      await Promise.all([fetchAll(GOOD, { Range: "bytes=0-99" }), fetchAll(GOOD, { Range: "bytes=100-" })]);
    });
    expect(logs).not.toContain('"event":"error"');
    expect(logs.split("\n")).toHaveLength(5);
    expect(await downloads()).toEqual([{ account_id: SUB, version: V, file: NAME, at: NOW, exp: F.clock.e }]);
  });

  it("two links are two downloads: a later link for the same file, another file, another account", async () => {
    const links = async (auth = true) => (await (await api("/v1/releases/latest", { auth })).json()).files.map((f) => pathOf(f.url));
    const first = await links();
    expect(first[0]).toBe(GOOD);
    await fetchAll(first[0]);
    await fetchAll(first[2]);
    advance(60);
    const second = await links();
    expect(second[0]).not.toBe(first[0]);
    await fetchAll(second[0]);
    const other = { id: "5d6e7f80-9a0b-4c1d-8e2f-3a4b5c6d7e8f", email: "other@example.com" };
    await seedAccount({ ...other, downloadKey: F.signature.vectors[1].a });
    await fetchAll((await links(await token({ sub: other.id, email: other.email })))[0]);
    expect((await downloads()).map((d) => [d.account_id, d.file, d.exp])).toEqual([
      [SUB, NAME, F.clock.e],
      [SUB, `Manualyst-${V}-arm64.zip`, F.clock.e],
      [SUB, NAME, F.clock.e + 60],
      [other.id, NAME, F.clock.e + 60],
    ]);
    // Asking for links counted nothing by itself: three calls, four rows, each from a fetch.
  });

  it("a row keeps which client fetched the link (#203): the site's page, the app's updater, or neither, from its first request", async () => {
    const links = (await (await api("/v1/releases/latest", { auth: true })).json()).files.map((f) => pathOf(f.url));
    const [dmgArm, dmgX64, zipArm, zipX64] = links;
    // The download page sends the tab to the link: a same-site navigation whose referrer is the origin.
    await fetchAll(dmgArm, { "Sec-Fetch-Site": "same-site", "Sec-Fetch-Mode": "navigate", Referer: `${SITE}/` });
    // A browser that sends no Sec-Fetch headers still names the site's origin.
    await fetchAll(dmgX64, { Referer: `${SITE}/` });
    // The updater: the zip of its feed, with no browser header.
    await fetchAll(zipArm);
    // The same zip opened from another site's page.
    await fetchAll(zipX64, { "Sec-Fetch-Site": "cross-site" });
    const clients = async () => (await env.DB.prepare("SELECT file, client FROM downloads ORDER BY id").all()).results.map((d) => [d.file.split("-").pop(), d.client]);
    expect(await clients()).toEqual([["arm64.dmg", "site"], ["x64.dmg", "site"], ["arm64.zip", "app"], ["x64.zip", "other"]]);
    // A resume of a counted link, made another way, changes nothing: the first request said who it was.
    await fetchAll(dmgArm, { Range: "bytes=10-" });
    expect(await clients()).toHaveLength(4);
    expect((await clients())[0]).toEqual(["arm64.dmg", "site"]);
    // Nothing of the request but that one word is kept.
    const stored = JSON.stringify((await env.DB.prepare("SELECT * FROM downloads").all()).results);
    for (const s of ["203.0.113.7", SITE, "navigate"]) expect(stored.includes(s), s).toBe(false);
  });

  it("the rows go with the account, and a fetch that finishes after the delete writes none", async () => {
    await fetchAll(GOOD);
    const other = { id: "5d6e7f80-9a0b-4c1d-8e2f-3a4b5c6d7e8f", email: "other@example.com" };
    await seedAccount({ ...other, downloadKey: F.signature.vectors[1].a });
    await env.DB.prepare("INSERT INTO downloads (account_id, version, file, at, exp) VALUES (?1, ?2, ?3, ?4, ?5)").bind(other.id, V, NAME, NOW, 1).run();
    expect(await downloads()).toHaveLength(2);
    expect((await api("/v1/account", { method: "DELETE", auth: true, headers: { "x-confirm": "delete" } })).status).toBe(204);
    expect((await downloads()).map((d) => d.account_id)).toEqual([other.id]);
    // The count's own statement, for an account that is gone by the time it runs.
    const { download } = await import("../src/releases.mjs");
    const waited = [];
    const gone = { prepare: (sql) => (sql.startsWith("SELECT") ? { bind: () => ({ first: async () => ({ id: SUB, status: "pending" }) }) } : env.DB.prepare(sql)) };
    const r = await download(new Request(`https://api.manualyst.com${GOOD}`), { ...env, DB: gone }, { waitUntil: (p) => waited.push(p) }, new URL(`https://api.manualyst.com${GOOD}`));
    await r.arrayBuffer();
    await Promise.all(waited);
    expect(waited).toHaveLength(1);
    expect((await downloads()).map((d) => d.account_id)).toEqual([other.id]);
  });

  it("a failed count is logged and the file is still served", async () => {
    const failing = { prepare: (sql) => (sql.startsWith("INSERT") ? { bind: () => ({ run: async () => Promise.reject(new RangeError(`boom ${MAY.downloadKey}`)) }) } : env.DB.prepare(sql)) };
    const logs = await captureLogs(async () => {
      expect(await (async () => {
        const r = await api(GOOD, { vars: { DB: failing } });
        await r.arrayBuffer();
        return r.status;
      })()).toBe(200);
    });
    expect(logs).toContain(JSON.stringify({ event: "error", where: "download.count", kind: "RangeError" }));
    expect(logs).not.toContain(MAY.downloadKey);
  });
});

describe("what the bucket holds", () => {
  const manifest = F.bucket["release.json"];
  const latest = (over) => api("/v1/releases/latest", { auth: true, ...over });

  it("no latest.json is no release yet: 404 gone; a release it names with no manifest is our fault: 500", async () => {
    expect(await refused(await latest())).toEqual([404, "gone"]);
    await env.RELEASES.put("latest.json", JSON.stringify(F.bucket["latest.json"]));
    const logs = await captureLogs(async () => expect(await refused(await latest())).toEqual([500, "server_error"]));
    expect(logs).toBe(JSON.stringify({ event: "error", where: "release.manifest", kind: "Error" }));
  });

  it("a malformed latest.json or release.json is 500 with our own log line, never a half answer", async () => {
    const bad = {
      "latest.json": ["not json", "[]", JSON.stringify({ v: 2, version: V }), JSON.stringify({ v: 1, version: "0.1" }), JSON.stringify({ v: 1, version: `${V}/../x` }), JSON.stringify({ v: 1 }), "x".repeat(F.limits.feedMaxBytes + 1)],
      [`releases/${V}/release.json`]: [
        "not json",
        JSON.stringify({ ...manifest, v: 2 }),
        JSON.stringify({ ...manifest, version: "0.1.13" }),
        JSON.stringify({ ...manifest, date: "yesterday" }),
        JSON.stringify({ ...manifest, date: "2026-12-20T18:00:00+00:00" }),
        JSON.stringify({ ...manifest, notes: "x".repeat(F.limits.notesMaxChars + 1) }),
        JSON.stringify({ ...manifest, notes: undefined }),
        JSON.stringify({ ...manifest, files: [] }),
        JSON.stringify({ ...manifest, files: "none" }),
        JSON.stringify({ ...manifest, files: [manifest.files[0], manifest.files[0]] }),
        JSON.stringify({ ...manifest, files: [{ ...manifest.files[0], name: "Manualyst-0.1.11-arm64.dmg" }] }),
        JSON.stringify({ ...manifest, files: [{ ...manifest.files[0], name: `../${manifest.files[0].name}` }] }),
        JSON.stringify({ ...manifest, files: [{ ...manifest.files[0], size: 0 }] }),
        JSON.stringify({ ...manifest, files: [{ ...manifest.files[0], size: "12" }] }),
        JSON.stringify({ ...manifest, files: [{ ...manifest.files[0], sha256: manifest.files[0].sha256.slice(1) }] }),
        JSON.stringify({ ...manifest, files: [{ ...manifest.files[0], sha256: manifest.files[0].sha256.toUpperCase() }] }),
        JSON.stringify({ ...manifest, files: [null] }),
      ],
    };
    for (const [key, values] of Object.entries(bad)) {
      for (const value of values) {
        await stock({ [key]: value });
        const logs = await captureLogs(async () => expect(await refused(await latest()), `${key}: ${value.slice(0, 60)}`).toEqual([500, "server_error"]));
        expect(logs).toContain('"where":"release.manifest"');
      }
    }
    await stock();
    expect((await latest()).status).toBe(200);
  });

  it("an object over the cap is never read, however valid it is: its stream is cancelled and the answer is 500", async () => {
    const big = F.limits.feedMaxBytes + 1;
    // Valid JSON that is only too large: read, it would be served.
    const padded = (text) => `${text}${" ".repeat(big)}`;
    await stock({ "latest.json": padded(JSON.stringify(F.bucket["latest.json"])) });
    expect(await refused(await latest())).toEqual([500, "server_error"]);
    await stock({ [`releases/${V}/release.json`]: padded(JSON.stringify(manifest)) });
    expect(await refused(await latest())).toEqual([500, "server_error"]);
    await stock();
    // And the bytes are not pulled into memory first: a stand-in object says whether it was read.
    for (const [path, key] of [["/v1/releases/latest", "latest.json"], [`/v1/releases/${V}/feed/arm64`, `releases/${V}/update-mac-arm64.json`]]) {
      const seen = { cancelled: 0, read: 0 };
      const object = { size: big, body: { cancel: async () => { seen.cancelled++; } }, text: async () => { seen.read++; return F.feed.stored; } };
      const spy = { get: async (k) => (k === key ? object : env.RELEASES.get(k)) };
      expect(await refused(await api(path, { auth: true, vars: { RELEASES: spy } })), path).toEqual([500, "server_error"]);
      expect(seen, path).toEqual({ cancelled: 1, read: 0 });
    }
  });

  it("the answer is the manifest's own fields and nothing else it happened to hold", async () => {
    await stock({ [`releases/${V}/release.json`]: JSON.stringify({ ...manifest, internal: "x", files: manifest.files.slice(0, 1).map((f) => ({ ...f, path: "/secret" })) }) });
    const body = await (await latest()).json();
    expect(Object.keys(body)).toEqual(["version", "date", "notes", "files"]);
    expect(body.files).toHaveLength(1);
    expect(Object.keys(body.files[0])).toEqual(["name", "size", "sha256", "url", "expiresAt"]);
  });

  it("a feed: missing is 404 gone; one that is not exactly this release's with the canonical address is 500", async () => {
    const feed = (arch = "arm64", version = V) => api(`/v1/releases/${version}/feed/${arch}`, { auth: true });
    await stock({ [`releases/${V}/update-mac-x64.json`]: null });
    expect(await refused(await feed("x64"))).toEqual([404, "gone"]);
    expect(await refused(await feed("arm64", "0.1.99"))).toEqual([404, "gone"]);
    const stored = JSON.parse(F.feed.stored);
    const withEntry = (over) => JSON.stringify({ ...stored, releases: [{ version: V, updateTo: { ...stored.releases[0].updateTo, ...over } }] }, null, 2);
    const bad = [
      "not json",
      withEntry({ url: `https://github.com/example/releases/download/v${V}/Manualyst-${V}-arm64.zip` }),
      withEntry({ url: `${F.feed.canonicalUrl}?e=1&a=x&s=y` }),
      withEntry({ url: F.feed.canonicalUrl.replace("arm64", "x64") }),
      withEntry({ url: F.feed.canonicalUrl.replace("https:", "http:") }),
      // The address a second time, as another string: signing must change one string, and only the right one.
      withEntry({ name: F.feed.canonicalUrl }),
      withEntry({ version: "0.1.13" }),
      withEntry({ sha256: "abc" }),
      withEntry({ size: -1 }),
      withEntry({ notes: "x".repeat(F.limits.notesMaxChars + 1) }),
      JSON.stringify({ ...stored, currentRelease: "0.1.13" }),
      JSON.stringify({ ...stored, releases: [...stored.releases, ...stored.releases] }),
      JSON.stringify({ ...stored, releases: [] }),
      `${F.feed.stored}${" ".repeat(F.limits.feedMaxBytes)}`,
    ];
    for (const text of bad) {
      await env.RELEASES.put(`releases/${V}/update-mac-arm64.json`, text);
      const logs = await captureLogs(async () => expect(await refused(await feed()), text.slice(0, 80)).toEqual([500, "server_error"]));
      expect(logs).toBe(JSON.stringify({ event: "error", where: "release.feed", kind: "Error" }));
    }
    // Notes that quote the address are not a second string: the feed still signs, and only its url changes.
    const quoted = withEntry({ notes: `See "${F.feed.canonicalUrl}" for the file.` });
    await env.RELEASES.put(`releases/${V}/update-mac-arm64.json`, quoted);
    const r = await feed();
    expect(r.status).toBe(200);
    const signed = await r.text();
    expect(JSON.parse(signed).releases[0].updateTo.url).toBe(F.feed.signedUrl);
    expect(signed.replace(F.feed.signedUrl, F.feed.canonicalUrl)).toBe(quoted);
  });

  it("the checks the release script shares say why, and pass the fixture's own objects", () => {
    expect(checkLatest(F.bucket["latest.json"])).toBe(V);
    expect(() => checkLatest({ v: 1, version: "latest" })).toThrow("latest.json does not name a version");
    expect(checkManifest(manifest, V)).toEqual({ version: V, date: manifest.date, notes: manifest.notes, files: manifest.files });
    expect(() => checkManifest(manifest, "0.1.13")).toThrow("another version");
    expect(checkFeedText(F.feed.stored, V, "arm64")).toMatchObject({ url: F.feed.canonicalUrl, size: 117463012 });
    expect(() => checkFeedText(F.feed.stored, V, "x64")).toThrow("canonical address");
    expect(() => checkFeedText(F.feed.signed, V, "arm64")).toThrow("canonical address");
    expect(signFeedText(F.feed.stored, V, "arm64", F.feed.signedUrl)).toBe(F.feed.signed);
    // A "$" in a link could never happen, but a replacement pattern must not be read out of one.
    expect(signFeedText(F.feed.stored, V, "arm64", "https://x/$&$1")).toContain('"url": "https://x/$&$1"');
    expect(() => signFeedText(`${F.feed.stored}${" ".repeat(F.limits.feedMaxBytes - new TextEncoder().encode(F.feed.stored).byteLength)}`, V, "arm64", F.feed.signedUrl)).toThrow("too large");
  });
});

describe("what the release script publishes is what the routes serve", () => {
  const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const digest = async (bytes) => ({ size: bytes.byteLength, sha256: hex(await crypto.subtle.digest("SHA-256", bytes)) });

  /** A dist folder in memory, as the app's build leaves it: four files, two feeds, the sums. */
  async function dist(version) {
    const files = new Map(fileNames(version).map((name) => [name, fileBytes(name)]));
    for (const arch of ["arm64", "x64"]) {
      const zip = `Manualyst-${version}-${arch}.zip`;
      const updateTo = { version, name: `Manualyst ${version}`, notes: `Notes for ${version}.`, pub_date: "2026-12-20T18:00:00+00:00", url: canonicalUrl(version, zip), ...(await digest(files.get(zip))) };
      files.set(`update-mac-${arch}.json`, new TextEncoder().encode(`${JSON.stringify({ currentRelease: version, releases: [{ version, updateTo }] }, null, 2)}\n`));
    }
    let sums = "";
    for (const [name, bytes] of files) sums += `${(await digest(bytes)).sha256}  ${name}\n`;
    files.set("SHA256SUMS.txt", new TextEncoder().encode(sums));
    return files;
  }

  /** release-core's io on the Worker's own bucket. */
  function io(files) {
    const out = { printed: [], puts: [] };
    return Object.assign(out, {
      print: (line) => out.printed.push(line),
      dist: { list: async () => [...files.keys()], read: async (name) => new TextDecoder().decode(files.get(name)), digest: async (name) => digest(files.get(name)) },
      put: async (key, { file, text }) => {
        out.puts.push(key);
        await env.RELEASES.put(key, text !== undefined ? text : files.get(file));
      },
      getText: async (key) => {
        const o = await env.RELEASES.get(key);
        return o ? o.text() : null;
      },
      digest: async (key) => {
        const o = await env.RELEASES.get(key);
        return o ? digest(await o.arrayBuffer()) : null;
      },
    });
  }
  const release = async (files, ...argv) => {
    const o = io(files);
    await runRelease(parseArgs([...argv, "--local"]), o);
    return o;
  };
  const latest = async () => (await api("/v1/releases/latest", { auth: true })).json();

  it("publish, then the release, its links, its files and its feed; verify; a newer release; a rollback", async () => {
    const files = await dist(V);
    const published = await release(files, "publish", "--dist", "memory", "--version", V, "--yes");
    expect(published.puts.at(-1)).toBe("latest.json");
    expect(published.puts.at(-2)).toBe(`releases/${V}/release.json`);
    expect((await env.RELEASES.list()).objects.map((o) => o.key).sort()).toEqual([...F.bucket.keys].sort());

    const body = await latest();
    expect(body).toMatchObject({ version: V, date: "2026-12-20T18:00:00Z", notes: `Notes for ${V}.` });
    expect(body.files.map((f) => f.name)).toEqual(fileNames(V));
    for (const f of body.files) {
      const r = await api(pathOf(f.url));
      expect(r.status, f.name).toBe(200);
      const bytes = await bytesOf(r);
      // What a person downloads is the file the manifest describes.
      expect(await digest(bytes), f.name).toEqual({ size: f.size, sha256: f.sha256 });
      expect(r.headers.get("Content-Length")).toBe(String(f.size));
    }
    for (const arch of ["arm64", "x64"]) {
      const feed = JSON.parse(await (await api(`/v1/releases/${V}/feed/${arch}`, { auth: true })).text());
      const zip = body.files.find((f) => f.name === `Manualyst-${V}-${arch}.zip`);
      expect(feed.releases[0].updateTo).toMatchObject({ url: zip.url, sha256: zip.sha256, size: zip.size });
    }

    expect((await release(files, "verify", "--version", V, "--dist", "memory")).printed.at(-1)).toBe(`verified release ${V}: it is the latest`);
    await release(await dist("0.1.13"), "publish", "--dist", "memory", "--version", "0.1.13", "--yes");
    expect((await latest()).version).toBe("0.1.13");
    await release(files, "latest", V, "--yes");
    expect((await latest()).version).toBe(V);
    // The newer release is still there for its feed and files: only latest moved.
    expect((await api("/v1/releases/0.1.13/feed/arm64", { auth: true })).status).toBe(200);
  });

  it("a publish that stops before latest.json leaves the routes on the release before it", async () => {
    await release(await dist(V), "publish", "--dist", "memory", "--version", V, "--yes");
    const files = await dist("0.1.13");
    const o = io(files);
    const put = o.put;
    o.put = async (key, what) => {
      if (key === "latest.json") throw new ReleaseError("wrangler r2 object put latest.json failed");
      await put(key, what);
    };
    await expect(runRelease(parseArgs(["publish", "--dist", "memory", "--version", "0.1.13", "--yes", "--local"]), o)).rejects.toThrow("latest.json failed");
    expect((await latest()).version).toBe(V);
    // The rerun is refused (a release is never replaced) and names the command that finishes the job.
    await expect(release(files, "publish", "--dist", "memory", "--version", "0.1.13", "--yes")).rejects.toThrow("latest 0.1.13 --yes");
    await release(files, "latest", "0.1.13", "--yes");
    expect((await latest()).version).toBe("0.1.13");
  });
});

describe("the limit", () => {
  beforeEach(() => stock());

  it("latest and feed share 60 calls an hour per account; the 61st is 429 with retryAfter, and files are not limited", async () => {
    const half = F.limits.latestAndFeedPerAccountPerHour / 2;
    for (let i = 0; i < half; i++) expect((await api("/v1/releases/latest", { auth: true })).status).toBe(200);
    advance(600);
    for (let i = 0; i < half; i++) expect((await api(`/v1/releases/${V}/feed/arm64`, { auth: true })).status).toBe(200);
    for (const path of ["/v1/releases/latest", `/v1/releases/${V}/feed/x64`]) {
      const r = await api(path, { auth: true });
      expect(r.status, path).toBe(429);
      expect(r.headers.get("retry-after")).toBe("3000");
      expect(await r.json()).toEqual({ error: "rate_limited", message: "Too many tries. Try again later.", retryAfter: 3000 });
    }
    // Another account has its own count, and a request refused for its shape was never counted.
    const other = { id: "5d6e7f80-9a0b-4c1d-8e2f-3a4b5c6d7e8f", email: "other@example.com" };
    expect((await api("/v1/releases/latest", { auth: await token({ sub: other.id, email: other.email }) })).status).toBe(200);
    // A link minted before the limit still downloads: /v1/dl has no count of its own.
    vi.setSystemTime(NOW * 1000);
    for (let i = 0; i < 3; i++) {
      const r = await api(GOOD);
      expect(r.status).toBe(200);
      await r.arrayBuffer();
    }
    // Once the first half leaves the window, calls pass again.
    vi.setSystemTime((NOW + 3601) * 1000);
    expect((await api("/v1/releases/latest", { auth: true })).status).toBe(200);
  });

  it("a banned account and a malformed feed request use up none of the count", async () => {
    await seedBanned();
    const banned = await bannedToken();
    for (let i = 0; i < 3; i++) expect((await api("/v1/releases/latest", { auth: banned })).status).toBe(403);
    for (let i = 0; i < 3; i++) expect((await api(`/v1/releases/${V}/feed/universal`, { auth: true })).status).toBe(400);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_events").first()).n).toBe(0);
    expect((await api("/v1/releases/latest", { auth: true })).status).toBe(200);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_events").first()).n).toBe(1);
  });
});
