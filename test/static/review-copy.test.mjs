// review-copy.test.mjs: what the site review after 0.1.11 (app issue #207) corrected, held on the production
// build. Each row is a page with a sentence that was wrong or out of date and must not come back, and the words
// that replaced it. The facts were checked against the app's code, which is another repository, so a claim that
// changes again has to be checked there first. Also here: the line on release posts older than the current
// version, the showcase cards' totals, the command line page's lines fitting their frame, the docs pages for what
// had none, What's new in bullets with nothing left without a source, and the sharing picture without a highlight.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/build.mjs";
import { readPng } from "../lib/png.mjs";
import { cmp } from "../lib/version.mjs";
import { pages } from "../lib/site.mjs";
import { DEFAULTS } from "../../workers/api/src/accounts.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path) ?? assert.fail(`no page ${path}`);
const words = (path) => page(path).root.querySelector("main").text.replace(/\s+/g, " ");
// The lines of the command line page's blocks. The parser keeps a pre's markup as text, so the highlighter's tags
// come off here, and an escaped character counts as one.
const commands = () => page("/docs/cli").root.querySelectorAll("pre").flatMap((p) => p.innerHTML.replace(/<[^>]+>/g, "").replace(/&[#\w]+;/g, "x").split("\n"));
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
  // The app makes guides and explainers, and a quiz when asked: "no study features" was wrong (12 December 2026).
  ["/compare/notebooklm", /no audio, video or study features|Slides, YouTube and web pages as sources|has no study features/, "it makes no audio or video overviews; study aids such as a quiz are pages you ask for, not built-in tools."],
  ["/compare/notebooklm", /From the source today; a public/, "gives Claude Code, Claude Desktop or another MCP client read-only tools for a project"],
  ["/compare/notebooklm", /free download for a free Manualyst account/, "The app is a free download, with no account."],
  // The app makes its own phone link from 0.1.15, so it is not from the source alone (found with 0.1.16).
  ["/", /that is not in the downloadable app yet/, "from 0.1.15 the Mac app can make a key-protected link to itself for your own phone."],
  ["/compare/notebooklm", /From the source, also a private, key-protected link/, "From 0.1.15, also a key-protected link to the whole app for your own phone."],
  ["/use-cases/documentation-chatbot", /not in the downloadable app yet|can print a guest link/, "No. From 0.1.15 the Mac app can make a key-protected link to itself for your own phone"],
  // The doctor's report, which people paste into issues.
  ["/docs/cli", null, "manualyst doctor --names says which project or document each note is about. In 0.1.15 and earlier the report itself has those names, so read it before you share it."],
  ["/blog/recordings-cited-transcripts", null, "Since this post: from 0.1.5 a recording may run up to 9 hours 45 minutes"],
  ["/blog/docling-mlx-whisper", null, "Update: from 0.1.4 Manualyst also transcribes recordings, with mlx-whisper run directly"],
  ["/docs/install-mac", /Download 0\.1\.1 instead|docs\/install-macos\.md/, "Download the newest version instead."],
  ["/docs/install-mac", /The page asks you to sign in|a download needs no approval|Downloading it and getting its updates need/, "a Processor is Intel.) No account is needed. Open the .dmg"],
  ["/signin", /Sharing a page through a private link needs an account|for downloading Manualyst|One free account for updating Manualyst/, "A free account for sharing a page through a private link, once it is approved. A copy of the app at 0.1.11 to 0.1.15 also updates through it; from 0.1.16 updates need no account."],
  ["/docs", /user parts of the app's README|research papers or patents\)/, "research papers, patents, recordings or legal papers"],
  ["/docs/share-link", /Share links were tested against stand-ins|The project's Publish setting turned on/, "In 0.1.11 and 0.1.12 it refused unless that setting was on."],
  ["/docs/share-link", null, "A page can be up to 3 MB, and an account can make 100 links a day."],
  ["/docs/recordings", /Apple silicon and macOS 14 or later only/, "Transcribing needs Apple silicon and macOS 14 or later; importing captions does not."],
  ["/showcase", null, "recorded on 30 November 2026"],
  // Google's pages, read again on 12 December 2026: FedRAMP High holds only inside Gemini for Government, comics are new.
  ["/compare/notebooklm", /HIPAA and FedRAMP High coverage|HIPAA covered and FedRAMP High authorized/, "as FedRAMP High authorized when used through Gemini for Government"],
  // Read again on 12 December 2026 for the reframe: Google's own name for the edition, and no "since" to go stale.
  ["/compare/notebooklm", /the standalone edition/, "it lists Standalone Gemini Notebook Enterprise among services that \"aren't authorized for FedRAMP High or IL4\"."],
  ["/compare/notebooklm", /since December, comics/, "also interactive sites and comics."],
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
    // The footnote's number is Anthropic's page's place in the list, which moves when sources come and go.
    const terms = main.querySelectorAll(".sources li").findIndex((li) => li.id === "src-a-terms") + 1;
    assert.ok(terms > 0);
    assert.match(main.querySelector(".more").text, new RegExp(`is set up\\.${terms}\\s+The other side`));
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
    const lines = commands();
    assert.ok(lines.length > 50);
    for (const line of lines) assert.ok(line.length <= 80, `${line.length} characters: ${line}`);
  });

  test("every docs page is in the docs' navigation, the docs index, the footer and llms.txt", () => {
    const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
    assert.ok(llms.includes("https://manualyst.com/whats-new)"));
    // Read from the sources, so a new page that is not linked fails here by itself.
    const docs = readdirSync(join(ROOT, "src", "pages", "docs")).map((f) => f.replace(/\.md$/, "")).filter((f) => f !== "index").map((f) => `/docs/${f}`);
    assert.ok(docs.length >= 11);
    for (const path of docs) {
      assert.ok(page(path).root.querySelector(`nav.docs-nav a[href="${path}"][aria-current="page"]`), `${path} in the docs' navigation`);
      assert.ok(page("/docs").root.querySelector(`article.prose a[href="${path}"]`), `${path} in the docs index`);
      assert.ok(page("/").root.querySelector(`footer a[href="${path}"]`), `${path} in the footer`);
      assert.ok(llms.includes(`https://manualyst.com${path})`), `${path} in llms.txt`);
    }
  });
});

// Each sentence was checked against the app's code at 0.1.11: the names of buttons and settings in its page, the
// limits and rates in the files that hold them. One that changes there has to be changed here.
describe("docs for what had none (#207, item 29)", () => {
  const SAYS = {
    "/docs/document-graphs": [
      // What it needs, and the names on the way.
      "On an Apple silicon Mac with macOS 14 or later, open Setup and Checks..., find Document and code graphs (optional) and click its Install graphify button: about 27 MB to download",
      "None of this needs Show advanced options.",
      "Settings for the project in the top bar, then Build graph",
      "Build a document graph of new documents",
      "Map of the documents is a button in the top bar",
      // The one paid run that does not ask, and both switches that stop it.
      "importing a small document builds its graph without asking first. Small means at most 40 pages and 120,000 characters of text.",
      "Turning off Describe, translate and name speakers stops them too.",
      // What leaves, what it costs, what it is not.
      "The text of each page a build reads goes to Claude, under your own account, each page in a run of its own.",
      "about $0.058 a page at API prices on Opus 5.5 and about $0.037 on Sonnet 5.5",
      "that does not prove the relation",
    ],
    "/docs/legal": [
      "it gives no legal advice",
      "Legal: court papers, contracts, law",
      "names and numbers in it are not masked",
      "The kind adds no Claude run of its own.",
      // The runs that start by themselves, and both switches that stop them.
      "For a small document Claude also describes figures, translates pages that are not in English, names a recording's speakers and, with graphify installed, reads each page for the document graph, without asking. Two switches in the project's settings turn this off: Describe, translate and name speakers and Build a document graph of new documents.",
      "the figure descriptions, translations, speaker names and document graph of a small document use your Claude plan or API key. A large document waits for your go.",
      "The change applies to new chats; questions already drafted stay as they are.",
      "The assistant is told not to predict a ruling",
      "The app reads only a server entry named cafamcode, with a fixed list of tools",
      "These are instructions to a model, not a guarantee.",
      "Do not take a deadline from it",
      "Check anything you file against the official sources first.",
      "Manualyst ships no such server and no legal texts, and nothing in the app sets one up.",
      "Use legal sources",
    ],
    "/docs/other-apps": [
      "Show advanced options turned on, in the project menu",
      "Click Show the setup.",
      "Copy the config",
      "Copy the commands",
      "Six tools, all read only",
      "the law-reading tools when a developer has set up legal sources and the project uses them",
      "Not the project's profile and not its maintenance log.",
      "Leaving out the profile is a rule of these tools, not a wall.",
      "Manualyst starts no Claude run for it.",
      "Remove every server the first setup added: manuals, and docgraph and cafamcode if they are there",
      "The setup the Mac app shows, and Claude Desktop, have not been tried by hand yet.",
    ],
  };
  for (const [path, sentences] of Object.entries(SAYS)) {
    test(`${path} says what it needs, what leaves the Mac, what it costs and its limits`, () => {
      const t = words(path);
      for (const s of sentences) assert.ok(t.includes(s), `${path} does not say: ${s}`);
      const heads = page(path).root.querySelectorAll("article.prose h2").map((h) => h.text);
      for (const h of ["What leaves your Mac", "What it costs", "Limits"]) assert.ok(heads.includes(h), `${path} has no "${h}"`);
    });
  }

  test("llms.txt and the docs index's words say what the three are", () => {
    const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
    for (const s of ["- Document graphs (optional): with graphify installed from Setup and Checks (Apple silicon and macOS 14 or later;", "except for a small document (at most 40 pages and 120,000 characters)",
      "- Legal projects: the Legal kind keeps what a paper alleges apart from what a court ordered", "It gives no legal advice. No legal texts come with the app.", "- Use in other apps (an advanced option):"]) assert.ok(llms.includes(s), s);
    const t = words("/docs");
    for (const s of ["A legal project (from 0.1.10) keeps what a paper alleges apart from what a court ordered", "A document graph is a map of how a project's documents connect"]) assert.ok(t.includes(s), s);
  });

  test("the Legal page promises no accuracy", () => {
    assert.doesNotMatch(words("/docs/legal"), /\b(?:accurate|accuracy|guaranteed|reliable|certif)/i);
  });

  test("the command line page has the commands it left out", () => {
    const lines = commands();
    for (const c of ["account status", "account login", "account logout", "outputs share <chat> <path>", "outputs shares", "outputs unshare <id> --yes",
      "manual comments <id>", "manual graph <id> --project kitchen --dry-run", "manual graph --project kitchen --yes", "project mcp kitchen"]) {
      // "<" and ">" are escaped in the page, and one character each in commands().
      const want = `manualyst ${c}`.replace(/[<>]/g, "x");
      assert.ok(lines.some((l) => l.startsWith(want)), c);
    }
    const t = words("/docs/cli");
    for (const s of ["share and unshare exit 3 without --yes", "share exits 1 when the page may not be shared", "Without graphify a build exits 2.", "A smaller document starts at once", "To pipe it, first run login --email <address> --send"]) assert.ok(t.includes(s), s);
  });
});

describe("What's new in bullets (#207, item 33)", () => {
  const items = page("/whats-new").root.querySelectorAll(".log .items > li").map((li) => ({
    version: /^Manualyst (\d+\.\d+\.\d+) for Mac$/.exec(li.querySelector("h3").text)?.[1],
    points: li.querySelectorAll(".points > li").map((p) => p.text.replace(/\s+/g, " ").trim()),
    link: li.querySelector(".more a")?.getAttribute("href"),
  })).filter((x) => x.version);

  test("every release has three to five short bullets", () => {
    // Every release the page's source has, up to the current one (a later one is written ahead and not shown).
    const source = readFileSync(join(ROOT, "src", "pages", "whats-new.astro"), "utf8");
    const want = [...source.matchAll(/\{ version: "(\d+\.\d+\.\d+)"/g)].map((m) => m[1]).filter((v) => cmp(v, version) <= 0);
    assert.ok(want.length >= 12);
    assert.deepEqual(items.map((x) => x.version), want);
    assert.equal(items[0].version, version);
    for (const { version: v, points, link } of items) {
      assert.ok(points.length >= 3 && points.length <= 5, `${v}: ${points.length} bullets`);
      // A release without a post holds everything there is, so its bullets may be longer.
      const most = link ? 55 : 70;
      for (const p of points) assert.ok(p.split(" ").length <= most, `${v}: ${p.split(" ").length} words: ${p}`);
    }
  });

  test("a release links its post when there is one, and only then", () => {
    for (const { version: v, link } of items) {
      const post = `/blog/release-${v.replaceAll(".", "-")}`;
      assert.equal(link, all.some((p) => p.path === post) ? post : undefined, v);
    }
    for (const v of ["0.1.4", "0.1.11"]) assert.ok(items.find((x) => x.version === v).link, v);
  });

  test("a release without a post keeps what its paragraph said", () => {
    const t = words("/whats-new");
    for (const s of ["A US patent's number becomes its short name in citations.", "Patents imported before 0.1.3 keep the old reading until you remove them and import them again.", "a run that writes one may take up to 45 minutes",
      "installed only if it is signed by the same developer", "Later installs it the next time you quit", "name a language none of its documents is in", "the app connects only over https", "also stops an answer still being written", "with a Fix button where it can do the job for you"]) {
      assert.ok(t.includes(s), s);
    }
  });
});

describe("the sharing picture (#207, item 11)", () => {
  // The picture had a yellow line over the cited passage, which the app does not draw (app issue #63).
  const marked = ({ width, height, channels, data }) => {
    let n = 0;
    for (let i = 0; i < width * height * channels; i += channels) if (data[i] > 225 && data[i + 1] > 205 && data[i + 2] < 175) n++;
    return n;
  };

  test("og.png has no highlighted line, and neither does its source", () => {
    const png = readPng(readFileSync(join(DIST, "og.png")));
    assert.deepEqual([png.width, png.height], [1200, 630]);
    assert.equal(marked(png), 0);
    assert.doesNotMatch(readFileSync(join(ROOT, "scripts", "og", "og.html"), "utf8"), /<mark|mark\{|#fbe78a/);
    // The check can fail: one pixel of the old marker's color.
    assert.equal(marked({ width: 1, height: 1, channels: 3, data: [0xfb, 0xe7, 0x8a] }), 1);
  });

  test("its alt text says what it shows, and no page's alt text speaks of a highlight", () => {
    const alt = (p) => p.root.querySelectorAll('meta[property="og:image:alt"], meta[name="twitter:image:alt"]').map((m) => m.getAttribute("content"));
    assert.deepEqual([...new Set(alt(page("/")))], ["Manualyst: ask your documents, check every citation. An answer with a page reference, and the page it opens."]);
    for (const p of all) for (const t of [...alt(p), ...p.root.querySelectorAll("img[alt]").map((i) => i.getAttribute("alt"))]) assert.doesNotMatch(t, /highlight/i, p.path);
  });
});
