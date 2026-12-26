// home.test.mjs: the home page's example is real text. Each quoted line of ReadingDesk.astro stands word for word, with
// its page, in the explainer it names, and is marked in the excerpt of that page beside it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";

const clean = (s) => s.replace(/\s+/g, " ").trim();
const home = pages(join(ROOT, "dist")).find((p) => p.path === "/").root;
const explainer = clean(
  readFileSync(join(ROOT, "public", "showcase", "bee-code", "explainer.htm"), "utf8")
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;|&ldquo;|&rdquo;/g, '"'),
);

/** Whether the explainer has `quote` in quotation marks followed by the reference to `page`. */
const cited = (quote, page) => {
  const i = explainer.indexOf(`"${quote}`);
  return i !== -1 && new RegExp(`^[.,]?"?[.,]?\\s*\\(?\\s*p\\. ${page}\\b`).test(explainer.slice(i + 1 + quote.length));
};

test("each quoted line and its page are the explainer's, and the page beside it marks the same words", () => {
  const lines = home.querySelectorAll("[data-desk] [data-line]");
  assert.equal(lines.length, 3);
  for (const li of lines) {
    const page = li.getAttribute("data-line");
    const quote = /"([^"]+)"/.exec(clean(li.querySelector("p").text))[1];
    assert.ok(cited(quote, page), `not in the explainer with p. ${page}: ${quote}`);
    assert.equal(clean(home.querySelector(`[data-leaf="${page}"] mark`).text), quote);
  }
  // The check can fail: the right words with another page, and other words.
  assert.ok(!cited("This is a claim about what is possible, not what was likely in the actual evolutionary history of Apis", "30"));
  assert.ok(!cited("This is a claim about what is likely", "31"));
});

test("without JavaScript exactly one page shows, and its reference is the pressed one", () => {
  assert.equal(home.querySelectorAll("[data-leaf]:not([hidden])").length, 1);
  const on = home.querySelectorAll('[data-desk] .ref[aria-pressed="true"]');
  assert.deepEqual(on.map((b) => b.getAttribute("data-page")), [home.querySelector("[data-leaf]:not([hidden])").getAttribute("data-leaf")]);
});

test("the paper's author, address and license are named", () => {
  const t = clean(home.querySelector("[data-desk] figcaption").text);
  for (const s of ["Grzegorz Chrupała", "arXiv:2608.25779v3", "CC BY 4.0", "highlighting added"]) assert.ok(t.includes(s), s);
});
