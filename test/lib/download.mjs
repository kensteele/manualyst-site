// download.mjs: what the tests of the download page share (#192). The contract's fixture
// (test/fixtures/download-contract-v1.json, byte-identical in the app and the Worker; its sha256 is pinned in
// test/static/download.test.mjs), the hashes of a built page's inline scripts (the page's policy in vercel.json
// allows inline scripts by hash only), and that policy read into its directives.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT } from "./build.mjs";

export const DOWNLOAD_FIXTURE_PATH = join(ROOT, "test", "fixtures", "download-contract-v1.json");
export const DOWNLOAD_FIXTURE_SHA256 = "26388c1d573a41edf7299a48ed112908bfd429f9b82c404b23992ae38de758e6";
export const DOWNLOAD_FIXTURE = JSON.parse(readFileSync(DOWNLOAD_FIXTURE_PATH, "utf8"));
export const LATEST = DOWNLOAD_FIXTURE.examples.find((e) => e.name === "releases.latest").response;
export const refusal = (name) => DOWNLOAD_FIXTURE.refusals.find((r) => r.name === name);

/** The built /download/mac of a dist folder, as text. */
export const downloadPage = (dist) => readFileSync(join(dist, "download", "mac", "index.html"), "utf8");

/**
 * The CSP source of every inline script a page would run: 'sha256-<base64>' of each <script> with no src
 * that is not data (JSON-LD is never run, so no policy needs to allow it).
 */
export function inlineScriptHashes(html) {
  const out = [];
  for (const s of parse(html).querySelectorAll("script")) {
    if (s.getAttribute("src") !== undefined) continue;
    const type = (s.getAttribute("type") ?? "").toLowerCase();
    if (type && type !== "module" && type !== "text/javascript") continue;
    out.push(`'sha256-${createHash("sha256").update(s.rawText, "utf8").digest("base64")}'`);
  }
  return out;
}

/** A Content-Security-Policy as { directive: [sources] }. */
export const directives = (csp) => Object.fromEntries(csp.split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([name, ...sources]) => [name, sources]));
