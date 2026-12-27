// claude-optional.test.mjs: no paragraph of the built site says or suggests that Manualyst needs a Claude plan, Claude
// Code or an API key without naming the other choice in the same paragraph (the owner, 2026-12-26). Since 0.1.18 a model
// in LM Studio or Ollama is enough. test/lib/claude-optional.mjs has the rules; what they may pass over is listed here,
// each with its reason, and an entry that no longer matches anything fails too.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT } from "../lib/build.mjs";
import { broken, claudeOnly, paragraphs, textParagraphs } from "../lib/claude-optional.mjs";
import { pages } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const NOTE = "a dated post, kept as a record: the line at its top says that a model in LM Studio or Ollama can answer too";
const ALLOWED = [
  { where: /^\/docs\/other-apps$|^\/llms-full\.txt$/, text: /^(?:- \*\*)?Claude Code(?:'s Read tool opens one PDF|, the quick way:|, with a file:)/, why: "about Claude Code as the other app that reads a project, not as what answers in Manualyst" },
  { where: /^\/guides\/lm-studio-ollama-rag$/, text: /^Only with Claude Code(?:; search still finds the description Claude wrote of it)?$/, why: "cells of the table of extras, in the column headed With a model in LM Studio or Ollama" },
  { where: /^\/claude\/upload-limits$/, text: /^Yes\. Anthropic's upload article lists XLSX/, why: "sends the reader to Claude's own app for a workbook, which Manualyst does not import" },
  { where: /^\/blog\/notebooklm-alternatives-mac$/, text: /The built-in model needs "No cloud API key"\.$/, why: "about AnythingLLM, which needs no key" },
  { where: /^\/blog\/graphify-code-and-document-graphs$/, text: /^So Graphify still does the page loop/, why: "how a document graph is built, an extra that only Claude makes" },
  { where: /^\/blog|^\/(?:llms\.txt|rss\.xml)$/, text: /The 0\.1\.12 release reads the document graph .* and is ready for Claude Code 2\.1\.346\./, why: "the description of the 0.1.12 post: it needs macOS 13, and works with that Claude Code" },
  { where: /^\/blog\/release-0-1-12$/, text: /^Your chats run through Claude Code with only Manualyst's own skill\./, why: NOTE },
  { where: /^\/blog\/interactive-artifacts-claude-code$/, text: /^Every Manualyst chat run starts Claude Code with its built-in tools off/, why: NOTE },
];
const allowed = (x) => ALLOWED.find((a) => a.where.test(x.where) && a.text.test(x.text));

describe("Claude is a choice, not a requirement", () => {
  const found = claudeOnly(DIST);

  test("every paragraph that names Claude or a key as what the app needs names LM Studio or Ollama too", () => {
    assert.deepEqual(found.filter((x) => !allowed(x)).map((x) => `${x.where} (${x.rules}): ${x.text.slice(0, 200)}`), []);
  });

  test("every exception is still needed, has a reason, and a record's reason is true: its line stands at its top", () => {
    for (const a of ALLOWED) {
      assert.ok(a.why.length > 20, String(a.text));
      assert.ok(found.some((x) => a.where.test(x.where) && a.text.test(x.text)), `nothing matches ${a.text} any more: take it out`);
    }
    for (const slug of ["release-0-1-12", "interactive-artifacts-claude-code"]) {
      const body = pages(DIST).find((p) => p.path === `/blog/${slug}`).root.querySelector(".post-body");
      const first = body.querySelector("p");
      assert.match(first.text.replace(/\s+/g, " "), /^Since this post \(December 26, 2026\): .*0\.1\.18.*LM Studio or Ollama.*Claude is not required|^Since this post \(December 26, 2026\): Claude is not required any more\. From 0\.1\.18 on a model in LM Studio or Ollama can answer too\./, slug);
      assert.ok(first.querySelector('a[href="/guides/lm-studio-ollama-rag"]'), slug);
    }
  });

  test("the places where people decide say in words that Claude is not required", () => {
    const text = (path, sel = "main") => pages(DIST).find((p) => p.path === path).root.querySelector(sel).text.replace(/\s+/g, " ");
    for (const [path, sel] of [["/", ".hero .cta-note"], ["/", ".closing"], ["/", ".site-footer"], ["/download/mac", "[data-dl-needs]"], ["/download/mac", ".oa"], ["/docs", "article.prose"], ["/docs/install-mac", "article.prose"], ["/docs/quick-start", "article.prose"], ["/docs/limits", "article.prose"], ["/docs/claude-plan", "article.prose > p"], ["/how-it-works", ".lede"], ["/compare", "main"], ["/compare/notebooklm", "main"], ["/compare/chatpdf", "main"], ["/compare/is-notebooklm-free", "main"]]) assert.match(text(path, sel), /Claude is not required/, `${path} ${sel}`);
    for (const f of ["llms.txt", "llms-full.txt", "pricing.md"]) assert.match(readFileSync(join(DIST, f), "utf8"), /Claude is not required/, f);
  });
});

describe("the rules see what they are for", () => {
  // Sentences the site had before 26 December 2026, and the same with the choice in the same paragraph.
  const BAD = [
    "Answers need your own paid Claude plan or an Anthropic API key.",
    "Its answers run through Claude Code with your own Claude plan or an API key.",
    "Each question starts Claude Code on your computer with your own sign-in.",
    "Answers come from Claude through Claude Code, signed in with your own account.",
    "Your question and the project's profile go to Claude through Claude Code, under your own account.",
    "Claude Code has to be installed and signed in on the same Mac.",
    "How to install Manualyst on a Mac, set up Claude Code and the optional tools.",
    "In a table, an answer is written by Claude.",
    "It needs a Mac, and a paid Claude plan.",
    "Manualyst does not work without Claude Code.",
    "Manualyst cannot answer without Claude, not even with LM Studio.",
  ];
  test("a sentence that makes Claude the only way is found, and passes with the local choice beside it", () => {
    for (const s of BAD) assert.notDeepEqual(broken(s), [], s);
    for (const s of BAD.slice(0, 9)) assert.deepEqual(broken(`${s} Or a model in LM Studio or Ollama.`), [], s);
  });

  test("a question, an extra and a page about something else are left alone", () => {
    for (const s of ["Do I need Claude to use Manualyst?", "Claude describes the figures of a small document.", "This step uses your Claude plan or API key, unlike transcription.", "Transcription is a program on your Mac and needs no Claude.", "The page you choose goes to your own claude.ai account."]) assert.deepEqual(broken(s), [], s);
  });

  test("the paragraph is the reader's: a table cell, a description, an answer in the structured data and a list item of a text file each stand alone", () => {
    const html = '<html><head><meta name="description" content="Needs a Claude plan."><script type="application/ld+json">{"@graph":[{"text":"It needs an API key."}]}</script></head><body><main><p>LM Studio or Ollama.</p><table><tr><td>Runs on your own Claude plan</td><td>Ollama</td></tr></table><ul><li>It requires Claude Code.<ul><li>Ollama</li></ul></li></ul></main></body></html>';
    const hit = paragraphs({ root: parse(html) }).filter((t) => broken(t).length);
    assert.deepEqual(hit.sort(), ["It needs an API key.", "It requires Claude Code.", "Needs a Claude plan.", "Runs on your own Claude plan"].sort());
    assert.equal(textParagraphs("- It needs a Claude plan.\n- Ollama works too.").filter((t) => broken(t).length).length, 1);
  });
});
