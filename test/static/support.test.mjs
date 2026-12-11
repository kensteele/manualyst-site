// support.test.mjs: the support mailbox and the header's account link, on the production build in dist/. The
// address (SITE.support in src/config.ts) is in the footer of every page with the site's layout, in one
// sentence on Privacy and in one line on /signin, and it is the only address scripts/check-content.mjs lets a
// build carry. The account link is in the header of every such page (in the bar, and in the phone menu), reads
// "Sign in" as built and leads to /signin; the script that turns it into "Account" looks only at the key
// public/share/session.js keeps the session under, and the three pages of the sharing service (which have no
// site header) never carry it. The browser side is test/browser/header.test.mjs.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, runNode } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";
import { SESSION_KEY } from "../../public/share/session.js";

const DIST = join(ROOT, "dist");
const SUPPORT = "support@manualyst.com";
const ALL = pages(DIST);
// The pages of the sharing service, and the owner's page (#203), use the bare layout: no site header, no site footer.
const BARE = ["/s", "/report", "/signin", "/admin"];
const SITE_PAGES = ALL.filter((p) => !BARE.includes(p.path));
const page = (path) => ALL.find((p) => p.path === path);

/** Runs scripts/check-content.mjs over a throwaway dist/ holding one text file. */
function contentCheck(text) {
  const dir = mkdtempSync(join(tmpdir(), "manualyst-site-support-"));
  try {
    mkdirSync(join(dir, "dist"));
    writeFileSync(join(dir, "dist", "page.html"), text);
    const env = { ...process.env };
    delete env.VERCEL_ENV;
    return runNode(dir, [join(ROOT, "scripts", "check-content.mjs")], env);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("the support address", () => {
  test("is the one in the site's settings", () => {
    assert.match(readFileSync(join(ROOT, "src", "config.ts"), "utf8"), new RegExp(`support: "${SUPPORT.replace(".", "\\.")}"`));
  });

  test("is a Support link in the footer of every page with the site's layout", () => {
    assert.ok(SITE_PAGES.length > 40, `only ${SITE_PAGES.length} pages`);
    for (const p of SITE_PAGES) {
      const links = p.root.querySelectorAll(`footer.site-footer a[href="mailto:${SUPPORT}"]`);
      assert.equal(links.length, 1, `${p.path}: ${links.length} support links in the footer`);
      assert.equal(links[0].text.trim(), "Support", p.path);
    }
  });

  test("is where Privacy sends a question about privacy or a request about your data", () => {
    const section = page("/privacy").root.querySelector('section[aria-labelledby="contact-h"]');
    assert.ok(section, "no section for questions and requests");
    // The whole sentence, as the other privacy sentences are pinned (test/static/share.test.mjs).
    assert.ok(section.text.replace(/\s+/g, " ").includes(`For a question about privacy, or a request about your data, write to ${SUPPORT}.`), section.text);
    assert.equal(section.querySelector("a").getAttribute("href"), `mailto:${SUPPORT}`);
  });

  test("is on /signin for someone who cannot sign in", () => {
    const line = page("/signin").root.querySelector("[data-signin-help]");
    assert.ok(line, "no help line on /signin");
    assert.equal(line.text.replace(/\s+/g, " ").trim(), `Cannot sign in? Write to ${SUPPORT}.`);
    assert.equal(line.querySelector("a").getAttribute("href"), `mailto:${SUPPORT}`);
  });

  test("is the only address the content check lets a build carry", () => {
    const ok = contentCheck(`<a href="mailto:${SUPPORT}">${SUPPORT}</a>. Write to ${SUPPORT}.`);
    assert.equal(ok.status, 0, ok.out);
    for (const other of ["someone@example.com", `x${SUPPORT}`, `${SUPPORT}.example.net`, `${SUPPORT}munity`, "support@manualyst.org"]) {
      const r = contentCheck(`<p>Write to ${other} now.</p>`);
      assert.notEqual(r.status, 0, `${other} passed the content check`);
      assert.match(r.out, /an email address/, other);
    }
  });
});

describe("the header's account link", () => {
  test("is in the bar and in the phone menu of every page with the site's layout, reads Sign in and leads to /signin", () => {
    for (const p of SITE_PAGES) {
      const header = p.root.querySelector("header.site-header");
      assert.ok(header, `${p.path}: no site header`);
      const bar = header.querySelectorAll(".tools a.account[data-account-link]");
      const menu = header.querySelectorAll("nav#site-nav a.nav-account[data-account-link]");
      assert.equal(bar.length, 1, `${p.path}: the bar`);
      assert.equal(menu.length, 1, `${p.path}: the phone menu`);
      for (const a of [...bar, ...menu]) {
        assert.equal(a.getAttribute("href"), "/signin", p.path);
        assert.equal(a.text, "Sign in", p.path);
      }
      // In the bar it sits at the right, after the theme toggle and before the download button and the menu.
      const order = header.querySelectorAll(".tools > *").map((el) => el.classList.toString());
      assert.ok(order.indexOf("account") > order.findIndex((c) => c.includes("theme")) && order.indexOf("account") < order.indexOf("actions"), `${p.path}: ${order.join(" | ")}`);
      assert.equal(p.root.querySelectorAll("[data-account-link]").length, 2, p.path);
    }
  });

  test("its script looks only at the key the session is kept under, and asks the service nothing", () => {
    const src = readFileSync(join(ROOT, "src", "layouts", "Base.astro"), "utf8");
    assert.equal(SESSION_KEY, "manualyst-session");
    assert.ok(src.includes(`sessionStorage.getItem("${SESSION_KEY}")`), "Base.astro does not read the session's key");
    const home = page("/").html;
    assert.ok(home.includes(SESSION_KEY), "the built page does not carry the script");
    // No request to draw it: the layout names neither the service nor a fetch of it.
    for (const p of SITE_PAGES.filter((x) => x.path !== "/download/mac")) assert.ok(!/api\.manualyst\.com\/v1/.test(p.html.replace(/<main[\s\S]*<\/main>/, "")), `${p.path}: the layout names the service`);
    assert.doesNotMatch(src.slice(src.indexOf("// The account link"), src.indexOf("const menu =")), /fetch\(|XMLHttpRequest|import\(/);
  });

  test("the pages of the sharing service have no site header and never read the session for it", () => {
    for (const path of BARE) {
      const p = page(path);
      assert.equal(p.root.querySelector("header.site-header"), null, path);
      assert.equal(p.root.querySelectorAll("[data-account-link]").length, 0, path);
      assert.ok(!p.html.includes(SESSION_KEY), `${path} carries the session's key inline`);
    }
  });
});
