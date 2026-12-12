// analytics.test.mjs: page visits counted by Cloudflare Web Analytics (app issue #203), in Chrome. The loader
// (public/analytics.js) works on the live site's address alone, so here the browser is given that address:
// every request for https://manualyst.com is answered from the build, served the way vercel.json says
// (test/lib/vercel-serve.mjs), so each page runs under the policy the live site gives it. Cloudflare's two
// hosts get stand-ins inside the browser: a beacon script that reports where it runs, as the real one does,
// and the address it reports to. Nothing reaches the network.
//
// What is shown: a page of the site's layout adds the beacon once, with the site's token, and its report gets
// out, also under the policy of /download/mac, in the build as it is (the sign-in page, as the live site's
// from 0.1.11) and in one without PUBLIC_DOWNLOADS (the old GitHub page, until it is deleted). The viewer (with a link's key in its address), Report, sign-in, the owner's page
// and an address that is no page never load it and never report, and the policies of the service's pages
// refuse the beacon even when it is added by hand. An address that holds a link's key is not counted on any
// page. On any other host nothing is loaded. Negatives: with a host taken out of the download page's
// policy, the refusal is seen, so these checks can fail.
import { test as nodeTest, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, buildGithub } from "../lib/build.mjs";
import { launch } from "../lib/browser.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { errorAnswer, eventually, SAMPLE_ID } from "../lib/share.mjs";
import { release } from "../fixtures/release.mjs";
import { ANALYTICS_TOKEN, BEACON_ENDPOINT, BEACON_SRC, PLACEHOLDER_RE } from "../../public/analytics.js";

const test = (name, a, b) => nodeTest(name, { timeout: 120_000, ...(typeof a === "object" ? a : {}) }, typeof a === "function" ? a : b);
const LIVE = "https://manualyst.com";
const WWW = "https://www.manualyst.com";
const KEY = "k".repeat(43);
const VERCEL = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));

// The loader loads nothing while its token is the placeholder, so while the file still holds it the tests'
// copy of the live site serves the same file with a made-up token in its place, and with the real token
// once the coordinator has set it: either way the token the beacon gets is the one the served file holds.
const TEST_TOKEN = "0123456789abcdef0123456789abcdef";
const HELD = PLACEHOLDER_RE.test(ANALYTICS_TOKEN);
const TOKEN = HELD ? TEST_TOKEN : ANALYTICS_TOKEN;

// Cloudflare's beacon, as far as these checks need it. Like the real one it is a classic script that reads
// its settings from its own tag through document.currentScript (null in a module, so a loader that added
// it as one would report nothing here), and reports the page's address and referrer to the endpoint.
const BEACON_STUB = `(() => {
  const settings = JSON.parse(document.currentScript.getAttribute("data-cf-beacon"));
  window.__beaconRan = (window.__beaconRan || 0) + 1;
  navigator.sendBeacon("${BEACON_ENDPOINT}/cdn-cgi/rum", JSON.stringify({ token: settings.token, spa: settings.spa, location: location.href, referrer: document.referrer }));
})();`;

/**
 * A context in which https://manualyst.com (and www) is this build, served by `site`, and Cloudflare's two
 * analytics hosts are stand-ins. Returns { context, seen, open }: `seen.beacons` the beacon scripts asked for
 * (with the page that asked), `seen.reports` what was reported, `seen.external` anything else outside the site.
 */
async function live(browser, site) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const seen = { beacons: [], reports: [], external: [] };
  await context.addInitScript(() => {
    window.__violations = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__violations.push(`${e.effectiveDirective} ${e.blockedURI}`));
  });
  const answerFor = async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === LIVE || url.origin === WWW || url.origin === site.url) {
      if (url.origin === site.url) return route.continue();
      const response = await route.fetch({ url: site.url + url.pathname + url.search, maxRedirects: 0 });
      if (HELD && url.pathname === "/analytics.js") return route.fulfill({ response, body: (await response.text()).replace(`"${ANALYTICS_TOKEN}"`, `"${TEST_TOKEN}"`) });
      return route.fulfill({ response });
    }
    if (/^(data|blob|about):/.test(req.url())) return route.continue();
    if (req.url().startsWith(BEACON_SRC)) {
      seen.beacons.push({ url: req.url(), page: new URL(req.frame().url()).pathname });
      return route.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: BEACON_STUB });
    }
    if (url.origin === BEACON_ENDPOINT) {
      seen.reports.push({ method: req.method(), path: url.pathname, ...JSON.parse(req.postData() ?? "{}") });
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": req.headers().origin ?? LIVE, "access-control-allow-credentials": "true" } });
    }
    // What the pages themselves ask of others, answered as in the other suites: Turnstile's script (empty),
    // GitHub's release API (the fixture), and the service (nobody is signed in; a share that is gone).
    if (req.url().startsWith("https://challenges.cloudflare.com/turnstile/v0/api.js")) return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    if (req.url() === "https://api.github.com/repos/kensteele/manualyst-releases/releases/latest") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(release) });
    if (url.origin === "https://api.manualyst.com") {
      const a = errorAnswer("gone");
      return route.fulfill({ status: a.status, contentType: a.contentType, body: a.body, headers: { "access-control-allow-origin": req.headers().origin ?? LIVE } });
    }
    seen.external.push(req.url());
    return route.abort("blockedbyclient");
  };
  // A request still on its way when a test closes its page (a font, a poster) has nobody left to answer:
  // that one failure is expected, and any other still fails the run.
  await context.route("**/*", (route) =>
    answerFor(route).catch((err) => {
      if (!/disposed|closed|Target page/i.test(String(err?.message))) throw err;
    }),
  );
  const open = async (address) => {
    const page = await context.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
    const res = await page.goto(address, { waitUntil: "load" });
    return { page, res, errors };
  };
  return { context, seen, open };
}
const violations = (page) => page.evaluate(() => window.__violations);
/** Long enough for a deferred module, the script it adds and that script's report to have happened. */
const settle = (page) => page.waitForTimeout(600);

let site;
let browser;
before(async () => {
  site = await startSite();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.stop();
});

describe("on the live site's address", () => {
  test("a page of the site's layout adds the beacon once, with the site's token, and its report gets out", async () => {
    for (const path of ["/", "/privacy", "/how-it-works", "/blog", "/docs"]) {
      const { context, seen, open } = await live(browser, site);
      try {
        const { page, res, errors } = await open(LIVE + path);
        assert.equal(res.status(), 200, path);
        await eventually(() => seen.reports.length === 1, `${path}: the beacon's report`);
        // The script's address carries nothing: the token is in the tag, where the beacon reads it.
        assert.deepEqual(seen.beacons, [{ url: BEACON_SRC, page: path }], path);
        assert.deepEqual(seen.reports, [{ method: "POST", path: "/cdn-cgi/rum", token: TOKEN, spa: false, location: LIVE + path, referrer: "" }], path);
        assert.equal(await page.evaluate(() => window.__beaconRan), 1, path);
        // Cloudflare's manual tag: one deferred classic script with its settings as JSON.
        const tags = await page.evaluate(() => [...document.querySelectorAll("script[data-cf-beacon]")].map((s) => ({ src: s.src, type: s.type, defer: s.defer, settings: s.getAttribute("data-cf-beacon") })));
        assert.deepEqual(tags, [{ src: BEACON_SRC, type: "", defer: true, settings: JSON.stringify({ token: TOKEN, spa: false }) }], path);
        // Nothing kept in the browser for it, and nothing else asked of another host.
        assert.deepEqual(await page.evaluate(() => [document.cookie, Object.keys(localStorage), Object.keys(sessionStorage)]), ["", [], []], path);
        assert.deepEqual([...seen.external, ...errors, ...(await violations(page))], [], path);
      } finally {
        await context.close();
      }
    }
  });

  test("the www address is the same site and is counted too", async () => {
    const { context, seen, open } = await live(browser, site);
    try {
      await open(WWW + "/privacy");
      await eventually(() => seen.reports.length === 1, "the report from www");
      assert.equal(seen.reports[0].location, WWW + "/privacy");
    } finally {
      await context.close();
    }
  });

  test("the download page (sign-in, as the live site's) counts its visit under its own policy, signed out, and sends nothing of the page but its address", async () => {
    const { context, seen, open } = await live(browser, site);
    try {
      const { page, res, errors } = await open(LIVE + "/download/mac");
      assert.match(res.headers()["content-security-policy"], /^default-src 'none'; script-src 'self' 'sha256-/);
      assert.equal(await page.getAttribute("[data-downloads]", "data-downloads"), "signin");
      await eventually(() => seen.reports.length === 1, "the beacon's report from the sign-in download page");
      assert.deepEqual(seen.beacons, [{ url: BEACON_SRC, page: "/download/mac" }]);
      assert.deepEqual(Object.keys(seen.reports[0]).sort(), ["location", "method", "path", "referrer", "spa", "token"]);
      assert.equal(seen.reports[0].location, LIVE + "/download/mac");
      await page.waitForFunction(() => document.querySelector("[data-downloads]").dataset.dlState === "signedout");
      assert.deepEqual([...seen.external, ...errors, ...(await violations(page))], []);
    } finally {
      await context.close();
    }
  });
});

describe("the old GitHub download page (a build without the switch), until it is deleted", () => {
  let build;
  let oldSite;
  before(async () => {
    build = buildGithub();
    oldSite = await startSite({ dist: build.dist });
  });
  after(async () => {
    await oldSite?.stop();
    build?.remove();
  });

  test("counts its visit under the same policy: the beacon's script and its report both pass", async () => {
    const { context, seen, open } = await live(browser, oldSite);
    try {
      const { page, res, errors } = await open(LIVE + "/download/mac?nostart");
      const csp = res.headers()["content-security-policy"];
      assert.match(csp, /^default-src 'none'; script-src 'self' 'sha256-/);
      await eventually(() => seen.reports.length === 1, "the beacon's report from the download page");
      assert.deepEqual(seen.beacons, [{ url: BEACON_SRC, page: "/download/mac" }]);
      assert.equal(seen.reports[0].location, LIVE + "/download/mac?nostart");
      // The page itself still works under that policy: it read the release and offers the builds.
      await page.waitForFunction(() => document.querySelector("[data-meta]").textContent !== "");
      assert.deepEqual([...seen.external, ...errors, ...(await violations(page))], []);
    } finally {
      await context.close();
    }
  });
});

describe("never counted", () => {
  const NEVER = [
    ["the viewer, with a link's key in its address", `/s/${SAMPLE_ID}#k=${KEY}`],
    ["the viewer's own address", "/s"],
    ["Report, whose address holds a link's id", `/report#${SAMPLE_ID}`],
    ["sign-in", "/signin"],
    ["the owner's page", "/admin"],
    ["an address that is no page", "/no-such-page"],
    ["a shared link mistyped onto the 404 page, key and all", `/S/${SAMPLE_ID}#k=${KEY}`],
  ];

  for (const [what, address] of NEVER) {
    test(`${what}: no beacon is loaded and nothing is reported`, async () => {
      const { context, seen, open } = await live(browser, site);
      try {
        const { page } = await open(LIVE + address);
        await settle(page);
        assert.deepEqual(seen.beacons, [], address);
        assert.deepEqual(seen.reports, [], address);
        assert.equal(await page.evaluate(() => document.querySelectorAll("script[data-cf-beacon]").length), 0);
        assert.equal(await page.evaluate(() => window.__beaconRan), undefined);
        assert.deepEqual(seen.external, []);
      } finally {
        await context.close();
      }
    });
  }

  test("the service's pages refuse the beacon even when it is added by hand: their policies do not name its host", async () => {
    for (const address of [`/s/${SAMPLE_ID}#k=${KEY}`, "/signin", `/report#${SAMPLE_ID}`, "/admin"]) {
      const { context, seen, open } = await live(browser, site);
      try {
        const { page } = await open(LIVE + address);
        await page.evaluate((src) => {
          const s = document.createElement("script");
          s.defer = true;
          s.src = src;
          s.setAttribute("data-cf-beacon", "{}");
          document.head.append(s);
        }, BEACON_SRC);
        // And the report by itself, as a script of the page's own could try it.
        await page.evaluate((to) => navigator.sendBeacon(`${to}/cdn-cgi/rum`, "x"), BEACON_ENDPOINT).catch(() => {});
        await eventually(async () => (await violations(page)).length >= 2, `${address}: the refusals`);
        const refused = await violations(page);
        assert.ok(refused.some((v) => v.startsWith("script-src") && v.includes("static.cloudflareinsights.com")), `${address}: ${refused.join(", ")}`);
        assert.ok(refused.some((v) => v.startsWith("connect-src") && v.includes("cloudflareinsights.com/cdn-cgi/rum")), `${address}: ${refused.join(", ")}`);
        assert.deepEqual(seen.beacons, [], address);
        assert.deepEqual(seen.reports, [], address);
      } finally {
        await context.close();
      }
    }
  });

  test("the loader itself refuses those pages, should it ever be loaded there", async () => {
    const { context, seen, open } = await live(browser, site);
    try {
      const { page } = await open(LIVE + "/signin");
      // The page's policy lets it load a file of the site's own; the loader then decides for itself.
      const mounted = await page.evaluate(async () => {
        const m = await import("/analytics.js");
        return [m.mountAnalytics(), m.counted(location), m.counted({ protocol: "https:", hostname: "manualyst.com", pathname: "/privacy", search: "", hash: "" })];
      });
      assert.deepEqual(mounted, [false, false, true]);
      await settle(page);
      assert.deepEqual(seen.beacons, []);
    } finally {
      await context.close();
    }
  });

  test("an ordinary page opened with a link's key in its address is not counted either", async () => {
    const { context, seen, open } = await live(browser, site);
    try {
      const { page } = await open(`${LIVE}/privacy#k=${KEY}`);
      await settle(page);
      assert.deepEqual(seen.beacons, []);
      assert.deepEqual(seen.reports, []);
      // The same page without a key is counted, so the check above is about the key.
      const second = await context.newPage();
      await second.goto(`${LIVE}/privacy#sharing-h`, { waitUntil: "load" });
      await eventually(() => seen.reports.length === 1, "the report of the page without a key");
    } finally {
      await context.close();
    }
  });

  test("a visit that comes from a shared page does not say so: the viewer sends no referrer", async () => {
    const { context, seen, open } = await live(browser, site);
    try {
      const { page } = await open(`${LIVE}/s/${SAMPLE_ID}#k=${KEY}`);
      await settle(page);
      await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.evaluate(() => location.assign("/privacy"))]);
      await eventually(() => seen.reports.length === 1, "the report of the page after the viewer");
      assert.equal(seen.reports[0].location, LIVE + "/privacy");
      assert.equal(seen.reports[0].referrer, "");
      assert.ok(!JSON.stringify(seen).includes(SAMPLE_ID), "the shared link's id reached the analytics");
      assert.ok(!JSON.stringify(seen).includes(KEY));
    } finally {
      await context.close();
    }
  });
});

describe("on any other host", () => {
  test("the loader is there and loads nothing: a preview, a developer's machine and these tests never reach Cloudflare", async () => {
    const { context, seen, open } = await live(browser, site);
    try {
      for (const path of ["/", "/privacy", "/download/mac"]) {
        const { page } = await open(site.url + path);
        assert.equal(await page.evaluate(() => document.querySelectorAll('script[src="/analytics.js"]').length), 1, path);
        await settle(page);
        assert.equal(await page.evaluate(() => document.querySelectorAll("script[data-cf-beacon]").length), 0, path);
        await page.close();
      }
      assert.deepEqual(seen.beacons, []);
      assert.deepEqual(seen.reports, []);
      assert.deepEqual(seen.external, []);
    } finally {
      await context.close();
    }
  });
});

describe("negatives: a host missing from the download page's policy is seen", () => {
  const without = (host) => {
    const config = structuredClone(VERCEL);
    for (const entry of config.headers) {
      if (!/download\/mac/.test(entry.source)) continue;
      for (const h of entry.headers) if (h.key === "Content-Security-Policy") h.value = h.value.replace(` ${host}`, "");
    }
    return config;
  };

  test("without the script's host the beacon is refused and never asked for", async () => {
    const strict = await startSite({ config: without("https://static.cloudflareinsights.com") });
    const { context, seen, open } = await live(browser, strict);
    try {
      const { page } = await open(LIVE + "/download/mac");
      await eventually(async () => (await violations(page)).length > 0, "the refusal of the beacon's script");
      assert.ok((await violations(page)).some((v) => v.startsWith("script-src") && v.includes("static.cloudflareinsights.com")));
      assert.deepEqual(seen.beacons, []);
      assert.deepEqual(seen.reports, []);
    } finally {
      await context.close();
      await strict.stop();
    }
  });

  test("without the endpoint's host the beacon loads and its report is refused", async () => {
    const strict = await startSite({ config: without("https://cloudflareinsights.com") });
    const { context, seen, open } = await live(browser, strict);
    try {
      const { page } = await open(LIVE + "/download/mac");
      await eventually(async () => (await violations(page)).length > 0, "the refusal of the beacon's report");
      assert.ok((await violations(page)).some((v) => v.startsWith("connect-src") && v.includes("cloudflareinsights.com/cdn-cgi/rum")));
      assert.equal(seen.beacons.length, 1);
      assert.deepEqual(seen.reports, []);
    } finally {
      await context.close();
      await strict.stop();
    }
  });
});
