// build.mjs: builds the site the way Vercel production does, for the tests. `buildSite` runs astro build and
// then scripts/check-content.mjs (what `npm run build` does), with VERCEL_ENV=production, the settings the
// live site has (PUBLIC_DOWNLOADS=signin from 0.1.11, when downloads moved behind sign-in, #192; the release
// repository until the old GitHub page is deleted), and no draft switch from the caller's shell. So dist/,
// and every suite that reads it, is the site with the sign-in download page. `copyProject` makes a
// throwaway copy of the site (its own dist/ and its own Astro cache) for builds that change content, such as
// a planted draft, so the tests never touch src/ or the dist/ the other checks read. `buildSignin` is such a
// copy built with PUBLIC_DOWNLOADS=signin and whatever else a test sets, and `buildGithub` one built without
// the switch: the old GitHub download page, which stays in the code, and tested, until the old releases
// are deleted.
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export const ROOT = resolve(import.meta.dirname, "..", "..");
export const RELEASE_REPO = "kensteele/manualyst-releases";

/** The environment of a production build: the caller's shell may not switch drafts or settings on. */
export function prodEnv(extra = {}) {
  const env = { ...process.env };
  for (const k of ["SITE_DRAFTS", "VERCEL_ENV", "PUBLIC_RELEASE_REPO", "PUBLIC_GITHUB_REPO", "PUBLIC_DOWNLOADS"]) delete env[k];
  return { ...env, VERCEL_ENV: "production", PUBLIC_RELEASE_REPO: RELEASE_REPO, PUBLIC_DOWNLOADS: "signin", ...extra };
}

/** Runs a node script in `cwd`; returns { status, out } with stdout and stderr together. */
export function runNode(cwd, args, env) {
  const r = spawnSync(process.execPath, args, { cwd, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

/** astro build, then the content check, in `dir` (default: this site). dist/ is removed first. */
export function buildSite(dir = ROOT, env = prodEnv()) {
  rmSync(join(dir, "dist"), { recursive: true, force: true });
  const astro = runNode(dir, [join(dir, "node_modules", "astro", "bin", "astro.mjs"), "build"], env);
  if (astro.status !== 0) return { ok: false, step: "astro build", ...astro };
  const content = runNode(dir, [join(dir, "scripts", "check-content.mjs")], env);
  return { ok: content.status === 0, step: "check-content", status: content.status, out: astro.out + content.out };
}

/**
 * A copy of the site in a temporary folder: src, public, scripts and the config files, and a node_modules of
 * links to this site's packages. Astro's cache (node_modules/.astro, .vite) is left out on purpose, so a
 * copy never shares a content cache with another build.
 */
export function copyProject() {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-site-test-"));
  for (const name of ["src", "public", "scripts"]) cpSync(join(ROOT, name), join(dir, name), { recursive: true });
  // vercel.json too: the content check holds the built download page's scripts to the policy in it.
  for (const name of ["astro.config.mjs", "package.json", "vercel.json"]) cpSync(join(ROOT, name), join(dir, name));
  mkdirSync(join(dir, "node_modules"));
  for (const name of readdirSync(join(ROOT, "node_modules"))) {
    if ([".astro", ".vite", ".cache"].includes(name)) continue;
    symlinkSync(join(ROOT, "node_modules", name), join(dir, "node_modules", name));
  }
  return { dir, remove: () => rmSync(dir, { recursive: true, force: true }) };
}

/**
 * The site built with PUBLIC_DOWNLOADS=signin (and whatever `extra` sets) in a throwaway copy. Returns
 * { dist, remove }; throws when the build or the content check fails. dist/ itself is never touched: the
 * suites run with --no-build reuse it.
 */
export function buildSignin(extra = {}) {
  const copy = copyProject();
  const r = buildSite(copy.dir, prodEnv({ PUBLIC_DOWNLOADS: "signin", ...extra }));
  if (!r.ok) {
    copy.remove();
    throw new Error(`the build with PUBLIC_DOWNLOADS=signin failed at ${r.step}:\n${r.out.slice(-4000)}`);
  }
  return { dist: join(copy.dir, "dist"), remove: copy.remove };
}

/**
 * The site built without the switch (and with whatever `extra` sets) in a throwaway copy: /download/mac is
 * the old page that reads the release repository's GitHub release. Returns { dist, remove }.
 */
export function buildGithub(extra = {}) {
  return buildSignin({ PUBLIC_DOWNLOADS: "", ...extra });
}
