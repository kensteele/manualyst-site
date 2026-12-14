// analytics.test.mjs: page visits counted by Cloudflare Web Analytics (app issue #203), on the production
// build in dist/. In Node: public/analytics.js counts only the live site, never the viewer, Report, sign-in
// or the owner's page, never an address that holds a link's key, and adds the beacon once, in the form
// Cloudflare documents for an added script. On the build: exactly the pages of the site's layout carry the
// loader, once, and an explicit list does not (the viewer first of all); no page names Cloudflare's hosts
// itself; the policies of the viewer and of the forms do not allow them, and the download page's allows
// exactly them. And the build's own guards (scripts/check-content.mjs): a production build on Vercel fails
// while the token is the placeholder, and any build fails when the download page carries the loader and its
// policy lacks a host. No test names the token's value: the coordinator replaces the placeholder. The
// browser side is test/browser/analytics.test.mjs.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, prodEnv, runNode } from "../lib/build.mjs";
import { directives } from "../lib/download.mjs";
import { SAMPLE_ID } from "../lib/share.mjs";
import { files, fingerprinted, pages } from "../lib/site.mjs";
import { headersFor } from "../lib/vercel-serve.mjs";
import { ANALYTICS_TOKEN, BEACON_ENDPOINT, BEACON_SRC, COUNTED_HOSTS, NEVER_COUNTED, PLACEHOLDER_RE, TOKEN_RE, beaconConfig, counted, mountAnalytics } from "../../public/analytics.js";

const DIST = join(ROOT, "dist");
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
const csp = (path) => headersFor(VERCEL, path).find((h) => h.key.toLowerCase() === "content-security-policy")?.value;
const KEY = "k".repeat(43);
const TOKEN = "0123456789abcdef0123456789abcdef";
const at = (href) => {
  const u = new URL(href);
  return { protocol: u.protocol, hostname: u.hostname, pathname: u.pathname, search: u.search, hash: u.hash };
};
// The pages that never count a visit, and why. Every other built page must carry the loader.
const NOT_COUNTED = {
  "/s": "the viewer: a shared page's address and key never reach an analytics service",
  "/report": "its address holds a shared link's id",
  "/signin": "a page of the sharing service, under its own policy",
  "/admin": "the owner's page",
  "/404": "served for any address at all",
};
// The pages load the loader minified under a hashed name (scripts/fingerprint-assets.mjs).
const LOADER_SRC = fingerprinted(DIST, "site-analytics", ".js");
const LOADER = `<script type="module" src="${LOADER_SRC}"></script>`;

describe("public/analytics.js", () => {
  test("counts the live site's pages, over https, and no other host", () => {
    for (const href of ["https://manualyst.com/", "https://www.manualyst.com/privacy", "https://manualyst.com/download/mac", "https://manualyst.com/blog/release-0-1-10?utm=x#notes", "https://manualyst.com/showcase/bee-code/full"]) {
      assert.equal(counted(at(href), TOKEN), true, href);
    }
    // A preview, a developer's machine, the tests' own servers, a look-alike host, another subdomain, plain http.
    for (const href of ["http://127.0.0.1:8830/", "http://localhost:4321/privacy", "https://example-abc123.vercel.app/", "https://manualyst.com.example.org/", "https://other.manualyst.com/", "http://manualyst.com/", "https://api.manualyst.com/"]) {
      assert.equal(counted(at(href), TOKEN), false, href);
    }
    assert.deepEqual([...COUNTED_HOSTS], ["manualyst.com", "www.manualyst.com"]);
  });

  test("never counts the viewer, Report, sign-in or the owner's page, however the address is written", () => {
    for (const path of ["/s", "/s/", `/s/${SAMPLE_ID}`, "/s/a/b", "/S/" + SAMPLE_ID, "/report", "/report/", "/signin", "/signin/index.html", "/admin", "/admin/", "/ADMIN"]) {
      assert.equal(counted(at(`https://manualyst.com${path}`), TOKEN), false, path);
      assert.match(path, NEVER_COUNTED);
    }
    // A page whose name only starts the same is an ordinary page.
    for (const path of ["/showcase", "/signing", "/reports", "/administrator", "/docs/s"]) assert.equal(counted(at(`https://manualyst.com${path}`), TOKEN), true, path);
  });

  test("never counts an address that holds a link's key, wherever a mistyped or pasted link lands", () => {
    for (const href of [`https://manualyst.com/#k=${KEY}`, `https://manualyst.com/privacy#k=${KEY}`, `https://manualyst.com/x/${SAMPLE_ID}#a=1&k=${KEY}`, `https://manualyst.com/docs?k=${KEY}`, `https://manualyst.com/docs?a=1&k=${KEY}`]) {
      assert.equal(counted(at(href), TOKEN), false, href);
    }
    // An in-page link is not a key.
    assert.equal(counted(at("https://manualyst.com/privacy#sharing-h"), TOKEN), true);
    assert.equal(counted(at("https://manualyst.com/docs#check-sources"), TOKEN), true);
  });

  test("the token is one constant with a token's shape, and anything else loads nothing", () => {
    assert.match(ANALYTICS_TOKEN, TOKEN_RE);
    for (const bad of ["", "<token>", "0123456789ABCDEF0123456789ABCDEF", `${TOKEN}0`, TOKEN.slice(1)]) assert.equal(counted(at("https://manualyst.com/"), bad), false, bad);
    // What the build's guard calls a placeholder: one character, 32 times.
    assert.match("0".repeat(32), PLACEHOLDER_RE);
    assert.match("f".repeat(32), PLACEHOLDER_RE);
    assert.doesNotMatch(TOKEN, PLACEHOLDER_RE);
    const src = readFileSync(join(ROOT, "public", "analytics.js"), "utf8");
    assert.equal(src.split(`"${ANALYTICS_TOKEN}"`).length - 1, 1, "the token is written once");
    // No other file of the site carries it.
    for (const f of ["src/layouts/Base.astro", "src/layouts/Bare.astro", "src/config.ts", "vercel.json"]) assert.ok(!readFileSync(join(ROOT, f), "utf8").includes(ANALYTICS_TOKEN), f);
  });

  test("the placeholder loads nothing even on the live site, should a build ever get past the guard with it", () => {
    for (const placeholder of ["0".repeat(32), "f".repeat(32), "a".repeat(32)]) {
      assert.match(placeholder, TOKEN_RE);
      assert.equal(counted(at("https://manualyst.com/"), placeholder), false, placeholder);
    }
    // With the file's own token: counted exactly when that token is a real one.
    assert.equal(counted(at("https://manualyst.com/")), !PLACEHOLDER_RE.test(ANALYTICS_TOKEN));
  });

  test("adds Cloudflare's beacon once, as its documented tag: a deferred classic script with the token in data-cf-beacon", () => {
    assert.equal(BEACON_SRC, "https://static.cloudflareinsights.com/beacon.min.js");
    assert.equal(BEACON_ENDPOINT, "https://cloudflareinsights.com");
    // No watching of later address changes: the site is full page loads, and the viewer rewrites its address.
    assert.equal(beaconConfig(TOKEN), `{"token":"${TOKEN}","spa":false}`);
    const doc = (href) => {
      const added = [];
      return {
        added,
        location: at(href),
        querySelector: (sel) => (sel === "script[data-cf-beacon]" ? added[0] ?? null : null),
        createElement: (tag) => {
          const el = { tag, attributes: {}, setAttribute: (k, v) => void (el.attributes[k] = v) };
          return el;
        },
        head: { append: (el) => added.push(el) },
      };
    };
    const live = doc("https://manualyst.com/how-it-works");
    assert.equal(mountAnalytics(live, live.location, TOKEN), true);
    assert.equal(mountAnalytics(live, live.location, TOKEN), false, "a second run adds nothing");
    assert.equal(live.added.length, 1);
    const [tag] = live.added;
    assert.deepEqual({ tag: tag.tag, defer: tag.defer, src: tag.src, attributes: tag.attributes }, { tag: "script", defer: true, src: BEACON_SRC, attributes: { "data-cf-beacon": `{"token":"${TOKEN}","spa":false}` } });
    // A classic script: the beacon reads its settings through document.currentScript, which a module lacks,
    // and its address carries no token.
    assert.equal(tag.type, undefined);
    assert.ok(!tag.src.includes("?"));
    for (const href of ["http://127.0.0.1:4321/how-it-works", `https://manualyst.com/s/${SAMPLE_ID}`, "https://manualyst.com/admin", `https://manualyst.com/privacy#k=${KEY}`]) {
      const d = doc(href);
      assert.equal(mountAnalytics(d, d.location, TOKEN), false, href);
      assert.deepEqual(d.added, [], href);
    }
    // And never with a placeholder, wherever it runs.
    const held = doc("https://manualyst.com/how-it-works");
    assert.equal(mountAnalytics(held, held.location, "0".repeat(32)), false);
    assert.deepEqual(held.added, []);
    // It keeps nothing in the browser and reads nothing of the session.
    const code = readFileSync(join(ROOT, "public", "analytics.js"), "utf8").replace(/^\s*\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const banned of ["cookie", "localStorage", "sessionStorage", "indexedDB", "fetch(", "sendBeacon", "import "]) assert.ok(!code.includes(banned), `analytics.js uses ${banned}`);
  });
});

describe("the built pages", () => {
  const all = pages(DIST);

  test("every page of the site's layout carries the loader once, and exactly the listed pages do not", () => {
    assert.ok(all.length > 50, `only ${all.length} pages`);
    const without = all.filter((p) => !p.html.includes(LOADER_SRC)).map((p) => p.path).sort();
    assert.deepEqual(without, Object.keys(NOT_COUNTED).sort());
    for (const p of all) {
      if (Object.hasOwn(NOT_COUNTED, p.path)) continue;
      assert.equal(p.html.split(LOADER).length - 1, 1, `${p.path}: the loader is not there exactly once`);
      assert.equal(p.html.split("analytics.").length - 1, 1, `${p.path}: the loader is named a second time`);
      assert.ok(!p.html.includes("/analytics.js"), `${p.path}: names the loader's unminified address`);
    }
    // The file the pages name is public/analytics.js minified: its settings as they are, and no comment left.
    const shipped = readFileSync(join(DIST, LOADER_SRC), "utf8");
    for (const value of [ANALYTICS_TOKEN, BEACON_SRC, BEACON_ENDPOINT, ...COUNTED_HOSTS]) assert.ok(shipped.includes(value), value);
    assert.ok(!/\/\/ |\/\*/.test(shipped), "a comment is left in the minified loader");
    assert.ok(shipped.length < readFileSync(join(ROOT, "public", "analytics.js"), "utf8").length / 2, `${shipped.length} bytes`);
    // The copy under the old address stays as it is, for a page cached before the change.
    assert.equal(readFileSync(join(DIST, "analytics.js"), "utf8"), readFileSync(join(ROOT, "public", "analytics.js"), "utf8"));
  });

  test("no file of the build but the loader names Cloudflare's analytics hosts: the beacon is only ever added by it", () => {
    const naming = files(DIST).filter((f) => /\.(html?|js|css|json|txt|xml|svg)$/.test(f) && /cloudflareinsights/i.test(readFileSync(join(DIST, f), "utf8")));
    assert.deepEqual(naming, [LOADER_SRC.slice(1), "analytics.js"].sort());
    // The explainers in their sandboxed frames are files of their own (.htm) and carry no loader either.
    const explainers = files(DIST).filter((f) => f.endsWith(".htm"));
    assert.ok(explainers.length >= 6, `${explainers.length} explainers`);
    for (const f of explainers) assert.ok(!/analytics\.[\w.]*js/.test(readFileSync(join(DIST, f), "utf8")), f);
  });

  test("the viewer and the other pages of the service load no script but their own and Turnstile's", () => {
    for (const path of ["/s", "/report", "/signin", "/admin"]) {
      const p = all.find((x) => x.path === path);
      const srcs = p.root.querySelectorAll("script[src]").map((s) => s.getAttribute("src"));
      for (const src of srcs) assert.ok(src.startsWith("/share/") || src.startsWith("https://challenges.cloudflare.com/turnstile/"), `${path} loads ${src}`);
    }
  });
});

describe("vercel.json", () => {
  test("the viewer's and the forms' policies do not allow Cloudflare's analytics: a beacon there would be refused", () => {
    for (const path of ["/s", `/s/${SAMPLE_ID}`, "/report", "/signin", "/admin"]) {
      const policy = csp(path);
      assert.ok(policy, `${path} has no policy`);
      assert.doesNotMatch(policy, /cloudflareinsights/i, path);
      const d = directives(policy);
      assert.deepEqual(d["default-src"], ["'none'"], path);
      assert.ok(!d["script-src"].includes("https:") && !d["script-src"].includes("*"), path);
      assert.ok(!d["connect-src"].includes("https:") && !d["connect-src"].includes("*") && !d["connect-src"].includes("'self'"), path);
    }
  });

  test("the download page's policy allows the beacon's script and where it reports to, the hosts the loader names", () => {
    for (const path of ["/download/mac", "/download/mac/index.html"]) {
      const d = directives(csp(path));
      assert.ok(d["script-src"].includes(new URL(BEACON_SRC).origin), path);
      assert.ok(d["connect-src"].includes(BEACON_ENDPOINT), path);
      // Each host once, and in no other directive.
      assert.equal(csp(path).split("cloudflareinsights.com").length - 1, 2, path);
    }
    // The other pages of the layout have no policy, so nothing there can refuse it.
    for (const path of ["/", "/privacy", "/download/windows", "/blog"]) assert.equal(csp(path), undefined, path);
  });
});

describe("the build's guards (scripts/check-content.mjs)", () => {
  /** A throwaway project: dist/ with the loader and the Turnstile file the other guard reads. */
  function project() {
    const dir = mkdtempSync(join(tmpdir(), "manualyst-site-analytics-"));
    mkdirSync(join(dir, "dist", "share"), { recursive: true });
    cpSync(join(DIST, "share", "turnstile.js"), join(dir, "dist", "share", "turnstile.js"));
    // And the least of a sign-in download page, with the policy beside it: a third guard (#192) fails a
    // production build on Vercel that has another download page, or none.
    mkdirSync(join(dir, "dist", "download", "mac"), { recursive: true });
    writeFileSync(join(dir, "dist", "download", "mac", "index.html"), '<section data-downloads="signin"></section>');
    cpSync(join(ROOT, "vercel.json"), join(dir, "vercel.json"));
    const loader = readFileSync(join(ROOT, "public", "analytics.js"), "utf8");
    const withToken = (token) => writeFileSync(join(dir, "dist", "analytics.js"), loader.replace(`"${ANALYTICS_TOKEN}"`, `"${token}"`));
    const check = (env = {}) => runNode(dir, [join(ROOT, "scripts", "check-content.mjs")], { ...prodEnv(), ...env });
    return { dir, withToken, check, remove: () => rmSync(dir, { recursive: true, force: true }) };
  }

  test("a production build on Vercel fails while the token is a placeholder or not a token, and no other build does", () => {
    const p = project();
    try {
      for (const placeholder of ["0".repeat(32), "f".repeat(32), "", "<cloudflare web analytics token>", "0123456789ABCDEF0123456789ABCDEF", TOKEN.slice(1)]) {
        p.withToken(placeholder);
        const onVercel = p.check({ VERCEL: "1" });
        assert.equal(onVercel.status, 1, `${placeholder}: ${onVercel.out}`);
        assert.match(onVercel.out, /analytics\.js: ANALYTICS_TOKEN is the placeholder, or not a token, in a production build on Vercel/);
        // The tests' own builds, CI's and a preview on Vercel are not stopped: none of them loads the beacon.
        assert.equal(p.check({}).status, 0, placeholder);
        assert.equal(p.check({ VERCEL: "1", VERCEL_ENV: "preview" }).status, 0, placeholder);
      }
      p.withToken(TOKEN);
      const real = p.check({ VERCEL: "1" });
      assert.equal(real.status, 0, real.out);
      // No file to check fails the live site's build too.
      rmSync(join(p.dir, "dist", "analytics.js"));
      const gone = p.check({ VERCEL: "1" });
      assert.equal(gone.status, 1, gone.out);
      assert.match(gone.out, /analytics\.js: missing in a production build on Vercel/);
      assert.equal(p.check({}).status, 0);
    } finally {
      p.remove();
    }
  });

  test("the guard reads the file the site ships: its shape is what the guard's own patterns expect", () => {
    const shipped = readFileSync(join(DIST, "analytics.js"), "utf8");
    assert.equal(shipped.match(/\bANALYTICS_TOKEN\s*=\s*"([^"]*)"/)?.[1], ANALYTICS_TOKEN);
    assert.equal(shipped.match(/\bBEACON_SRC\s*=\s*"(https:\/\/[^"/]+)/)?.[1], new URL(BEACON_SRC).origin);
    assert.equal(shipped.match(/\bBEACON_ENDPOINT\s*=\s*"(https:\/\/[^"/]+)/)?.[1], BEACON_ENDPOINT);
    // While the placeholder is in place, this very build is one the guard stops on Vercel; once the
    // coordinator has set the token, it is one the guard passes. Either way the guard and the file agree.
    const onVercel = runNode(ROOT, ["scripts/check-content.mjs"], { ...prodEnv(), VERCEL: "1" });
    const placeholder = PLACEHOLDER_RE.test(ANALYTICS_TOKEN);
    assert.equal(onVercel.status, placeholder ? 1 : 0, onVercel.out);
    if (placeholder) assert.match(onVercel.out, /check-content: 1 problem\(s\)\n[^\n]*ANALYTICS_TOKEN is the placeholder/);
  });

  test("any build fails when the download page carries the loader and its policy lacks one of the loader's hosts", () => {
    const p = project();
    try {
      p.withToken(TOKEN);
      mkdirSync(join(p.dir, "dist", "download", "mac"), { recursive: true });
      cpSync(join(DIST, "download", "mac", "index.html"), join(p.dir, "dist", "download", "mac", "index.html"));
      const withPolicy = (change) => {
        const config = structuredClone(VERCEL);
        const entry = config.headers.find((e) => /download\/mac/.test(e.source) && e.headers.some((h) => h.key === "Content-Security-Policy"));
        const h = entry.headers.find((x) => x.key === "Content-Security-Policy");
        h.value = change(h.value);
        writeFileSync(join(p.dir, "vercel.json"), JSON.stringify(config));
      };
      withPolicy((v) => v);
      assert.equal(p.check().status, 0, p.check().out);
      withPolicy((v) => v.replace(" https://static.cloudflareinsights.com", ""));
      const noScript = p.check();
      assert.equal(noScript.status, 1);
      assert.match(noScript.out, /loads \/analytics\.js, which adds a script from https:\/\/static\.cloudflareinsights\.com\. Add it to script-src/);
      withPolicy((v) => v.replace(" https://cloudflareinsights.com", ""));
      const noConnect = p.check();
      assert.equal(noConnect.status, 1);
      assert.match(noConnect.out, /whose beacon reports to https:\/\/cloudflareinsights\.com\. Add it to connect-src/);
      // The script's host in connect-src alone, or the endpoint in script-src alone, does not pass for the other.
      withPolicy((v) => v.replace(" https://static.cloudflareinsights.com", "").replace("connect-src ", "connect-src https://static.cloudflareinsights.com "));
      assert.equal(p.check().status, 1);
      // A loader the check cannot read the hosts from is a failure, not a pass.
      withPolicy((v) => v);
      writeFileSync(join(p.dir, "dist", "analytics.js"), `export const ANALYTICS_TOKEN = "${TOKEN}";\n`);
      const unreadable = p.check();
      assert.equal(unreadable.status, 1);
      assert.match(unreadable.out, /does not name BEACON_SRC and BEACON_ENDPOINT/);
      // A page without the loader asks nothing of the policy for it.
      const page = join(p.dir, "dist", "download", "mac", "index.html");
      writeFileSync(page, readFileSync(page, "utf8").replace(LOADER, ""));
      withPolicy((v) => v.replace(" https://static.cloudflareinsights.com", "").replace(" https://cloudflareinsights.com", ""));
      assert.equal(p.check().status, 0, p.check().out);
    } finally {
      p.remove();
    }
  });
});
