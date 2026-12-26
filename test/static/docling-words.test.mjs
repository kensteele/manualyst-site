// docling-words.test.mjs: what the site says from 0.1.17 of Docling, of the tables and scans a Docling of December
// 2026 got wrong, and of marks and Save as CSV. The app's update text sends people to /whats-new with the words
// "what to do", so the steps must stand there, in the 0.1.17 entry and above its bullets, one part for each kind of
// Mac, each with its own address (src/components/DoclingSteps.astro). The words come from the app's
// desktop/release-notes/v0.1.17.md and its code; a reworded one has to be checked there again.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";

const all = pages(join(ROOT, "dist"));
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const clean = (s) => s.replace(/&lt;|&#x3C;/gi, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const textOf = (path, sel = "main") => clean(page(path).root.querySelector(sel).text);
const says = (text, sentences, where) => { for (const s of sentences) assert.ok(text.includes(s), `${where} does not say: ${s}`); };

describe("What's new has the steps for tables and scans", () => {
  const root = page("/whats-new").root;
  const entry = root.querySelectorAll(".log .items > li").find((e) => e.querySelector("h3").text === "Manualyst 0.1.17 for Mac");
  const steps = entry?.querySelector("#tables-and-scans");
  // The text from one part's heading to the next heading.
  const part = (id) => {
    const kids = steps.childNodes.filter((n) => n.tagName), i = kids.findIndex((n) => n.getAttribute("id") === id);
    assert.ok(i >= 0, `no part #${id}`);
    const rest = kids.slice(i + 1), end = rest.findIndex((n) => n.tagName === "H5");
    return clean((end < 0 ? rest : rest.slice(0, end)).map((n) => n.text).join(" "));
  };

  test("in the 0.1.17 entry, above its bullets, and a line under the page's heading leads there", () => {
    assert.ok(steps, "no steps in the 0.1.17 entry");
    assert.ok(entry.innerHTML.indexOf('id="tables-and-scans"') < entry.innerHTML.indexOf('class="points"'), "the steps are not above the bullets");
    const main = root.querySelector("main").innerHTML;
    assert.ok(main.indexOf("data-todo") > 0 && main.indexOf("data-todo") < main.indexOf('class="lede"'), "the line is not the first under the heading");
    assert.equal(root.querySelector("[data-todo] a").getAttribute("href"), "#tables-and-scans");
    // The way past them is a link one sees: "skip" is the class of the layout's hidden link to the content.
    const past = entry.querySelector('a[href="#new-in-0-1-17"]');
    assert.ok(past && entry.querySelector("#new-in-0-1-17") && !past.closest(".skip"), "no visible link past the steps");
  });

  test("each kind of Mac has its part, in the list of links", () => {
    assert.deepEqual(steps.querySelectorAll(".jump a").map((a) => a.getAttribute("href")), ["#steps-apple-silicon", "#steps-macos-13", "#steps-intel", "#steps-own-docling"]);
    says(part("steps-apple-silicon"), [
      'press the button that begins "Optional:" and names Docling 2.151.1. If it asks, choose Go back to Docling 2.151.1.',
      "It downloads 337 MB and took about 9 minutes on a busy Mac. No import may be running.",
      "import again the scanned PDFs that failed.",
      "Rebuild in the Library does not change that.",
      "manualyst manual list shows each document's ID.",
      "manualyst manual rebuild <ID> --reextract reads that document again.",
    ], "Apple silicon");
    says(part("steps-macos-13"), ["If yours works, do not update it.", "OCR program that adds a text layer", "reading a document again does not help."], "macOS 13");
    says(part("steps-intel"), ["Docling has no build for Intel Macs, so Setup no longer offers it.", "OCR program that adds a text layer", "check the numbers against the page."], "Intel");
    says(part("steps-own-docling"), ["Manualyst never changes it, and it can have both faults. If yours works, do not update it for now.", "On Apple silicon with macOS 14 or later", "manualyst setup fix docling installs the tested one"], "a Docling of one's own");
    for (const id of ["steps-apple-silicon", "steps-own-docling"]) says(part(id), ['If Terminal says "command not found", write ~/.local/bin/manualyst in place of manualyst.'], id);
    says(part("steps-afterwards"), ["it can lose short lines, small print and some numbers in tables."], "afterwards");
  });

  test("the Docling page and the post lead to them", () => {
    for (const path of ["/docs/docling", "/blog/release-0-1-17"]) assert.ok(page(path).root.querySelector('main a[href="/whats-new#tables-and-scans"]'), path);
  });

  test("the entry, the post and the privacy page say that ignored files stay out of a copied folder of code", () => {
    says(clean(entry.text), ["files a git project ignores stay out when you copy its folders (add such a folder again); a copied folder of code cannot start a program;"], "What's new");
    says(textOf("/blog/release-0-1-17"), ["If you added such a folder, add it again: that replaces the copy.", "A folder that the project ignores as a whole is still copied when you choose it, less what its own ignore files leave out."], "the post");
    says(textOf("/privacy"), [
      "without key files or the files that the ignore files in it and in its git project leave out (before 0.1.17, ignore files above the folder were missed).",
      "A folder that its project ignores as a whole is copied when you choose it, less what its own ignore files leave out.",
      "An ignore file that only your own git settings name is not read.",
    ], "the privacy page");
  });

  test("the entry has the release's main additions in short", () => {
    assert.deepEqual(entry.querySelectorAll(".points > li > strong").map((el) => el.text), ["The quoted words, marked.", "Check sources finds more.", "Save as CSV.", "One tested Docling.", "Fixed:"]);
  });
});

describe("the Docling page from 0.1.17", () => {
  test("which Docling, what stays, a Docling of one's own, and how scans are read", () => {
    const t = textOf("/docs/docling", "article.prose");
    says(t, [
      "From 0.1.17, Setup installs one version of Docling on an Apple silicon Mac with macOS 14 or later: the one this version of Manualyst was tested with",
      "Documents you already imported are not read again by themselves.",
      "uses it and never changes it.",
      "On an Apple silicon Mac with macOS 14 or later, manualyst setup fix docling in Terminal installs the tested one beside yours",
      "about 890 MB to download",
      "If yours works, do not update it for now: pipx upgrade docling can bring both faults.",
      "On macOS 13, and with a Docling you installed yourself, that can still be so.",
      "On macOS 14 or later, an install that fails or is stopped leaves the Docling you had.",
    ], "/docs/docling");
    assert.equal(t.split("modelscope.cn").length, 2, "the earlier OCR download is said once");
    assert.doesNotMatch(t, /press the line beside Docling|Manualyst does not look for new Docling versions|870 MB|520 MB/);
  });

  test("the 0.1.17 post says the same of macOS 13 and of a Docling of one's own; the 0.1.6 post, which named the upgrade, has a dated note", () => {
    says(textOf("/blog/release-0-1-17"), [
      "On macOS 13, and with a Docling you installed yourself, that can still be so.",
      "is never changed. If yours works, do not update it for now.",
    ], "the 0.1.17 post");
    says(textOf("/blog/release-0-1-6"), ["gets a newer one. Since then (December 25, 2026): if yours works, do not update it for now; a Docling installed or updated since December 8 can put a table's numbers in the wrong rows (what to do)."], "the 0.1.6 post");
  });

  test("the command page says what to write when Terminal does not find the command", () => {
    assert.match(textOf("/docs/cli"), /command not found.{0,80}~\/\.local\/bin\/manualyst/);
  });

  // The newest Docling is what Setup offers on macOS 13, and what it installed before 0.1.17: said there only.
  test("no page says that Setup installs the latest or newest Docling, but for macOS 13 and the past", () => {
    const problems = [];
    for (const p of all) {
      if (/^\/blog\/(?!release-0-1-17$)/.test(p.path)) continue;
      for (const el of p.root.querySelectorAll("main p, main li, main td, main dd")) {
        if (el.querySelector("p, li")) continue;
        const t = clean(el.text);
        if (/(latest|newest) Docling/i.test(t) && !/macOS 13/.test(t)) problems.push(`${p.path}: "${t.slice(0, 160)}"`);
      }
    }
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
  });

  test("a page that says scans are read says that they can fail on macOS 13", () => {
    for (const path of ["/docs/manuals", "/guides/ai-pdf-summarizer", "/guides/owners-manual", "/use-cases/pdf-data-extraction", "/use-cases/document-search", "/how-it-works"]) {
      assert.match(textOf(path), /[Oo]n macOS 13 a scanned PDF can fail to import \(Scanned pages\)\./, path);
      assert.ok(page(path).root.querySelector('main a[href="/docs/docling#scanned-pages"]'), path);
    }
  });

  test("pages that promise an Intel Mac beside Docling say that Docling needs Apple silicon", () => {
    const WORDS = {
      "/": "Docling needs an Apple silicon Mac.",
      "/how-it-works": "Docling needs an Apple silicon Mac, and on macOS 13",
      "/docs": "better PDFs, installed by default on an Apple silicon Mac;",
      "/docs/quick-start": "the setup utility installs it on an Apple silicon Mac, unless you decline.",
      "/docs/research-papers": "installed by default on an Apple silicon Mac, gives better tables",
      "/docs/docling": "It needs an Apple silicon Mac: Docling has no build for an Intel one.",
      "/docs/install-mac": "Docling, and with it a PDF's tables and figures and the text of scans, needs Apple silicon too: on an Intel Mac PDFs are read as text.",
      "/docs/limits": "They need Docling, and Docling needs an Apple silicon Mac",
      "/docs/manuals": "Yes, with Docling, which setup installs by default on an Apple silicon Mac.",
      "/compare/notebooklm": "Docling, which reads tables, figures and scans, needs an Apple silicon Mac.",
      "/compare/chatpdf": "Docling, which reads tables, figures and scans, needs Apple silicon.",
      "/guides/ai-pdf-summarizer": "Tables, figures and scanned pages need Docling, which runs on Apple silicon only.",
      "/guides/owners-manual": "A manual's tables and drawings, and a scanned manual, need Docling, which runs on Apple silicon only.",
      "/use-cases/research-papers": "It needs an Apple silicon Mac.",
      "/use-cases/patent-claims": "cuts out the drawings, on an Apple silicon Mac.",
      "/use-cases/pdf-data-extraction": "about 890 MB to download and about 2 GB of disk, and it needs an Apple silicon Mac.",
      "/use-cases/document-search": "Word, HTML, scans and the tables and figures of a PDF need Docling, which runs on Apple silicon only.",
      "/use-cases/documentation-chatbot": "which setup installs by default after asking once, on an Apple silicon Mac.",
    };
    for (const [path, words] of Object.entries(WORDS)) says(textOf(path), [words], path);
  });
});

describe("Check sources from 0.1.17", () => {
  test("marks are for quotes only, and Save as CSV is a table of an answer, with its sources", () => {
    says(textOf("/docs/check-sources", "article.prose"), [
      "Only quotes are marked, not values.",
      "The marks last until Manualyst's page is reloaded.",
      "In twenty saved answers the check found 118 of 133 quotes and values on their cited pages; before, 107.",
      "It saves a table the assistant wrote.",
      "A row with no citation of its own gets the page of a lead-in that ends in a colon",
      'a page written in an unusual way ("P14") can be missed: check Sources against the row',
    ], "/docs/check-sources");
    says(textOf("/blog/release-0-1-17"), ['a page written in an unusual way ("P14") can be missed: check Sources against the row'], "the post");
    // The code blocks' text, without the colouring's tags (the parser keeps a <pre> as it is written).
    const commands = page("/docs/cli").root.querySelectorAll("article.prose pre").map((p) => clean(p.innerHTML.replace(/<[^>]+>/g, ""))).join(" ");
    says(commands, ["manualyst chats table <chat>", "manualyst chats check <chat> --marks", "manualyst manual rebuild <id> --reextract"], "/docs/cli");
  });

  const TOO_MUCH = /\b(?:verif(?:y|ies|ied) (?:every|each|all)|checks every citation|guarantees? (?:the|an) answer)/i;
  test("no page says that Check sources verifies every citation or guarantees an answer", () => {
    const problems = all.filter((p) => TOO_MUCH.test(clean(p.root.querySelector("main")?.text ?? ""))).map((p) => p.path);
    assert.deepEqual(problems, []);
    assert.match("It checks every citation.", TOO_MUCH);
  });
});
