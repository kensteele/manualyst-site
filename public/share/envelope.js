// envelope.js: opens a shared page's envelope, version 1 (the contract on #190, sections 2 and 3): one version
// byte, a 12-byte IV, then AES-256-GCM ciphertext with its 16-byte tag, the version byte as the associated
// data, and inside it gzip of UTF-8 JSON {v, type, name, html}. Runs in the browser and in Node (the tests
// feed it the shared fixture's vectors); it touches no DOM and no network.

export const ID_RE = /^[A-Za-z0-9_-]{22}$/;
export const KEY_RE = /^[A-Za-z0-9_-]{43}$/;
export const VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;
// A page as written is at most 3 MiB, and JSON can write one byte as six ("é"), so an honest payload
// stays far below this. The cap is there so a crafted envelope cannot unpack until the tab runs out of memory.
export const MAX_UNPACKED = 32 * 1024 * 1024;

/**
 * Whether this browser has what opening an envelope takes (WebCrypto and DecompressionStream; Safari before
 * 16.4 and Firefox before 113 lack the second). Asked before the share is read: a one-view share read by a
 * browser that then cannot open it would be spent for nothing.
 */
export function canOpen(env = globalThis) {
  return typeof env.DecompressionStream === "function" && typeof env.crypto?.subtle?.decrypt === "function";
}

/** Why an envelope did not open: `state` is "incomplete" (no or wrong key, a changed byte) or "newer". */
export class EnvelopeError extends Error {
  constructor(state, why) {
    super(why);
    this.name = "EnvelopeError";
    this.state = state;
  }
}

/** base64url without padding to bytes; throws on anything else. */
export function fromBase64Url(text) {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) throw new Error("not base64url");
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gunzip(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_UNPACKED) {
      await reader.cancel();
      throw new Error("too large unpacked");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/**
 * The page inside an envelope: { name, html }. Throws EnvelopeError.
 * @param {Uint8Array} envelope the bytes the service stores
 * @param {string} keyText the link's key, base64url of 32 bytes
 */
export async function openEnvelope(envelope, keyText) {
  if (typeof keyText !== "string" || !KEY_RE.test(keyText)) throw new EnvelopeError("incomplete", "no key, or not a key");
  if (!(envelope instanceof Uint8Array) || envelope.length < 1) throw new EnvelopeError("incomplete", "empty");
  // The version comes first: a later envelope may be laid out differently, so nothing else is read from it.
  if (envelope[0] !== VERSION) throw new EnvelopeError("newer", `version ${envelope[0]}`);
  if (envelope.length < 1 + IV_BYTES + TAG_BYTES) throw new EnvelopeError("incomplete", "too short");
  let packed;
  try {
    const key = await crypto.subtle.importKey("raw", fromBase64Url(keyText), "AES-GCM", false, ["decrypt"]);
    const iv = envelope.subarray(1, 1 + IV_BYTES);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: new Uint8Array([VERSION]), tagLength: TAG_BYTES * 8 }, key, envelope.subarray(1 + IV_BYTES));
    packed = new Uint8Array(plain);
  } catch {
    throw new EnvelopeError("incomplete", "the key does not open it");
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await gunzip(packed)));
  } catch {
    throw new EnvelopeError("incomplete", "the contents do not unpack");
  }
  if (data === null || typeof data !== "object") throw new EnvelopeError("incomplete", "not a page");
  // Authentic contents this viewer does not know: a later Manualyst made them.
  if (data.v !== 1 || data.type !== "text/html") throw new EnvelopeError("newer", "contents of another version");
  if (typeof data.html !== "string") throw new EnvelopeError("incomplete", "no page inside");
  return { name: typeof data.name === "string" ? data.name : "", html: data.html };
}
