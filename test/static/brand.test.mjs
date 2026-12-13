// brand.test.mjs: "Manualyst" reads as the app's name (12 December 2026, after Google's AI Overview read a search
// for the name as a misspelling of "manualist" and showed the site's name as its domain). On the production build:
// the home page's title starts with the name and every other page's ends with it; the lede opens with the one
// definition (src/config.ts DEFINITION); the WebSite node has alternateName and the home page's address, as Google's
// site-names guide asks; the Organization and the app carry the same definition; "What is Manualyst?" is the home
// page's first visible question and the first in its FAQPage; llms.txt and llms-full.txt open with the definition.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { isIndexable, pages } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const graphOf = (p) => JSON.parse(p.root.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
const node = (p, type) => graphOf(p).filter((n) => n["@type"] === type);
const config = readFileSync(join(ROOT, "src", "config.ts"), "utf8");
const APP_IS = /export const APP_IS =\s*"([^"]+)"/.exec(config)?.[1] ?? assert.fail("no APP_IS in src/config.ts");
const DEFINITION = `Manualyst is ${APP_IS}.`;
const home = () => page("/");

describe("the name in the titles", () => {
  test("the home page's title starts with the name, is about 60 characters at most, and og:title says the same", () => {
    const title = home().root.querySelector("title").text;
    assert.match(title, /^Manualyst: /);
    assert.ok(title.length <= 60, `${title.length} characters: "${title}"`);
    assert.equal(home().root.querySelector('meta[property="og:title"]').getAttribute("content"), title);
  });

  test("every other page's title ends with \" | Manualyst\", and og:site_name is Manualyst everywhere", () => {
    for (const p of all) {
      assert.equal(p.root.querySelector('meta[property="og:site_name"]')?.getAttribute("content"), "Manualyst", p.path);
      if (p.path === "/") continue;
      assert.match(p.root.querySelector("title").text, / \| Manualyst$/, p.path);
    }
  });
});

describe("the one definition", () => {
  test("the home page's lede opens with it, right under the H1", () => {
    const lede = home().root.querySelector(".hero h1 + p.lede");
    assert.ok(lede, "a lede right after the hero's H1");
    assert.ok(clean(lede.text).startsWith(DEFINITION), clean(lede.text));
  });

  test("llms.txt opens with it under its title, and llms-full.txt too", () => {
    const llms = readFileSync(join(DIST, "llms.txt"), "utf8").split("\n");
    assert.equal(llms[0], "# Manualyst");
    assert.ok(llms[2].startsWith(`> ${DEFINITION}`), llms[2]);
    const full = readFileSync(join(DIST, "llms-full.txt"), "utf8").split("\n");
    assert.ok(full[2].startsWith(`> ${DEFINITION}`), full[2]);
  });
});

describe("the home page's structured data", () => {
  test("one WebSite, named Manualyst, with alternateName in order and the home page's canonical address", () => {
    const sites = node(home(), "WebSite");
    assert.equal(sites.length, 1);
    assert.equal(sites[0].name, "Manualyst");
    assert.deepEqual(sites[0].alternateName, ["Manualyst app", "Manualyst for Mac"]);
    assert.equal(sites[0].url, home().root.querySelector('link[rel="canonical"]').getAttribute("href"));
    assert.equal(sites[0].url, "https://manualyst.com/");
  });

  test("the Organization and the app describe it with the same definition", () => {
    const [org] = node(home(), "Organization");
    assert.equal(org.description, `The maker of Manualyst, ${APP_IS}.`);
    const [app] = node(home(), "SoftwareApplication");
    assert.equal(app.alternateName, "Manualyst for Mac");
    assert.ok(app.description.startsWith(DEFINITION), app.description);
  });
});

describe("What is Manualyst?", () => {
  const QUESTION = "What is Manualyst?";

  test("is the home page's first visible question, answered with the definition", () => {
    const first = home().root.querySelector(".faq div");
    assert.equal(clean(first.querySelector("dt").text), QUESTION);
    assert.ok(clean(first.querySelector("dd").text).startsWith(DEFINITION));
  });

  test("is the first question of the home page's FAQPage, with the visible answer", () => {
    const [faq] = node(home(), "FAQPage");
    const visible = clean(home().root.querySelector(".faq div dd").text);
    assert.equal(faq.mainEntity[0].name, QUESTION);
    assert.equal(clean(faq.mainEntity[0].acceptedAnswer.text), visible);
    assert.equal(faq.mainEntity.length, home().root.querySelectorAll(".faq dt").length);
  });

  test("the note on the spelling is said once, there, and on no other page", () => {
    const note = /not the word "manualist"/;
    const visible = home().root.querySelector("main").text;
    assert.equal(visible.split("manualist").length - 1, 1);
    for (const p of all.filter(isIndexable)) {
      if (p.path === "/") continue;
      assert.doesNotMatch(p.root.querySelector("main")?.text ?? "", note, p.path);
    }
  });
});
