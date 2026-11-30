// frames.test.mjs: the device-frame check catches the clipping bug the owner found on 2026-11-30 (a phone
// clip whose video did not have the frame's screen shape, so the frame cut it off). Each test serves a mutated
// copy of the home page (the HTML is rewritten on its way to the browser; dist/ is not touched) and expects
// test/lib/browser.mjs frameProblems to name the broken frame, and the unmutated page to pass.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { frameProblems, launch, openContext, startPreview } from "../lib/browser.mjs";

let server;
let browser;
before(async () => {
  server = await startPreview();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

/** Opens the home page at a width with its HTML passed through `mutate`, and runs the frame check. */
async function check(width, mutate = (html) => html) {
  const { context } = await openContext(browser, server.url, { width });
  try {
    await context.route(server.url + "/", async (route) => {
      const res = await route.fetch();
      route.fulfill({ response: res, body: mutate(await res.text()) });
    });
    const page = await context.newPage();
    await page.goto(server.url + "/", { waitUntil: "load" });
    return await frameProblems(page);
  } finally {
    await context.close();
  }
}

// As built, every clip is 804 x 1748 in a 402 x 874 screen, and the posters 600 x 1304 (0.04% off: within 1%).
test("the home page's frames pass as built", async () => {
  for (const width of [390, 1440]) {
    const r = await check(width);
    assert.deepEqual(r.problems, [], r.problems.join("\n"));
    assert.ok(r.checked >= 7, `only ${r.checked} frames checked at ${width} px`);
  }
});

test("a clip of the wrong shape in a phone frame is caught (the 2026-11-30 bug)", async () => {
  // The hero clip's sources and poster swapped for a terminal recording (1200 x 640) and its poster.
  const r = await check(390, (html) => {
    const out = html
      .replace(/\/media\/clips\/cite-(light|dark)\.(webm|mp4)\?v=[0-9a-f]+/g, "/media/term/cli-tour.mp4")
      .replace(/\/media\/clips\/cite-(light|dark)-poster\.webp\?v=[0-9a-f]+/g, "/media/term/cli-tour-poster.webp");
    assert.notEqual(out, html, "the mutation did not apply");
    return out;
  });
  const hits = r.problems.filter((p) => /phone frame cli-tour\.mp4: \/media\/term\/cli-tour\.mp4 is 1200 x 640 .*so the frame crops it/.test(p));
  assert.ok(hits.length >= 1, `the wrong clip was not reported:\n${r.problems.join("\n")}`);
  assert.ok(r.problems.some((p) => /cli-tour-poster\.webp is 1200 x 640/.test(p)), `the wrong poster was not reported:\n${r.problems.join("\n")}`);
});

test("a phone frame 3% narrower than its clip is caught, though the clip still covers the frame", async () => {
  // The other side of the same bug: the right clip, a frame of another phone's shape (390 x 874).
  const r = await check(390, (html) => html.replace("</head>", "<style>.hero-phone .device-phone > .screen { aspect-ratio: 390 / 874 !important; }</style></head>"));
  assert.ok(r.problems.length >= 4, `want the clip, its poster, both themes reported:\n${r.problems.join("\n")}`);
  assert.ok(r.problems.every((p) => /3\.1% off, so the frame crops it/.test(p)), r.problems.join("\n"));
});

test("media that does not fill its frame is caught", async () => {
  const r = await check(1440, (html) => html.replace("</head>", "<style>.hero-phone .device-phone > .screen > video { height: 90% !important; }</style></head>"));
  assert.ok(r.problems.some((p) => /phone frame cite-light\.webm: the video is .* it does not fill the frame/.test(p)), r.problems.join("\n"));
});
