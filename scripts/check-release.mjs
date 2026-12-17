// check-release.mjs: checks, from outside, that anyone can get the Mac release that manualyst.com/download/mac
// hands out, and that what is not for anyone stays shut. Run it after a release and weekly
// (.github/workflows/release-check.yml): `npm run check:release`.
//
// The app's files come through Manualyst's own service with no account. So the live page must answer 200, hand
// out downloads without an account (data-downloads="open", with the address of each chip's download) and name no
// GitHub release address; the service must tell the newest release to anyone (a version and its four files), answer
// a download with a redirect to a signed link of the contract's pattern (test/fixtures/download-contract-v2.json),
// and have the file behind that link. It must refuse a file without a signature, or with a made-up one of either
// kind of link (403), and the signed-in newest release without a token (401): copies at 0.1.11 to 0.1.15 still
// update through that route.
// It sends no token, follows no redirect of the service's and reads no file: the one link it has made is asked with
// HEAD alone, which sends no bytes and is not counted as a download (workers/api/src/releases.mjs), and the link is
// never printed, since the output is a log. The files themselves are verified at release time by the Worker's
// release script. An address that does not answer in time fails its own check, so the output says which one it was.
// Exit 0 when every check passes, 1 otherwise.
import { pathToFileURL } from "node:url";

export const SITE_DOWNLOAD = "https://manualyst.com/download/mac";
export const API = "https://api.manualyst.com/v1";
/** How long each request may take, its body included. All of them together stay well within the job's ten minutes. */
const TIMEOUT_MS = 30_000;
// A file name of the contract's shape for a version that never existed, and signature parts of the right
// shape that no key made, for each kind of link (a: an account's, n: one made without an account): the service
// must refuse them before it looks anything up.
export const PROBE_FILE = "0.0.0/Manualyst-0.0.0-arm64.dmg";
export const PROBE_ACCOUNT = `?e=9999999999&a=${"A".repeat(22)}&s=${"A".repeat(43)}`;
export const PROBE_PUBLIC = `?e=9999999999&n=${"A".repeat(22)}&s=${"A".repeat(43)}`;
/** A link made without an account, as the contract has it (test/static/release.test.mjs holds it to the fixture). */
export const SIGNED_URL = /^https:\/\/api\.manualyst\.com\/v1\/dl\/(\d{1,6}\.\d{1,6}\.\d{1,6})\/Manualyst-\1-(arm64|x64)\.(dmg|zip)\?e=[0-9]{1,12}&n=[A-Za-z0-9_-]{22}&s=[A-Za-z0-9_-]{43}$/;
const VERSION = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const AGENT = { "User-Agent": "manualyst-site-release-check" };

/** What is missing of a whole newest release, in words; "" when nothing is. A file it does not know is no matter. */
function missing(release) {
  if (typeof release?.version !== "string" || !VERSION.test(release.version)) return "without a version";
  const files = Array.isArray(release.files) ? release.files : [];
  const whole = (name) => files.some((f) => f?.name === name && Number.isSafeInteger(f.size) && f.size > 0 && SHA256.test(f.sha256));
  const names = ["arm64", "x64"].flatMap((arch) => ["dmg", "zip"].map((ext) => `Manualyst-${release.version}-${arch}.${ext}`));
  const gone = names.filter((name) => !whole(name));
  return gone.length ? `without ${gone.join(", ")}` : "";
}

/** The gate's checks (see the top of the file). Never sends a token; reads the page and JSON, nothing else. */
export async function checkGate({ fetchImpl, site, api, timeoutMs = TIMEOUT_MS }) {
  const results = [];
  const add = (name, ok, detail = "") => results.push({ name, ok, detail });
  const late = (e) => e?.name === "TimeoutError";
  const lateSaid = `no whole answer within ${timeoutMs / 1000} seconds`;
  try {
    const res = await fetchImpl(site, { redirect: "follow", headers: AGENT, signal: AbortSignal.timeout(timeoutMs) });
    // Read before anything is said of the answer: a page that stalls halfway has not answered.
    const html = res.status === 200 ? await res.text() : "";
    add(`${site} answers 200`, res.status === 200, `HTTP ${res.status}`);
    if (res.status === 200) {
      const built = /data-downloads="(\w+)"/.exec(html)?.[1];
      const without = ["arm64", "x64"].filter((arch) => !html.includes(`href="${api}/public/download/${arch}"`));
      const why = built === "open" ? (without.length ? `without the address for ${without.join(", ")}` : "") : { off: "it was built without PUBLIC_DOWNLOADS=open", signin: "it asks for a sign-in" }[built];
      add(`${site} hands out downloads without an account`, built === "open" && !without.length, why);
      // A release address only: a link to the source repository, once that is public, is not a download.
      const named = html.match(/api\.github\.com[^"' <]*|github\.com\/[^"' <]*\/releases[^"' <]*/i)?.[0];
      add(`${site} names no GitHub release address`, !named, named ?? "");
    }
  } catch (e) {
    add(`${site} answers 200`, false, late(e) ? lateSaid : e.message);
  }
  /** One request to the service. `judge` gets the answer and its body when that is JSON, and says { ok, detail }. */
  const ask = async (name, path, judge) => {
    let res;
    try {
      res = await fetchImpl(api + path, { redirect: "manual", headers: AGENT, signal: AbortSignal.timeout(timeoutMs) });
      // Were a file ever answered here, its bytes are left alone. A body that is no JSON counts as none; one that
      // stalls is the time limit's failure, not an answer that lacks something.
      const notJson = (e) => {
        if (late(e)) throw e;
        return null;
      };
      const body = /^application\/json\b/.test(res.headers.get("content-type") ?? "") ? await res.json().catch(notJson) : null;
      const { ok, detail } = judge(res, body);
      add(name, ok, `HTTP ${res.status}${detail ?? (body?.error ? ` ${body.error}` : "")}`);
    } catch (e) {
      add(name, false, late(e) ? lateSaid : e.message);
    } finally {
      await res?.body?.cancel().catch(() => {});
    }
  };
  const refused = (name, path, status, code) => ask(name, path, (res, body) => ({ ok: res.status === status && body?.error === code }));

  await ask("the newest release is public (200, a version, four files)", "/public/releases/latest", (res, body) => {
    if (res.status !== 200) return { ok: false };
    const what = missing(body);
    return { ok: !what, detail: what && `, ${what}` };
  });
  let made = "";
  await ask("a download link is made without an account (302 to a signed address)", "/public/download/arm64", (res) => {
    if (res.status !== 302) return { ok: false };
    // The address itself is never said: for ten minutes it is good for a file.
    const location = res.headers.get("location") ?? "";
    const [, , arch, type] = SIGNED_URL.exec(location) ?? [];
    const ok = arch === "arm64" && type === "dmg";
    if (ok) made = location;
    return { ok, detail: ok ? "" : ", not to a signed address of the Apple silicon .dmg" };
  });
  // Without a good address there is no file to ask for, and the check above has said so.
  if (made) {
    const name = "the file behind the link is there (200, with a size)";
    try {
      const res = await fetchImpl(made, { method: "HEAD", redirect: "manual", headers: AGENT, signal: AbortSignal.timeout(timeoutMs) });
      // No body comes with a HEAD's answer; were one sent, its bytes are left alone.
      await res.body?.cancel().catch(() => {});
      const sized = Number(res.headers.get("content-length")) > 0;
      add(name, res.status === 200 && sized, `HTTP ${res.status}${res.status === 200 && !sized ? ", without a size" : ""}`);
    } catch (e) {
      // The error's kind only: its message may name the address.
      add(name, false, late(e) ? lateSaid : `no answer (${e.name})`);
    }
  }
  await refused("a file is refused without a signature (403 forbidden)", `/dl/${PROBE_FILE}`, 403, "forbidden");
  await refused("a file is refused with a made-up signature of an account's link (403 forbidden)", `/dl/${PROBE_FILE}${PROBE_ACCOUNT}`, 403, "forbidden");
  await refused("a file is refused with a made-up signature of a link without an account (403 forbidden)", `/dl/${PROBE_FILE}${PROBE_PUBLIC}`, 403, "forbidden");
  await refused("the signed-in newest release is refused without a token (401 unauthorized)", "/releases/latest", 401, "unauthorized");
  return results;
}

/**
 * Runs every check; returns [{ name, ok, detail }].
 * @param {{ fetch?: typeof fetch, site?: string, api?: string, timeoutMs?: number }} [opts]
 */
export async function checkRelease(opts = {}) {
  return checkGate({ fetchImpl: opts.fetch ?? fetch, site: opts.site ?? SITE_DOWNLOAD, api: opts.api ?? API, timeoutMs: opts.timeoutMs });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const results = await checkRelease();
  const lines = results.map((r) => `${r.ok === true ? "ok  " : "FAIL"}  ${r.name}${r.detail ? `: ${r.detail}` : ""}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Release check\n\n${lines.map((l) => `- \`${l}\``).join("\n")}\n`);
  }
  process.exit(results.every((r) => r.ok !== false) ? 0 : 1);
}
