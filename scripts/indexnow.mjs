// indexnow.mjs: tells IndexNow (Bing, Yandex, Seznam, Naver and the other engines that share it) which pages of
// manualyst.com changed, after a production deploy. Never run by the build, the tests or CI: the coordinator runs it
// by hand once a production deploy is live, since a ping for a page that is not live yet would send a crawler to the
// old one.
//
//   node scripts/indexnow.mjs --since <git ref>          # the pages changed since that commit: prints, sends nothing
//   node scripts/indexnow.mjs --since <git ref> --send   # the same, sent to IndexNow
//   node scripts/indexnow.mjs --url /docs/cli --url /llms.txt [--send]
//
// The key is the one file public/<32 hex>.txt whose content is its own name: the site serves it at
// https://manualyst.com/<key>.txt, which is how IndexNow checks that the ping comes from the site's owner. A change
// to a file every page uses (a layout, a component, src/lib, src/config.ts, the styles) pings every address in the
// built dist/sitemap.xml, so run `npm run build` first then. A page's own file pings its address. Nothing else is
// read or sent: no token, no account.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const ROOT = resolve(import.meta.dirname, "..");
export const SITE = "https://manualyst.com";
export const HOST = "manualyst.com";
export const ENDPOINT = "https://api.indexnow.org/indexnow";
const KEY_FILE = /^([0-9a-f]{32})\.txt$/;

/** The IndexNow key: the name of the one public/<key>.txt whose content is that key. Throws when there is not exactly one. */
export function indexNowKey(root = ROOT) {
  const keys = readdirSync(join(root, "public")).map((f) => KEY_FILE.exec(f)?.[1]).filter(Boolean)
    .filter((k) => readFileSync(join(root, "public", `${k}.txt`), "utf8").trim() === k);
  if (keys.length !== 1) throw new Error(`expected one IndexNow key file in public/, found ${keys.length}`);
  return keys[0];
}

// Files every page is built with: a change to one of them can change any page.
const SHARED = /^(src\/(layouts|components|lib|styles)\/|src\/config\.ts$|astro\.config\.mjs$)/;

/**
 * The addresses a list of changed files touches: a page file its own address, a blog post its post, a showcase
 * explainer's data its page, a shared file every address of `all` (the sitemap's). Never anything off the site.
 */
export function changedUrls(files, all = []) {
  const out = new Set();
  for (const f of files) {
    if (SHARED.test(f)) for (const u of all) out.add(u);
    let m;
    if ((m = /^src\/pages\/(.+)\.(astro|md)$/.exec(f)) && !m[1].includes("[")) {
      const p = `/${m[1]}`.replace(/\/index$/, "") || "/";
      if (!["/404", "/s", "/report", "/signin", "/admin"].includes(p)) out.add(SITE + (p === "/" ? "/" : p));
    } else if ((m = /^src\/pages\/(llms(?:-full)?\.txt)\.ts$/.exec(f))) out.add(`${SITE}/${m[1]}`);
    else if ((m = /^src\/content\/blog\/([^/]+)\.md$/.exec(f))) out.add(`${SITE}/blog/${m[1]}`);
    else if ((m = /^src\/content\/papers\/([^/]+)\.json$/.exec(f))) out.add(`${SITE}/showcase/${m[1]}`);
  }
  return [...out].filter((u) => u === SITE + "/" || u.startsWith(SITE + "/")).sort();
}

/** The addresses in a built sitemap.xml, or [] when there is none. */
export function sitemapUrls(root = ROOT) {
  const f = join(root, "dist", "sitemap.xml");
  return existsSync(f) ? [...readFileSync(f, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]) : [];
}

/** The JSON body IndexNow takes. */
export function payload(urls, key) {
  if (!urls.length) throw new Error("no address to send");
  if (urls.length > 10000) throw new Error("IndexNow takes at most 10,000 addresses a request");
  return { host: HOST, key, keyLocation: `${SITE}/${key}.txt`, urlList: urls };
}

async function main(argv) {
  const since = argv.includes("--since") ? argv[argv.indexOf("--since") + 1] : null;
  const given = argv.flatMap((a, i) => (a === "--url" ? [argv[i + 1]] : [])).map((p) => (p.startsWith("http") ? p : SITE + p));
  let urls = given;
  if (since) {
    const r = spawnSync("git", ["diff", "--name-only", `${since}..HEAD`], { cwd: ROOT, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`git diff ${since}..HEAD failed: ${r.stderr}`);
    urls = [...new Set([...urls, ...changedUrls(r.stdout.split("\n").filter(Boolean), sitemapUrls())])].sort();
  }
  const body = payload(urls, indexNowKey());
  console.log(JSON.stringify(body, null, 2));
  if (!argv.includes("--send")) {
    console.log(`Not sent (${urls.length} addresses). Add --send once the production deploy is live.`);
    return;
  }
  const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify(body) });
  console.log(`IndexNow answered ${res.status} ${res.statusText}`);
  if (res.status >= 300) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
