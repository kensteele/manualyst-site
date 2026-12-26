// header.test.mjs: the account link of the site's header in Chrome, served the way vercel.json says. Signed
// out it reads "Sign in"; in a tab that holds a session (the one public/share/session.js keeps in
// sessionStorage) it reads "Account"; both lead to /signin. Drawing it asks the service nothing (the download page
// asks for the newest release, with or without a session, and never with its token), puts nothing
// of the session in the page, and moves nothing: the link's box and its neighbours are where they were, and
// the browser reports no layout shift. From 64em it is in the bar; below, in the phone menu with the pages.
// The pages themselves: five, Compare the third, on one row of the bar at 1024 and 1280 px and one row each in the
// phone menu, and Compare is the marked one on the index and on a comparison under it. On a phone held sideways the
// open menu scrolls by itself, so its last rows can be reached; where it fits, its boxes are what they were without that.
import { test as nodeTest, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch } from "../lib/browser.mjs";
import { startSite } from "../lib/vercel-serve.mjs";
import { eventually, standIn } from "../lib/share.mjs";
import { device, LATEST_PATH, newestRelease, UA } from "../lib/download.mjs";

const test = (name, fn) => nodeTest(name, { timeout: 90_000 }, fn);
const SESSION = { accessToken: "access-token-for-the-test", refreshToken: "refresh-token-for-the-test", expiresAt: Math.floor(Date.now() / 1000) + 3600 };
const PAGES = ["/", "/privacy", "/docs", "/download/mac"];
// The pages in the header, in the bar and in the phone menu alike (the tests' build has posts, so Blog is there).
const NAV = ["How it works", "Research", "Showcase", "Compare", "Blog", "Docs"];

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

/** A context at a window size; `stored` is put under the session's key before any script of the page runs. */
async function open(path, { width = 1440, height = 900, stored } = {}) {
  // A Mac, as the download page looks different on a phone, and a CI runner is neither.
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, userAgent: UA.mac });
  await device(context);
  if (stored !== undefined) await context.addInitScript((v) => sessionStorage.setItem("manualyst-session", v), stored);
  // Layout shifts are collected from the first frame on.
  await context.addInitScript(() => {
    window.__shift = 0;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shift += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}
  });
  // The service gets its stand-in; nothing else may leave.
  const net = await standIn(context, site.url, { api: newestRelease });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
  await page.goto(site.url + path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // The link's script is a module: it has run once the theme toggle (set by the same script) has its state.
  await page.waitForSelector("[data-theme-toggle][data-current]");
  return { context, page, net, errors };
}
/** What a page may ask the service by itself: the download page its one read, with no token, and any other nothing. */
async function onlyTheRelease(net, path) {
  if (path === "/download/mac") await eventually(() => net.calls.length > 0, "the read of the newest release");
  assert.deepEqual(net.calls.map((c) => `${c.method} ${c.path}`), path === "/download/mac" ? [`GET ${LATEST_PATH}`] : [], `${path}: what the service was asked`);
  for (const c of net.calls) assert.equal(c.headers.authorization, undefined, path);
}
const bar = (page) =>
  page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10);
    };
    const a = document.querySelector(".tools a.account");
    return { text: a.textContent, href: a.getAttribute("href"), visible: getComputedStyle(a).display !== "none", box: box(a), tools: [...document.querySelectorAll(".tools > *")].map(box), nav: box(document.querySelector("#site-nav")) };
  });

test("signed out, the bar's link reads Sign in, leads to /signin, and the service is asked nothing for it", async () => {
  for (const path of PAGES) {
    const { context, page, net, errors } = await open(path);
    try {
      const b = await bar(page);
      assert.deepEqual([b.text, b.href, b.visible], ["Sign in", "/signin", true], path);
      assert.equal(await page.isVisible("a.nav-account"), false, "the menu's copy is for phones");
      await onlyTheRelease(net, path);
      assert.deepEqual(net.external, [], path);
      assert.deepEqual(errors, [], path);
    } finally {
      await context.close();
    }
  }
  const { context, page } = await open("/");
  try {
    await page.click(".tools a.account");
    await page.waitForURL(site.url + "/signin");
  } finally {
    await context.close();
  }
});

test("in a tab that holds a session it reads Account, with nothing moved, nothing asked and nothing of the session in the page", async () => {
  for (const path of PAGES) {
    const out = await open(path);
    const before = await bar(out.page);
    await out.context.close();
    const { context, page, net, errors } = await open(path, { stored: JSON.stringify(SESSION) });
    try {
      const b = await bar(page);
      assert.deepEqual([b.text, b.href, b.visible], ["Account", "/signin", true], path);
      // The same boxes as signed out: the link's own, everything beside it in the bar, and the menu.
      assert.deepEqual(b.box, before.box, path);
      assert.deepEqual(b.tools, before.tools, path);
      assert.deepEqual(b.nav, before.nav, path);
      assert.equal(await page.evaluate(() => window.__shift), 0, `${path}: a layout shift`);
      await onlyTheRelease(net, path);
      assert.deepEqual(net.external, [], path);
      const html = await page.content();
      for (const secret of [SESSION.accessToken, SESSION.refreshToken]) assert.ok(!html.includes(secret), `${path}: the markup holds the session`);
      // Looking at the session changed nothing in it.
      assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem("manualyst-session"))), SESSION);
      assert.deepEqual(errors, [], path);
    } finally {
      await context.close();
    }
  }
});

test("a value that is not a session reads Sign in", async () => {
  for (const stored of ["{not json", "null", JSON.stringify({ accessToken: "a" }), JSON.stringify({ accessToken: "a", refreshToken: "r", expiresAt: "soon" })]) {
    const { context, page, errors } = await open("/privacy", { stored });
    try {
      assert.equal((await bar(page)).text, "Sign in", stored);
      assert.deepEqual(errors, [], stored);
    } finally {
      await context.close();
    }
  }
});

/** The bar's parts and its own edges; the right one is where its side margin starts, since a row too wide runs into that first. */
const barParts = (page) =>
  page.evaluate(() => {
    const el = document.documentElement;
    const bar = document.querySelector(".site-header .bar");
    const barBox = bar.getBoundingClientRect();
    const kids = [...document.querySelectorAll(".site-header .bar > *, .site-header .tools > *, #site-nav li")].filter((e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0);
    const items = [...document.querySelectorAll("#site-nav li")];
    return {
      labels: items.map((e) => e.textContent.trim()),
      overflow: el.scrollWidth - el.clientWidth,
      right: Math.max(...kids.map((e) => e.getBoundingClientRect().right)),
      left: Math.min(...kids.map((e) => e.getBoundingClientRect().left)),
      barRight: barBox.right - parseFloat(getComputedStyle(bar).paddingRight),
      barLeft: barBox.left,
      barHeight: barBox.height,
      wrapped: new Set(items.filter((e) => e.getBoundingClientRect().width > 0).map((e) => Math.round(e.getBoundingClientRect().top))).size,
    };
  });
const endsInBar = (m) => m.right <= m.barRight + 0.5;

test("at 1024 px, where the bar first holds the pages and the link, and at 1280 px, nothing sticks out sideways", async () => {
  // 64em is 1024 px: the narrowest window with the pages, the theme button, the account link and the download
  // button all in one row. One pixel below, the pages are in the menu again and the link with them. 1280 px is
  // past 76em, where the gaps are wide again.
  for (const [width, inBar] of [[1024, true], [1023, false], [1280, true]]) {
    for (const stored of [undefined, JSON.stringify(SESSION)]) {
      for (const path of ["/", "/docs", "/download/mac"]) {
        const { context, page } = await open(path, { width, stored });
        try {
          const m = await barParts(page);
          const where = `${width} px, ${path}, ${stored ? "signed in" : "signed out"}`;
          assert.ok(m.overflow <= 0, `${where}: the page scrolls sideways by ${m.overflow} px`);
          assert.equal((await bar(page)).visible, inBar, where);
          if (inBar) {
            // Everything in the bar is inside it, on one row.
            assert.ok(endsInBar(m) && m.left >= m.barLeft - 0.5, `${where}: the bar's parts reach from ${m.left} to ${m.right}, the bar from ${m.barLeft} to its margin at ${m.barRight}`);
            assert.deepEqual(m.labels, NAV, where);
            assert.equal(m.wrapped, 1, `${where}: the pages wrap onto ${m.wrapped} rows`);
            assert.ok(m.barHeight <= 80, `${where}: the bar is ${m.barHeight} px tall`);
          }
        } finally {
          await context.close();
        }
      }
    }
  }
});

test("one more 44 px icon does not fit in the bar at 1024 px, and the check above sees it", async () => {
  // What a build with PUBLIC_GITHUB_REPO would add (README, "Switching on GitHub links"). It runs into the bar's side
  // margin without making the page scroll, so a check against the window or the bar's outer edge would miss it.
  const { context, page } = await open("/", { width: 1024 });
  try {
    assert.ok(endsInBar(await barParts(page)), "the bar as it is");
    const width = await page.evaluate(() => {
      // A copy of the theme button: the styles are scoped, so a new element would have none of them.
      const icon = document.querySelector(".tools .theme").cloneNode(true);
      document.querySelector(".tools").prepend(icon);
      return icon.getBoundingClientRect().width;
    });
    assert.equal(width, 44);
    const m = await barParts(page);
    assert.ok(m.overflow <= 0, "the page does not scroll sideways");
    assert.equal(endsInBar(m), false, `the parts end at ${m.right}, the bar's margin starts at ${m.barRight}`);
  } finally {
    await context.close();
  }
});

test("in the phone menu every page is a row a thumb can hit, Compare among them, with no sideways scroll", async () => {
  for (const width of [320, 360, 390, 768]) {
    const { context, page } = await open("/", { width });
    try {
      await page.click("[data-menu]");
      await page.waitForSelector("#site-nav li a", { state: "visible" });
      const m = await page.evaluate(() => ({
        rows: [...document.querySelectorAll("#site-nav li a")].map((a) => ({ text: a.textContent.trim(), top: a.getBoundingClientRect().top, height: a.getBoundingClientRect().height })),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      assert.deepEqual(m.rows.map((r) => r.text), NAV, `${width}`);
      for (const r of m.rows) assert.ok(r.height >= 44, `${width}: ${r.text} is ${r.height} px tall`);
      assert.equal(new Set(m.rows.map((r) => Math.round(r.top))).size, NAV.length, `${width}: a row each`);
      assert.ok(m.overflow <= 0, `${width}: the page scrolls sideways by ${m.overflow} px`);
    } finally {
      await context.close();
    }
  }
});

/** The open phone menu: the header's box and the rows', the menu's own scroll, and the room for a focus ring. */
const openMenu = (page) =>
  page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n * 10) / 10);
    };
    const nav = document.querySelector("#site-nav");
    return {
      header: box(document.querySelector(".site-header")),
      rows: [...nav.querySelectorAll("a")].filter((a) => a.getClientRects().length).map(box),
      bar: [box(document.querySelector(".home"))[0], box(document.querySelector(".tools"))[2]],
      nav: box(nav),
      scrolls: nav.scrollHeight > nav.clientHeight,
      sideways: nav.scrollWidth - nav.clientWidth,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      window: innerHeight,
    };
  });

test("on a phone held sideways the open menu scrolls by itself, and its last rows come into the window and work", async () => {
  // The smallest phones held sideways. The header is sticky, so a menu taller than the window cannot be reached by
  // scrolling the page, and below 1024 px the menu is the only way to /signin.
  for (const [width, height] of [[568, 320], [667, 331]]) {
    const { context, page } = await open("/", { width, height });
    const where = `${width}x${height}`;
    try {
      await page.click("[data-menu]");
      await page.waitForSelector("#site-nav li a", { state: "visible" });
      const start = await openMenu(page);
      assert.ok(start.header[3] <= height, `${where}: the header with its open menu ends at ${start.header[3]}`);
      assert.ok(start.overflow <= 0 && start.sideways <= 0, `${where}: sideways scroll, the page by ${start.overflow} px, the menu by ${start.sideways} px`);
      // As a visitor does it: the pointer over the menu, and the wheel.
      await page.hover("#site-nav li a");
      await page.mouse.wheel(0, 1000);
      await page.waitForFunction(() => { const n = document.querySelector("#site-nav"); return n.scrollTop > 0 && n.scrollTop + n.clientHeight >= n.scrollHeight - 1; }, null, { timeout: 5000 }).catch(() => assert.fail(`${where}: the menu does not scroll to its end`));
      for (const row of ["a.nav-account", ".nav-cta a"]) {
        const b = await page.locator(row).boundingBox();
        assert.ok(b.y >= start.nav[1] && b.y + b.height <= height, `${where}: ${row} is at ${b.y} to ${b.y + b.height}, the window ${height} px tall`);
      }
      await page.click("a.nav-account", { timeout: 5000 });
      await page.waitForURL(site.url + "/signin");
    } finally {
      await context.close();
    }
  }
});

test("where the open menu fits, it looks as it would without a scroll of its own", async () => {
  const { context, page } = await open("/", { width: 390, height: 844 });
  try {
    await page.click("[data-menu]");
    await page.waitForSelector("#site-nav li a", { state: "visible" });
    const m = await openMenu(page);
    assert.equal(m.scrolls, false, "a scrollbar");
    assert.ok(m.overflow <= 0 && m.sideways <= 0);
    // The rows are as wide as the bar's own content, from the logo to the last button.
    for (const r of m.rows) assert.ok(r[0] === m.bar[0] && r[2] <= m.bar[1], `a row from ${r[0]} to ${r[2]}, the bar from ${m.bar[0]} to ${m.bar[1]}`);
    // A box that scrolls cuts what is drawn outside it, and a row's focus ring is: 3 px wide, 2 px off the row.
    for (const r of m.rows) assert.ok(r[0] - m.nav[0] >= 5 && m.nav[2] - r[2] >= 5, "no room for the focus ring at the sides");
    await page.addStyleTag({ content: "#site-nav { max-height: none !important; overflow: visible !important; }" });
    const free = await openMenu(page);
    assert.deepEqual([m.header, m.rows], [free.header, free.rows], "the same boxes as with no limit");
  } finally {
    await context.close();
  }
});

test("the menu's limit is for the phone menu alone, with a fallback for a browser that has no dvh", async () => {
  const { context, page } = await open("/", { width: 1024, height: 320 });
  try {
    assert.deepEqual(await page.evaluate(() => { const s = getComputedStyle(document.querySelector("#site-nav")); return [s.maxHeight, s.overflowX, s.overflowY, s.marginLeft, s.paddingLeft]; }), ["none", "visible", "visible", "0px", "0px"]);
    // Chrome has dvh, so the line before it is looked for in the CSS as it is served, where the minifier could drop it.
    const css = await page.evaluate(async () => (await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => fetch(l.href).then((r) => r.text())))).join("\n"));
    const [vh, dvh] = ["max-height:calc(100vh - 60px)", "max-height:calc(100dvh - 60px)"].map((s) => css.indexOf(s));
    assert.ok(vh >= 0 && dvh > vh, `the 100vh line at ${vh}, the 100dvh line at ${dvh}`);
  } finally {
    await context.close();
  }
});

test("Compare is marked as the current page on the index and on a comparison under it, and not on the home page", async () => {
  for (const [path, want] of [["/compare", ["Compare"]], ["/compare/chatpdf", ["Compare"]], ["/", []]]) {
    const { context, page } = await open(path);
    try {
      assert.deepEqual(await page.locator('#site-nav a[aria-current="page"]').allTextContents(), want, path);
    } finally {
      await context.close();
    }
  }
});

test("on a phone the link is in the menu with the pages, not in the bar, signed out and signed in", async () => {
  for (const width of [320, 390]) {
    for (const [stored, want] of [[undefined, "Sign in"], [JSON.stringify(SESSION), "Account"]]) {
      const { context, page, net } = await open("/", { width, stored });
      try {
        assert.equal((await bar(page)).visible, false, `${width}: the bar has no room for it`);
        assert.equal(await page.isVisible("a.nav-account"), false, "the menu is closed");
        await page.click("[data-menu]");
        await page.waitForSelector("a.nav-account", { state: "visible" });
        assert.equal(await page.textContent("a.nav-account"), want, `${width}`);
        assert.equal(await page.getAttribute("a.nav-account", "href"), "/signin");
        // A row like the pages above it: the whole width of the menu, and tall enough for a thumb.
        const row = await page.evaluate(() => {
          const r = document.querySelector("a.nav-account").getBoundingClientRect();
          const first = document.querySelector("#site-nav li a").getBoundingClientRect();
          return { height: r.height, left: r.left, firstLeft: first.left, after: r.top > first.top, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        });
        assert.ok(row.height >= 44, `${width}: ${row.height} px tall`);
        assert.equal(row.left, row.firstLeft);
        assert.ok(row.after);
        assert.ok(row.overflow <= 0, `${width}: the page scrolls sideways by ${row.overflow} px`);
        assert.equal(await page.evaluate(() => window.__shift), 0, `${width}: a layout shift`);
        assert.deepEqual(net.calls, []);
        await page.click("a.nav-account");
        await page.waitForURL(site.url + "/signin");
      } finally {
        await context.close();
      }
    }
  }
});
