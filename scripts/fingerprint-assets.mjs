// fingerprint-assets.mjs: an Astro integration that serves the site's three hand-written page assets
// (public/analytics.js on every counted page, public/share/download.js and public/share/download.css on
// /download/mac) minified and under content-hashed names in /_astro/, the folder vercel.json already caches
// for a year as immutable. Semrush's site audit counted them as unminified on every page (issue 135), and
// under their fixed names they could only be served with max-age=0.
//
// The sources stay in public/ under their own names: the tests import them from there, and a page cached
// before a deploy may still ask for them, so dist/ keeps those copies too. Only the pages' references move.
// download.js imports api.js, session.js and signin.js (and through it turnstile.js) by relative paths, which
// would not resolve from /_astro/, so it is bundled into one file with them. Nothing else on /download/mac
// loads those modules, so the bundle holds the only copy the page runs.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";
import { transform } from "lightningcss";

/**
 * The page assets that are fingerprinted: the address the pages ask for, the source under public/, and the name of
 * the copy in /_astro/, prefixed "site-" so it never shares a name with a chunk Astro makes (Astro names one
 * "download" for the download page's own styles).
 */
export const FINGERPRINTED = [
  { path: "/analytics.js", source: "analytics.js", name: "site-analytics" },
  { path: "/share/download.js", source: "share/download.js", name: "site-download" },
  { path: "/share/download.css", source: "share/download.css", name: "site-download" },
];

const hash8 = (text) => createHash("sha256").update(text).digest("base64url").replace(/[-_]/g, "").slice(0, 8);

/** Every .html file under `dir`. */
function htmlFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlFiles(p));
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

/**
 * Minifies and hashes the assets from `publicDir` into `distDir`/_astro, then points every page in `distDir`
 * at them. Returns the map from each old address to its new one, and the pages that changed.
 */
export async function fingerprint(publicDir, distDir) {
  const outDir = join(distDir, "_astro");
  mkdirSync(outDir, { recursive: true });
  const map = new Map();
  for (const a of FINGERPRINTED) {
    const file = join(publicDir, a.source);
    let code;
    if (a.path.endsWith(".css")) {
      code = transform({ filename: a.source, code: readFileSync(file), minify: true }).code.toString();
    } else {
      // One entry per build, so a module shared by two entries can never be split into a third file.
      const bundle = await rolldown({ input: file, logLevel: "silent" });
      const { output } = await bundle.generate({ format: "esm", minify: true });
      await bundle.close();
      if (output.length !== 1) throw new Error(`fingerprint-assets: ${a.source} bundled into ${output.length} files, not one`);
      code = output[0].code;
    }
    const ext = a.path.slice(a.path.lastIndexOf("."));
    const name = `${a.name}.${hash8(code)}${ext}`;
    writeFileSync(join(outDir, name), code);
    map.set(a.path, `/_astro/${name}`);
  }
  // Only an attribute that is exactly the old address is rewritten: src="/analytics.js", href="/share/download.css".
  const changed = [];
  for (const page of htmlFiles(distDir)) {
    const html = readFileSync(page, "utf8");
    let next = html;
    for (const [from, to] of map) next = next.replaceAll(`="${from}"`, `="${to}"`);
    if (next !== html) {
      writeFileSync(page, next);
      changed.push(relative(distDir, page));
    }
  }
  return { map, changed };
}

/** The integration: runs once the static pages are written. */
export default function fingerprintAssets() {
  return {
    name: "manualyst-fingerprint-assets",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const distDir = fileURLToPath(dir);
        const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
        const { map, changed } = await fingerprint(publicDir, distDir);
        // A page that loads analytics is every counted page, so a build that rewrote none has lost its loader.
        if (!changed.length) throw new Error("fingerprint-assets: no page referred to the page assets, so none was rewritten");
        logger.info(`${[...map.values()].join(", ")} on ${changed.length} pages`);
      },
    },
  };
}
