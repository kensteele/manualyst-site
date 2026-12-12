// review-copy.test.mjs: what the site review after 0.1.11 (app issue #207) corrected, held on the production
// build. Each row is a page with a sentence that was wrong or out of date and must not come back, and the words
// that replaced it. The facts were checked against the app's code, which is another repository, so a claim that
// changes again has to be checked there first. Also here: the line on release posts older than the current
// version, the showcase cards' totals, and the command line page's lines fitting their frame.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";
import { DEFAULTS } from "../../workers/api/src/accounts.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const words = (path) => page(path).root.querySelector("main").text.replace(/\s+/g, " ");
const version = /APP_VERSION = "([\d.]+)"/.exec(readFileSync(join(ROOT, "src", "config.ts"), "utf8"))[1];

const CORRECTED = [
  // Check sources reads numbers with a unit and quotations, beside a reference, when the button is pressed.
  ["/", /Every number and quote looked up/, "Numbers with a unit, and quotes, looked up on the page they cite when you press Check sources"],
  ["/", /every number, on its page/, "A private link shows a page to someone else: encrypted on your Mac, gone after 1, 7 or 30 days."],
  ["/compare/notebooklm", /every value and every quoted passage|every number and quote/, "looks up each value with a unit and each quoted passage that has a page reference"],
  ["/docs/check-sources", /which the check does not read/, "A value that only the page's machine translation has is found there, and the report says so."],
  ["/how-it-works", /do\. Each reply shows what it would cost/, "With Show advanced options on, each reply shows what it would cost at API prices"],
  ["/how-it-works", /has not been measured on a real scan/, "It has been checked on two scanned patents of 91 and 85 pages"],
  ["/whats-new", /From 0\.1\.2 on, updates install from the app when|guest links and the manualyst command are not in the app/, "The manualyst command can be installed from Setup and Checks."],
  ["/compare/notebooklm", /no audio, video or study features|Slides, YouTube and web pages as sources/, "it makes no audio or video overviews and has no study features"],
  ["/compare/notebooklm", /From the source today; a public/, "gives Claude Code, Claude Desktop or another MCP client read-only tools for a project"],
  ["/compare/notebooklm", /The Mac app is a free download\./, "The Mac app is a free download for a free Manualyst account."],
  ["/blog/manualyst-vs-gemini-notebook", /no audio or video, no phone app/, "update: from 0.1.4 it imports recordings and YouTube links"],
  ["/blog/recordings-cited-transcripts", null, "Updated: from 0.1.5 a recording may run up to 9 hours 45 minutes"],
  ["/blog/docling-mlx-whisper", null, "Update: from 0.1.4 Manualyst also transcribes recordings, with mlx-whisper run directly"],
  ["/docs/install-mac", /Download 0\.1\.1 instead|docs\/install-macos\.md/, "Download the newest version instead."],
  ["/signin", /Sharing a page through a private link needs an account/, "One free account for downloading Manualyst, updating it and sharing a page through a private link. Sharing also waits for approval."],
  ["/docs", /user parts of the app's README|research papers or patents\)/, "research papers, patents, recordings or legal papers"],
  ["/docs/share-link", /Share links were tested against stand-ins/, "It is called Offer Publish to claude.ai, in the project's settings, and shows only with Show advanced options on."],
  ["/docs/share-link", null, "A page can be up to 3 MB, and an account can make 100 links a day."],
  ["/docs/recordings", /Apple silicon and macOS 14 or later only/, "Transcribing needs Apple silicon and macOS 14 or later; importing captions does not."],
  ["/showcase", null, "recorded on 30 November 2026"],
  // Google's pages, read again on 12 December 2026: FedRAMP High holds only inside Gemini for Government, comics are new.
  ["/compare/notebooklm", /HIPAA and FedRAMP High coverage|HIPAA covered and FedRAMP High authorized/, "as FedRAMP High authorized when used through Gemini for Government"],
  ["/compare/notebooklm", null, "Google lists the standalone edition among services that \"aren't authorized for FedRAMP High or IL4\"."],
  ["/compare/notebooklm", null, "interactive sites and, since December, comics"],
  ["/compare/notebooklm", /"hides sources and artifacts"\./, "though Google says viewers may still find ways to reach them"],
];

describe("what the review corrected (#207)", () => {
  for (const [path, gone, now] of CORRECTED) {
    test(`${path}: ${now.slice(0, 60)}`, () => {
      const t = words(path);
      if (gone) assert.doesNotMatch(t, gone);
      assert.ok(t.includes(now), `${path} does not say: ${now}`);
    });
  }

  test("the comparison names one day for its reading of Google's pages, and llms.txt the same one", () => {
    const iso = /sourced comparison, checked (\d{4}-\d{2}-\d{2})/.exec(readFileSync(join(DIST, "llms.txt"), "utf8"))[1];
    assert.ok(iso >= "2026-12-12", iso);
    const day = new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    const p = page("/compare/notebooklm");
    assert.ok(p.root.querySelector('meta[name="description"]').getAttribute("content").endsWith(`Checked ${day}.`));
    for (const s of [`Checked against Google's own pages on ${day}.`, `Gemini Notebook as of ${day}, Manualyst as of version ${version}.`, `All read on ${day}.`]) assert.ok(words("/compare/notebooklm").includes(s), s);
  });

  test("every source the comparison lists is cited, and every number it cites is listed", () => {
    const main = page("/compare/notebooklm").root.querySelector("main");
    const listed = main.querySelectorAll(".sources li").map((li) => li.id);
    const cited = new Set(main.querySelectorAll('a[href^="#src-"]').map((a) => a.getAttribute("href").slice(1)));
    assert.deepEqual([...cited].sort(), [...listed].sort());
    for (const a of main.querySelectorAll('a[href^="#src-"]')) assert.equal(Number(a.text), listed.indexOf(a.getAttribute("href").slice(1)) + 1);
  });

  test("the share link's limits are the service's own", () => {
    assert.deepEqual([DEFAULTS.maxShareBytes, DEFAULTS.sharesPerDay], [3 * 1024 * 1024, 100]);
  });
});

describe("release posts", () => {
  const NOTE = "This is an older release. To update from 0.1.10 or earlier, download the newest version once from the download page.";
  const current = `release-${version.replaceAll(".", "-")}`;
  const posts = readdirSync(join(ROOT, "src", "content", "blog")).map((f) => f.replace(/\.md$/, ""));

  test("every one older than the current version says how to update now; the current one and other posts do not", () => {
    const older = posts.filter((id) => id.startsWith("release-") && id !== current);
    assert.ok(older.includes("release-0-1-9") && older.includes("release-0-1-10"), "0.1.9 and 0.1.10 both count as older than 0.1.11");
    let seen = 0;
    for (const id of posts) {
      const p = all.find((x) => x.path === `/blog/${id}`);
      if (!p) continue; // a draft
      const note = p.root.querySelector("[data-older-release]")?.text.replace(/\s+/g, " ").trim();
      assert.equal(note, older.includes(id) ? NOTE : undefined, id);
      seen++;
    }
    assert.ok(seen > older.length);
  });
});

describe("layout defects", () => {
  test("neighbouring source numbers in the comparison's prose are told apart, and the table says it scrolls", () => {
    const main = page("/compare/notebooklm").root.querySelector("main");
    assert.doesNotMatch(main.querySelector(".more").innerHTML, /<\/sup><sup[^>]*><a/);
    assert.match(main.querySelector(".more").text, /is set up\.18\s+The other side/);
    assert.ok(main.querySelector(".swipe").text.includes("Swipe the table sideways"));
  });

  test("the showcase cards' time and cost are both the total of every run", () => {
    const dir = join(ROOT, "src", "content", "papers");
    const papers = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
    const cards = page("/showcase").root.querySelectorAll(".paper-card");
    assert.ok(cards.length >= 6);
    for (const card of cards) {
      const slug = card.querySelector("a").getAttribute("href").split("/").pop();
      const runs = papers.find((p) => p.slug === slug).runs;
      const sum = (k) => runs.reduce((s, r) => s + (r[k] ?? 0), 0);
      assert.ok(card.querySelector(".paper-meta").text.includes(`${Math.round(sum("seconds") / 60)} min · $${sum("usd").toFixed(2)} in all`), slug);
    }
  });

  test("no command on the command line page is too wide for its frame", () => {
    // 754 px at 1440 px wide held about 85 characters when this was measured.
    // The parser keeps a pre's markup as text, so the highlighter's tags come off here.
    const lines = page("/docs/cli").root.querySelectorAll("pre").flatMap((p) => p.innerHTML.replace(/<[^>]+>/g, "").replace(/&[#\w]+;/g, "x").split("\n"));
    assert.ok(lines.length > 20);
    for (const line of lines) assert.ok(line.length <= 80, `${line.length} characters: ${line}`);
  });

  test("llms.txt and the footer list the docs pages", () => {
    const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
    for (const path of ["/whats-new", "/docs/quick-start", "/docs/phone", "/docs/cli"]) assert.ok(llms.includes(`https://manualyst.com${path})`), path);
    assert.ok(page("/").root.querySelector('footer a[href="/docs/docling"]'));
  });
});
