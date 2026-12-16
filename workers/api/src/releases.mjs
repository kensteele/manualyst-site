// releases.mjs: the routes over the private bucket RELEASES. Signed in (#192): the newest release with
// ten-minute signed links (GET /v1/releases/latest), a release's update feed with its zip link signed
// (GET /v1/releases/:version/feed/:arch), and the file itself for a signed link (GET /v1/dl/:version/:file,
// no Bearer: an updater and a browser's navigation carry none). Anyone with a confirmed email may
// download; only a banned account may not. Without an account: the newest release and no links
// (GET /v1/public/releases/latest), a chip's .dmg as a redirect to a signed link (GET
// /v1/public/download/:arch) and the feed (GET /v1/public/releases/:version/feed/:arch). Those links have
// a key and a shape of their own and are counted in a table of their own, and making one is limited by
// network address. The checks on what the bucket holds (the manifest, a feed) are exported, so the release
// script refuses to upload what these routes would refuse to serve. The contracts are
// test/fixtures/download-contract-v1.json and, without an account, download-contract-v2.json.
import { requireAccount } from "./accounts.mjs";
import { ApiError } from "./errors.mjs";
import { hit, hitIp } from "./limits.mjs";
import { log, logError } from "./log.mjs";
import { downloadClient } from "./stats.mjs";
import { TOKEN_PATTERN, base64url, clientIp, fromBase64url, iso, nowSeconds, randomToken } from "./util.mjs";

export const VERSION_PATTERN = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
export const ARCHES = Object.freeze(["arm64", "x64"]);
export const DL_BASE = "https://api.manualyst.com/v1/dl/";
/** How long a signed link passes. A transfer that started in time may run past it. */
export const LINK_SECONDS = 600;
export const NOTES_MAX_CHARS = 1500;
/** The app reads at most this much of a feed, so nothing larger is stored or answered. */
export const FEED_MAX_BYTES = 65536;
/** latest and feed share one count per account. */
export const RELEASE_CALLS_PER_HOUR = 60;
/** Links made without an account: the download and the feed share one count per network address. */
export const PUBLIC_LINKS_PER_HOUR = 60;
export const BANNED_MESSAGE = "This account cannot download Manualyst.";

const HOUR = 3600;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
// The file's version must be the path's: the back reference holds them together.
const DL_PATH = /^\/v1\/dl\/(\d{1,6}\.\d{1,6}\.\d{1,6})\/(Manualyst-\1-(?:arm64|x64)\.(?:dmg|zip))$/;
// Exactly e, then a (an account's link) or n (one made without an account), then s, and nothing else: one
// link has one spelling.
const DL_QUERY = /^\?e=([0-9]{1,12})&([an])=([A-Za-z0-9_-]{22})&s=([A-Za-z0-9_-]{43})$/;
const JSON_TYPE = "application/json; charset=utf-8";

/** The four files of a release, in the order the manifest lists them. */
export const fileNames = (version) => ["dmg", "zip"].flatMap((kind) => ARCHES.map((arch) => `Manualyst-${version}-${arch}.${kind}`));
export const zipName = (version, arch) => `Manualyst-${version}-${arch}.zip`;
const dmgName = (version, arch) => `Manualyst-${version}-${arch}.dmg`;
export const feedName = (arch) => `update-mac-${arch}.json`;
export const releaseKey = (version, name) => `releases/${version}/${name}`;
/** A file's address without its signature: what a stored feed names, and what a link is made from. */
export const canonicalUrl = (version, file) => `${DL_BASE}${version}/${file}`;

const versionNumbers = (v) => v.split(".").map(Number);
/** Whether version `a` is newer than `b`, compared as numbers: 0.1.16 is newer than 0.1.9. */
export function isNewer(a, b) {
  const [x, y] = [versionNumbers(a), versionNumbers(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const byteLength = (text) => new TextEncoder().encode(text).byteLength;

/** latest.json's version, or an Error saying what is wrong with it. */
export function checkLatest(value) {
  if (!isObject(value) || value.v !== 1 || typeof value.version !== "string" || !VERSION_PATTERN.test(value.version)) throw new Error("latest.json does not name a version");
  return value.version;
}

/** A release.json, held to its shape (and to `version` when given): {version, date, notes, files}. Throws an Error with the reason. */
export function checkManifest(value, version) {
  if (!isObject(value) || value.v !== 1) throw new Error("the manifest is not a version 1 manifest");
  if (typeof value.version !== "string" || !VERSION_PATTERN.test(value.version)) throw new Error("the manifest names no version");
  if (version !== undefined && value.version !== version) throw new Error("the manifest is for another version");
  if (typeof value.date !== "string" || !DATE_PATTERN.test(value.date) || Number.isNaN(Date.parse(value.date))) throw new Error("the manifest has no date");
  if (typeof value.notes !== "string" || value.notes.length > NOTES_MAX_CHARS) throw new Error("the manifest's notes are missing or too long");
  if (!Array.isArray(value.files) || value.files.length === 0) throw new Error("the manifest lists no files");
  const allowed = fileNames(value.version);
  const seen = new Set();
  const files = value.files.map((f) => {
    if (!isObject(f) || !allowed.includes(f.name) || seen.has(f.name)) throw new Error("the manifest lists a file that is not this release's, or lists one twice");
    if (!Number.isSafeInteger(f.size) || f.size <= 0) throw new Error("a file in the manifest has no size");
    if (typeof f.sha256 !== "string" || !SHA256_PATTERN.test(f.sha256)) throw new Error("a file in the manifest has no sha256");
    seen.add(f.name);
    return { name: f.name, size: f.size, sha256: f.sha256 };
  });
  return { version: value.version, date: value.date, notes: value.notes, files };
}

/**
 * A stored feed's text, checked: it is release `version`'s feed for `arch`, its one entry names exactly
 * the canonical address of that zip, and that address is written once as a JSON string, so signing can
 * replace it and leave every other byte as it was written. Returns the entry. Throws an Error with the reason.
 */
export function checkFeedText(text, version, arch) {
  if (typeof text !== "string" || byteLength(text) > FEED_MAX_BYTES) throw new Error("the feed is too large");
  let feed;
  try {
    feed = JSON.parse(text);
  } catch {
    throw new Error("the feed is not JSON");
  }
  if (!isObject(feed) || feed.currentRelease !== version || !Array.isArray(feed.releases)) throw new Error("the feed is not this version's");
  const entries = feed.releases.filter((r) => isObject(r) && r.version === version);
  if (entries.length !== 1 || !isObject(entries[0].updateTo)) throw new Error("the feed must list this version once");
  const u = entries[0].updateTo;
  const url = canonicalUrl(version, zipName(version, arch));
  if (u.version !== version) throw new Error("the feed's update is another version");
  if (u.url !== url) throw new Error("the feed's zip is not this release's zip at its canonical address");
  if (typeof u.sha256 !== "string" || !SHA256_PATTERN.test(u.sha256)) throw new Error("the feed's zip has no sha256");
  if (!Number.isSafeInteger(u.size) || u.size <= 0) throw new Error("the feed's zip has no size");
  if (u.notes !== undefined && (typeof u.notes !== "string" || u.notes.length > NOTES_MAX_CHARS)) throw new Error("the feed's notes are too long");
  if (text.split(JSON.stringify(url)).length !== 2) throw new Error("the feed must hold its zip's address exactly once");
  return u;
}

/**
 * The stored feed with its zip's address replaced by the signed one. Only that one JSON string changes:
 * the text is never parsed and written again, so the indent and the final newline stay as they were.
 */
export function signFeedText(text, version, arch, signed) {
  const out = text.replace(JSON.stringify(canonicalUrl(version, zipName(version, arch))), () => JSON.stringify(signed));
  if (byteLength(out) > FEED_MAX_BYTES) throw new Error("the signed feed is too large");
  return out;
}

/** Logs where the service's own data or settings failed, then answers server_error. Never the detail. */
function broken(where, err) {
  logError(where, err);
  return new ApiError("server_error");
}

/**
 * The HMAC key: the 32 bytes the secret called `name` decodes to, never its 43 characters. An account's
 * links and those without one each have their own secret. Imported on each request, not kept: a changed
 * secret must hold from the next request on.
 */
async function signingKey(env, name) {
  const secret = env[name];
  if (typeof secret !== "string" || !TOKEN_PATTERN.test(secret)) throw broken("release.key", new TypeError("no signing key"));
  return crypto.subtle.importKey("raw", fromBase64url(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

/** What is signed. Version, file, e and the account key hold no "/", so it reads one way only. */
const message = (version, file, e, a) => new TextEncoder().encode(`${version}/${file}/${e}/${a}`);

/** A file's signed link for the account key `a`, passing until `e` (Unix seconds). */
async function signedUrl(key, version, file, e, a) {
  const mac = await crypto.subtle.sign("HMAC", key, message(version, file, e, a));
  return `${canonicalUrl(version, file)}?e=${e}&a=${a}&s=${base64url(mac)}`;
}

/**
 * What is signed for a link without an account. The "public/" in front keeps the two kinds of link apart
 * even should both secrets ever hold one value: no account's message starts so.
 */
const publicMessage = (version, file, e, n) => new TextEncoder().encode(`public/${version}/${file}/${e}/${n}`);

/** A file's signed link without an account, passing until `e`. `n` is random and names only this link. */
async function publicUrl(key, version, file, e, n) {
  const mac = await crypto.subtle.sign("HMAC", key, publicMessage(version, file, e, n));
  return `${canonicalUrl(version, file)}?e=${e}&n=${n}&s=${base64url(mac)}`;
}

/** A small JSON object out of the bucket, read only when it is small. Throws an Error otherwise. */
async function readSmallJson(object) {
  if (object.size > FEED_MAX_BYTES) {
    await object.body.cancel();
    throw new Error("the object is too large");
  }
  return JSON.parse(await object.text());
}

/** The newest release's manifest, checked. No latest.json is no release yet: gone. Anything wrong after that is ours. */
async function newestManifest(env) {
  const latest = await env.RELEASES.get("latest.json");
  if (!latest) throw new ApiError("gone");
  try {
    const version = checkLatest(await readSmallJson(latest));
    const stored = await env.RELEASES.get(releaseKey(version, "release.json"));
    if (!stored) throw new Error("latest.json names a release with no manifest");
    return checkManifest(await readSmallJson(stored), version);
  } catch (err) {
    throw broken("release.manifest", err);
  }
}

/** A release's stored feed for a chip, checked. None is gone. */
async function storedFeed(env, version, arch) {
  const stored = await env.RELEASES.get(releaseKey(version, feedName(arch)));
  if (!stored) throw new ApiError("gone");
  try {
    if (stored.size > FEED_MAX_BYTES) {
      await stored.body.cancel();
      throw new Error("the feed is too large");
    }
    const text = await stored.text();
    checkFeedText(text, version, arch);
    return text;
  } catch (err) {
    throw broken("release.feed", err);
  }
}

/** The answer of both feed routes: the stored text with its zip's address replaced by `signed`. */
function feedResponse(text, version, arch, signed) {
  let body;
  try {
    body = signFeedText(text, version, arch, signed);
  } catch (err) {
    throw broken("release.feed", err);
  }
  return new Response(body, { headers: { "content-type": JSON_TYPE } });
}

/** The signed-in account, when it may download: every status but banned. */
async function downloader(request, env) {
  const account = await requireAccount(request, env);
  if (account.status === "banned") throw new ApiError("banned", { message: BANNED_MESSAGE });
  return account;
}

/** GET /v1/releases/latest: the newest release, each file with a link signed for this account. */
export async function latestRelease(request, env) {
  const account = await downloader(request, env);
  const now = nowSeconds();
  await hit(env.DB, "release", account.id, RELEASE_CALLS_PER_HOUR, HOUR, now);
  const manifest = await newestManifest(env);
  const key = await signingKey(env, "DOWNLOAD_SIGNING_KEY");
  const e = now + LINK_SECONDS;
  const files = [];
  for (const f of manifest.files) files.push({ ...f, url: await signedUrl(key, manifest.version, f.name, e, account.download_key), expiresAt: iso(e) });
  return new Response(JSON.stringify({ version: manifest.version, date: manifest.date, notes: manifest.notes, files }), { headers: { "content-type": JSON_TYPE } });
}

/** GET /v1/releases/:version/feed/:arch: the feed as it was stored, with its zip's link signed for this account. */
export async function releaseFeed(request, env, version, arch) {
  const account = await downloader(request, env);
  if (!VERSION_PATTERN.test(version) || !ARCHES.includes(arch)) throw new ApiError("bad_request");
  const now = nowSeconds();
  await hit(env.DB, "release", account.id, RELEASE_CALLS_PER_HOUR, HOUR, now);
  const text = await storedFeed(env, version, arch);
  const key = await signingKey(env, "DOWNLOAD_SIGNING_KEY");
  return feedResponse(text, version, arch, await signedUrl(key, version, zipName(version, arch), now + LINK_SECONDS, account.download_key));
}

/**
 * GET /v1/public/releases/latest: the newest release and no link. Every copy of the app asks this each
 * day, many from one office's address, so it is never limited, and it reads no D1 and no secret.
 */
export async function publicLatest(request, env) {
  return new Response(JSON.stringify(await newestManifest(env)), { headers: { "content-type": JSON_TYPE } });
}

/**
 * The start of both routes that make a link without an account: the signing key, then one use of the
 * caller's count. In that order, so a missing secret uses none of it; and before any read of the bucket,
 * so a refused caller costs none. Answers {now, key}.
 */
async function startPublicLink(request, env) {
  const now = nowSeconds();
  const key = await signingKey(env, "PUBLIC_DOWNLOAD_SIGNING_KEY");
  await hitIp(env, "public-link", clientIp(request), PUBLIC_LINKS_PER_HOUR, HOUR, now);
  return { now, key };
}

/** GET or HEAD /v1/public/download/:arch: a redirect to the newest release's .dmg for that chip. */
export async function publicDownload(request, env, arch) {
  // Before the limit: a malformed request uses none of the count.
  if (!ARCHES.includes(arch)) throw new ApiError("bad_request");
  const { now, key } = await startPublicLink(request, env);
  const { version, files } = await newestManifest(env);
  const file = dmgName(version, arch);
  // A release may be without one chip's file: that is an answer, not a link to nothing.
  if (!files.some((f) => f.name === file)) throw new ApiError("gone");
  return new Response(null, { status: 302, headers: { Location: await publicUrl(key, version, file, now + LINK_SECONDS, randomToken(16)) } });
}

/**
 * GET /v1/public/releases/:version/feed/:arch: the feed as it was stored, with its zip's link signed for no
 * account. Only up to the newest release: a release's files are in the bucket before latest.json names it, and
 * stay there when latest.json is moved back from it, and neither is open to a stranger who guesses the number.
 * Such a version answers as one that does not exist, and its feed is not even read, so nothing tells them apart.
 */
export async function publicFeed(request, env, version, arch) {
  if (!VERSION_PATTERN.test(version) || !ARCHES.includes(arch)) throw new ApiError("bad_request");
  const { now, key } = await startPublicLink(request, env);
  const newest = await newestManifest(env);
  if (isNewer(version, newest.version)) throw new ApiError("gone");
  const text = await storedFeed(env, version, arch);
  return feedResponse(text, version, arch, await publicUrl(key, version, zipName(version, arch), now + LINK_SECONDS, randomToken(16)));
}

/** Whether a condition's list of entity tags names this one ("*" names any). The comparison is weak: W/ is set aside. */
function namesEtag(value, etag) {
  const bare = (t) => t.trim().replace(/^W\//, "");
  return value.split(",").some((t) => bare(t) === "*" || bare(t) === etag);
}

/**
 * The status a request's conditions come to for this object, in the order HTTP gives them: 412 when a
 * guard (If-Match, else If-Unmodified-Since) does not hold, 304 when a cache's question (If-None-Match,
 * else If-Modified-Since) says nothing changed, null when the file is to be sent. Dates count in whole
 * seconds, as the headers can say no finer.
 */
export function precondition(headers, object) {
  const uploaded = Math.floor(new Date(object.uploaded).getTime() / 1000);
  const seconds = (name) => {
    const at = Date.parse(headers.get(name));
    return Number.isNaN(at) ? null : Math.floor(at / 1000);
  };
  const ifMatch = headers.get("if-match");
  if (ifMatch !== null) {
    if (!namesEtag(ifMatch, object.httpEtag)) return 412;
  } else if (headers.has("if-unmodified-since")) {
    const at = seconds("if-unmodified-since");
    if (at !== null && uploaded > at) return 412;
  }
  const ifNoneMatch = headers.get("if-none-match");
  if (ifNoneMatch !== null) {
    if (namesEtag(ifNoneMatch, object.httpEtag)) return 304;
  } else if (headers.has("if-modified-since")) {
    const at = seconds("if-modified-since");
    if (at !== null && uploaded <= at) return 304;
  }
  return null;
}

/**
 * The bytes R2 served, as {offset, length}, from any shape its `range` may take: an offset with or
 * without a length, a length alone (from the start), or a suffix (the last n bytes). None is the whole object.
 */
export function servedRange(range, size) {
  if (!range) return { offset: 0, length: size };
  if (range.suffix !== undefined) {
    const length = Math.min(range.suffix, size);
    return { offset: size - length, length };
  }
  const offset = Math.min(range.offset ?? 0, size);
  return { offset, length: Math.min(range.length ?? size - offset, size - offset) };
}

/**
 * Counts one served link. One download is one link fetched at least once: the unique index on the link
 * (its account or its own id, the version, the file, the expiry) makes a retry, a resume or a parallel
 * range count nothing more. The row keeps which client fetched it (#203), from the link's first request,
 * and nothing else of who asked. Async as a whole, so that however D1 fails, the file is still served.
 */
async function countDownload(env, { account, id, version, file, e }, client) {
  const insert = account
    ? // An account deleted meanwhile gets no row.
      env.DB.prepare("INSERT OR IGNORE INTO downloads (account_id, version, file, at, exp, client) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?1)").bind(account.id, version, file, nowSeconds(), Number(e), client)
    : env.DB.prepare("INSERT OR IGNORE INTO public_downloads (version, file, at, exp, link, client) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(version, file, nowSeconds(), Number(e), id, client);
  await insert.run();
}

/**
 * GET or HEAD /v1/dl/:version/:file?e=&a=&s= (an account's link) or ?e=&n=&s= (one made without an
 * account): the file, streamed from the bucket (HEAD: its headers only, under the same checks, and never
 * counted). The order is the point: the shapes, then the signature, then the time, and only then a read
 * of D1 or R2, so a bad link costs one HMAC. Every refusal a link can cause is the same 403: a link never
 * says why. The two kinds differ in their secret, in what is signed, in the account (an n link has none
 * to look up) and in where they are counted; the rest is one.
 */
export async function download(request, env, ctx, url) {
  const path = DL_PATH.exec(url.pathname);
  const query = DL_QUERY.exec(url.search);
  if (!path || !query) throw new ApiError("forbidden");
  const [, version, file] = path;
  // `id` is the account's key in an a link, and the link's own random id in an n link.
  const [, e, kind, id, s] = query;
  const ofAccount = kind === "a";
  const mac = fromBase64url(s);
  // 43 characters can spell the same 32 bytes more than one way (the last one has two spare bits):
  // only the spelling that was minted passes.
  if (base64url(mac) !== s) throw new ApiError("forbidden");
  const key = await signingKey(env, ofAccount ? "DOWNLOAD_SIGNING_KEY" : "PUBLIC_DOWNLOAD_SIGNING_KEY");
  const signed = ofAccount ? message(version, file, e, id) : publicMessage(version, file, e, id);
  // WebCrypto's verify compares in constant time.
  if (!(await crypto.subtle.verify("HMAC", key, mac, signed))) throw new ApiError("forbidden");
  // Checked when the request starts, with no leeway: a transfer that began in time may finish late.
  if (Number(e) < nowSeconds()) throw new ApiError("forbidden");
  let account = null;
  if (ofAccount) {
    // The status is read now, as everywhere: a ban ends the links already handed out.
    account = await env.DB.prepare("SELECT id, status FROM accounts WHERE download_key = ?1").bind(id).first();
    if (!account || account.status === "banned") throw new ApiError("forbidden");
  }

  const objectAt = releaseKey(version, file);
  const fileHeaders = (object, length) => ({
    "Content-Type": file.endsWith(".dmg") ? "application/x-apple-diskimage" : "application/zip",
    "Content-Disposition": `attachment; filename="${file}"`,
    "Content-Length": String(length),
    ETag: object.httpEtag,
    "Accept-Ranges": "bytes",
  });
  if (request.method === "HEAD") {
    // The same checks and the whole file's headers, from the object's record alone: no bytes, no count.
    const meta = await env.RELEASES.head(objectAt);
    if (!meta) throw new ApiError("gone");
    const unmet = precondition(request.headers, meta);
    if (unmet) return new Response(null, { status: unmet, headers: { ETag: meta.httpEtag } });
    return new Response(null, { headers: fileHeaders(meta, meta.size) });
  }
  let object;
  try {
    object = await env.RELEASES.get(objectAt, { range: request.headers, onlyIf: request.headers });
  } catch (err) {
    // Miniflare answers a range it cannot serve with the whole object. Should the real bucket throw
    // for one instead, the answer is the same whole file, never a 500. Without a Range the failure is real.
    if (!request.headers.has("range")) throw err;
    logError("download.range", err);
    object = await env.RELEASES.get(objectAt, { onlyIf: request.headers });
  }
  if (!object) throw new ApiError("gone");
  if (!object.body) {
    // A condition of the request did not hold (R2 answers the object without its bytes): nothing is
    // sent and nothing is counted. Which answer it is comes from comparing the conditions with the
    // object, not from which headers came: If-Match that holds beside If-None-Match that fails is 304.
    return new Response(null, { status: precondition(request.headers, object) ?? 412, headers: { ETag: object.httpEtag } });
  }
  // R2 does not read If-Range (measured in Miniflare), so a resume against a replaced object would
  // join two files. A range that names another object than this one gets the whole file instead.
  const ifRange = request.headers.get("if-range");
  if (request.headers.has("range") && ifRange !== null && ifRange !== object.httpEtag) {
    await object.body.cancel();
    object = await env.RELEASES.get(objectAt);
    if (!object) throw new ApiError("gone");
  }
  // R2 answers the range it served; one it could not serve (past the end, several at once) is the whole file.
  const { offset, length } = servedRange(object.range, object.size);
  const partial = length < object.size;
  const headers = fileHeaders(object, length);
  if (partial) headers["Content-Range"] = `bytes ${offset}-${offset + length - 1}/${object.size}`;
  ctx.waitUntil(countDownload(env, { account, id, version, file, e }, downloadClient(request.headers, file)).catch((err) => logError("download.count", err)));
  // The version and the file only: never the account's key, the link's id, the signature or the link.
  log("download", { version, file });
  // Streamed, never buffered: a release file is larger than a Worker's memory allows.
  return new Response(object.body, { status: partial ? 206 : 200, headers });
}
