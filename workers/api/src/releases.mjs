// releases.mjs: sign in to download (#192). Three routes over the private bucket RELEASES: the newest
// release with ten-minute signed links (GET /v1/releases/latest), a release's update feed with its zip
// link signed (GET /v1/releases/:version/feed/:arch), and the file itself for a signed link
// (GET /v1/dl/:version/:file, no Bearer: an updater and a browser's navigation carry none). Anyone with
// a confirmed email may download; only a banned account may not. The checks on what the bucket holds
// (the manifest, a feed) are exported, so the release script refuses to upload what these routes would
// refuse to serve. The contract is test/fixtures/download-contract-v1.json.
import { requireAccount } from "./accounts.mjs";
import { ApiError } from "./errors.mjs";
import { hit } from "./limits.mjs";
import { log, logError } from "./log.mjs";
import { downloadClient } from "./stats.mjs";
import { TOKEN_PATTERN, base64url, fromBase64url, iso, nowSeconds } from "./util.mjs";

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
export const BANNED_MESSAGE = "This account cannot download Manualyst.";

const HOUR = 3600;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
// The file's version must be the path's: the back reference holds them together.
const DL_PATH = /^\/v1\/dl\/(\d{1,6}\.\d{1,6}\.\d{1,6})\/(Manualyst-\1-(?:arm64|x64)\.(?:dmg|zip))$/;
// Exactly e, a and s, in that order and nothing else: one link has one spelling.
const DL_QUERY = /^\?e=([0-9]{1,12})&a=([A-Za-z0-9_-]{22})&s=([A-Za-z0-9_-]{43})$/;
const JSON_TYPE = "application/json; charset=utf-8";

/** The four files of a release, in the order the manifest lists them. */
export const fileNames = (version) => ["dmg", "zip"].flatMap((kind) => ARCHES.map((arch) => `Manualyst-${version}-${arch}.${kind}`));
export const zipName = (version, arch) => `Manualyst-${version}-${arch}.zip`;
export const feedName = (arch) => `update-mac-${arch}.json`;
export const releaseKey = (version, name) => `releases/${version}/${name}`;
/** A file's address without its signature: what a stored feed names, and what a link is made from. */
export const canonicalUrl = (version, file) => `${DL_BASE}${version}/${file}`;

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
 * The HMAC key: the 32 bytes DOWNLOAD_SIGNING_KEY decodes to, never its 43 characters. Imported on each
 * request, not kept: a changed secret must hold from the next request on.
 */
async function signingKey(env) {
  const secret = env.DOWNLOAD_SIGNING_KEY;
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

/** A small JSON object out of the bucket, read only when it is small. Throws an Error otherwise. */
async function readSmallJson(object) {
  if (object.size > FEED_MAX_BYTES) {
    await object.body.cancel();
    throw new Error("the object is too large");
  }
  return JSON.parse(await object.text());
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
  const latest = await env.RELEASES.get("latest.json");
  if (!latest) throw new ApiError("gone");
  let manifest;
  try {
    const version = checkLatest(await readSmallJson(latest));
    const stored = await env.RELEASES.get(releaseKey(version, "release.json"));
    if (!stored) throw new Error("latest.json names a release with no manifest");
    manifest = checkManifest(await readSmallJson(stored), version);
  } catch (err) {
    throw broken("release.manifest", err);
  }
  const key = await signingKey(env);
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
  const stored = await env.RELEASES.get(releaseKey(version, feedName(arch)));
  if (!stored) throw new ApiError("gone");
  let text;
  try {
    if (stored.size > FEED_MAX_BYTES) {
      await stored.body.cancel();
      throw new Error("the feed is too large");
    }
    text = await stored.text();
    checkFeedText(text, version, arch);
  } catch (err) {
    throw broken("release.feed", err);
  }
  const key = await signingKey(env);
  const signed = await signedUrl(key, version, zipName(version, arch), now + LINK_SECONDS, account.download_key);
  let body;
  try {
    body = signFeedText(text, version, arch, signed);
  } catch (err) {
    throw broken("release.feed", err);
  }
  return new Response(body, { headers: { "content-type": JSON_TYPE } });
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
 * GET or HEAD /v1/dl/:version/:file?e=&a=&s=: the file, streamed from the bucket (HEAD: its headers
 * only, under the same checks, and never counted). The order is the point: the
 * shapes, then the signature, then the time, and only then a read of D1 or R2, so a bad link costs one
 * HMAC. Every refusal a link can cause is the same 403: a link never says why.
 */
export async function download(request, env, ctx, url) {
  const path = DL_PATH.exec(url.pathname);
  const query = DL_QUERY.exec(url.search);
  if (!path || !query) throw new ApiError("forbidden");
  const [, version, file] = path;
  const [, e, a, s] = query;
  const mac = fromBase64url(s);
  // 43 characters can spell the same 32 bytes more than one way (the last one has two spare bits):
  // only the spelling that was minted passes.
  if (base64url(mac) !== s) throw new ApiError("forbidden");
  const key = await signingKey(env);
  // WebCrypto's verify compares in constant time.
  if (!(await crypto.subtle.verify("HMAC", key, mac, message(version, file, e, a)))) throw new ApiError("forbidden");
  // Checked when the request starts, with no leeway: a transfer that began in time may finish late.
  if (Number(e) < nowSeconds()) throw new ApiError("forbidden");
  // The status is read now, as everywhere: a ban ends the links already handed out.
  const account = await env.DB.prepare("SELECT id, status FROM accounts WHERE download_key = ?1").bind(a).first();
  if (!account || account.status === "banned") throw new ApiError("forbidden");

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
  // One download is one link fetched at least once: the unique index on the link (account, version,
  // file, expiry) makes a retry, a resume or a parallel range count nothing more. An account deleted
  // meanwhile gets no row. The row keeps which client fetched it (#203), from the link's first request.
  ctx.waitUntil(
    env.DB.prepare("INSERT OR IGNORE INTO downloads (account_id, version, file, at, exp, client) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?1)")
      .bind(account.id, version, file, nowSeconds(), Number(e), downloadClient(request.headers, file))
      .run()
      .catch((err) => logError("download.count", err)),
  );
  // The version and the file only: never the account's key, the signature or the link.
  log("download", { version, file });
  // Streamed, never buffered: a release file is larger than a Worker's memory allows.
  return new Response(object.body, { status: partial ? 206 : 200, headers });
}
