// check-release.mjs: checks the published Mac release that manualyst.com/download/mac hands out. Run it after
// `gh release create` and weekly (.github/workflows/release-check.yml): `npm run check:release`.
//
// It reads the latest release of kensteele/manualyst-releases from GitHub's public API and checks that it is
// not a draft or prerelease, that the arm64 and x64 .dmg files are attached, that SHA256SUMS.txt lists both
// with the sha256 GitHub reports for each (or, when GitHub reports none, the sha256 of a download; skipped in
// CI above 300 MB in all), that the site's own matching (src/lib/pick-dmg.js) picks arm64.dmg and x64.dmg,
// and that https://manualyst.com/download/mac answers 200 and is built for this repository.
// Exit 0 when every check passes, 1 otherwise. GITHUB_TOKEN, when set, only raises the API rate limit.
//
// Once the live page hands out downloads through sign-in (#192: it is built with PUBLIC_DOWNLOADS=signin and
// says so with data-downloads="signin"), there is no public release to read, and this checks the gate
// instead: the page answers 200, says sign-in and names no GitHub release address; the service refuses the newest
// release without a token (401) and a file without a signature or with a made-up one (403). It sends no
// token and downloads nothing; the files themselves are verified at release time by the Worker's release
// script. Which of the two to run is read from the live page, so the flip needs no edit here.
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { pickDmg } from "../src/lib/pick-dmg.js";

export const REPO = "kensteele/manualyst-releases";
export const SITE_DOWNLOAD = "https://manualyst.com/download/mac";
export const CI_DOWNLOAD_LIMIT = 300 * 1024 * 1024;
export const API = "https://api.manualyst.com/v1";
// A file name of the contract's shape for a version that never existed, and signature parts of the right
// shape that no key made: the service must refuse both before it looks anything up.
export const PROBE_FILE = "0.0.0/Manualyst-0.0.0-arm64.dmg";
export const PROBE_QUERY = `?e=9999999999&a=${"A".repeat(22)}&s=${"A".repeat(43)}`;
const AGENT = { "User-Agent": "manualyst-site-release-check" };

/** How the live page hands out downloads: "signin" when it says so, else "github" (a page that fails too). */
export async function liveMode(fetchImpl, site) {
  try {
    const res = await fetchImpl(site, { redirect: "follow", headers: AGENT });
    if (res.status === 200 && /data-downloads="signin"/.test(await res.text())) return "signin";
  } catch {}
  return "github";
}

/** The gate's checks (see the top of the file). Never sends a token; reads no more than an error's JSON. */
export async function checkGate({ fetchImpl, site, api }) {
  const results = [];
  const add = (name, ok, detail = "") => results.push({ name, ok, detail });
  try {
    const res = await fetchImpl(site, { redirect: "follow", headers: AGENT });
    add(`${site} answers 200`, res.status === 200, `HTTP ${res.status}`);
    if (res.status === 200) {
      const html = await res.text();
      add(`${site} hands out downloads through sign-in`, /data-downloads="signin"/.test(html), /data-release="/.test(html) ? "it is built for a GitHub release" : "");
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

/** SHA256SUMS.txt as a Map of file name to lower-case sha256 ("<hex>  name" or "<hex> *name" lines). */
export function parseSums(text) {
  const sums = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
    if (m) sums.set(m[2].trim(), m[1].toLowerCase());
  }
  return sums;
}

async function sha256Of(fetchImpl, url) {
  const res = await fetchImpl(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`download ${url}: HTTP ${res.status}`);
  const hash = createHash("sha256");
  if (res.body?.getReader) {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hash.update(value);
    }
  } else hash.update(Buffer.from(await res.arrayBuffer()));
  return hash.digest("hex");
}

/**
 * Runs every check; returns [{ name, ok, detail }] (ok: true, false, or "skip").
 * @param {{ fetch?: typeof fetch, repo?: string, site?: string, api?: string, ci?: boolean, token?: string }} [opts]
 */
export async function checkRelease(opts = {}) {
  const fetchImpl = opts.fetch ?? fetch;
  const repo = opts.repo ?? REPO;
  const site = opts.site ?? SITE_DOWNLOAD;
  if ((await liveMode(fetchImpl, site)) === "signin") return checkGate({ fetchImpl, site, api: opts.api ?? API });
  const ci = opts.ci ?? Boolean(process.env.CI);
  const results = [];
  const add = (name, ok, detail = "") => results.push({ name, ok, detail });

  const headers = { Accept: "application/vnd.github+json", "User-Agent": "manualyst-site-release-check" };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let rel;
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    rel = await res.json();
    add("latest release found", true, `${rel.tag_name} (${rel.html_url})`);
  } catch (e) {
    add("latest release found", false, `GET /repos/${repo}/releases/latest: ${e.message}`);
    return results;
  }

  add("not a draft or prerelease", !rel.draft && !rel.prerelease, rel.draft ? "draft" : rel.prerelease ? "prerelease" : "published");
  const assets = rel.assets ?? [];
  const arm = assets.find((a) => /arm64\.dmg$/i.test(a.name));
  const x64 = assets.find((a) => /x64\.dmg$/i.test(a.name));
  add("arm64 .dmg attached", Boolean(arm), arm ? `${arm.name}, ${Math.round(arm.size / 1048576)} MB` : `assets: ${assets.map((a) => a.name).join(", ") || "none"}`);
  add("x64 .dmg attached", Boolean(x64), x64 ? `${x64.name}, ${Math.round(x64.size / 1048576)} MB` : `assets: ${assets.map((a) => a.name).join(", ") || "none"}`);

  const sumsAsset = assets.find((a) => a.name === "SHA256SUMS.txt");
  let sums = null;
  if (!sumsAsset) add("SHA256SUMS.txt attached", false, "not in the release");
  else {
    try {
      const res = await fetchImpl(sumsAsset.browser_download_url, { redirect: "follow" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      sums = parseSums(await res.text());
      add("SHA256SUMS.txt attached", true, `${sums.size} entries`);
    } catch (e) {
      add("SHA256SUMS.txt attached", false, `download: ${e.message}`);
    }
  }
  if (sums) {
    const dmgs = [arm, x64].filter(Boolean);
    const missingDigest = dmgs.filter((a) => !/^sha256:[0-9a-f]{64}$/i.test(a.digest ?? ""));
    const total = missingDigest.reduce((n, a) => n + (a.size ?? 0), 0);
    const mayDownload = !ci || total <= CI_DOWNLOAD_LIMIT;
    for (const a of dmgs) {
      const listed = sums.get(a.name);
      const name = `SHA256SUMS.txt matches ${a.name}`;
      if (!listed) {
        add(name, false, "not listed");
        continue;
      }
      if (!missingDigest.includes(a)) {
        const digest = a.digest.slice("sha256:".length).toLowerCase();
        add(name, listed === digest, listed === digest ? `sha256 ${digest.slice(0, 16)}... (GitHub's digest)` : `listed ${listed}, GitHub reports ${digest}`);
      } else if (!mayDownload) {
        add(name, "skip", `GitHub reports no digest and the downloads total ${Math.round(total / 1048576)} MB, over the CI limit of 300 MB`);
      } else {
        try {
          const got = await sha256Of(fetchImpl, a.browser_download_url);
          add(name, listed === got, listed === got ? `sha256 ${got.slice(0, 16)}... (downloaded)` : `listed ${listed}, the download is ${got}`);
        } catch (e) {
          add(name, false, e.message);
        }
      }
    }
  }

  const forArm = pickDmg(assets, "arm64");
  const forIntel = pickDmg(assets, "x64");
  add("the site picks arm64.dmg for Apple silicon", Boolean(forArm && /arm64\.dmg$/i.test(forArm.name)), forArm?.name ?? "nothing");
  add("the site picks x64.dmg for Intel", Boolean(forIntel && /x64\.dmg$/i.test(forIntel.name)), forIntel?.name ?? "nothing");

  try {
    const res = await fetchImpl(site, { redirect: "follow", headers: { "User-Agent": "manualyst-site-release-check" } });
    add(`${site} answers 200`, res.status === 200, `HTTP ${res.status}`);
    if (res.status === 200) {
      const html = await res.text();
      const built = html.match(/data-release="([^"]*)"/)?.[1];
      add(`${site} is built for ${repo}`, built === repo, built ? `data-release="${built}"` : "no data-release (downloads are off on the live site)");
    }
  } catch (e) {
    add(`${site} answers 200`, false, e.message);
  }
  return results;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const results = await checkRelease({ token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN });
  const lines = results.map((r) => `${r.ok === true ? "ok  " : r.ok === "skip" ? "skip" : "FAIL"}  ${r.name}${r.detail ? `: ${r.detail}` : ""}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Release check\n\n${lines.map((l) => `- \`${l}\``).join("\n")}\n`);
  }
  process.exit(results.every((r) => r.ok !== false) ? 0 : 1);
}
