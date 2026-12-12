// check-release.mjs: checks the gate in front of the Mac release that manualyst.com/download/mac hands out.
// Run it after a release and weekly (.github/workflows/release-check.yml): `npm run check:release`.
//
// From 0.1.11 the app's files come through Manualyst's own service to a signed-in account (#192), so nothing
// public is left to read. This checks what anyone can see: the live page answers 200, says sign-in
// (data-downloads="signin") and names no GitHub release address; the service refuses the newest release
// without a token (401) and a file without a signature or with a made-up one (403). It sends no token and
// downloads nothing; the files themselves are verified at release time by the Worker's release script.
// Exit 0 when every check passes, 1 otherwise.
//
// Up to 0.1.10 this read the latest release of a public GitHub repository instead (not a draft, both .dmg
// files, SHA256SUMS.txt against GitHub's digests, the site's own matching). That half went when those
// releases were deleted: a live page that is not the sign-in page now simply fails the second check.
import { pathToFileURL } from "node:url";

export const SITE_DOWNLOAD = "https://manualyst.com/download/mac";
export const API = "https://api.manualyst.com/v1";
// A file name of the contract's shape for a version that never existed, and signature parts of the right
// shape that no key made: the service must refuse both before it looks anything up.
export const PROBE_FILE = "0.0.0/Manualyst-0.0.0-arm64.dmg";
export const PROBE_QUERY = `?e=9999999999&a=${"A".repeat(22)}&s=${"A".repeat(43)}`;
const AGENT = { "User-Agent": "manualyst-site-release-check" };

/** The gate's checks (see the top of the file). Never sends a token; reads no more than an error's JSON. */
export async function checkGate({ fetchImpl, site, api }) {
  const results = [];
  const add = (name, ok, detail = "") => results.push({ name, ok, detail });
  try {
    const res = await fetchImpl(site, { redirect: "follow", headers: AGENT });
    add(`${site} answers 200`, res.status === 200, `HTTP ${res.status}`);
    if (res.status === 200) {
      const html = await res.text();
      add(`${site} hands out downloads through sign-in`, /data-downloads="signin"/.test(html), /data-downloads="off"/.test(html) ? "it was built without PUBLIC_DOWNLOADS=signin" : "");
      // A release address only: a link to the source repository, once that is public, is not a download.
      const named = html.match(/api\.github\.com[^"' <]*|github\.com\/[^"' <]*\/releases[^"' <]*/i)?.[0];
      add(`${site} names no GitHub release address`, !named, named ?? "");
    }
  } catch (e) {
    add(`${site} answers 200`, false, e.message);
  }
  const refused = async (name, url, status, code) => {
    try {
      const res = await fetchImpl(url, { redirect: "manual", headers: AGENT });
      // Only an error is read: were a file ever answered here, its bytes are left alone.
      const body = res.status === status ? await res.json().catch(() => null) : null;
      await res.body?.cancel?.().catch(() => {});
      add(name, res.status === status && body?.error === code, `HTTP ${res.status}${body?.error ? ` ${body.error}` : ""}`);
    } catch (e) {
      add(name, false, e.message);
    }
  };
  await refused("the newest release is refused without a token (401 unauthorized)", `${api}/releases/latest`, 401, "unauthorized");
  await refused("a file is refused without a signature (403 forbidden)", `${api}/dl/${PROBE_FILE}`, 403, "forbidden");
  await refused("a file is refused with a made-up signature (403 forbidden)", `${api}/dl/${PROBE_FILE}${PROBE_QUERY}`, 403, "forbidden");
  return results;
}

/**
 * Runs every check; returns [{ name, ok, detail }].
 * @param {{ fetch?: typeof fetch, site?: string, api?: string }} [opts]
 */
export async function checkRelease(opts = {}) {
  return checkGate({ fetchImpl: opts.fetch ?? fetch, site: opts.site ?? SITE_DOWNLOAD, api: opts.api ?? API });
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
