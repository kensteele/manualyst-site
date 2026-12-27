// updates.test.mjs: what the site says of updates and the download to three kinds of reader. From 0.1.16 neither
// needs an account. A copy at 0.1.11 to 0.1.15 updates through a Manualyst account (app issue #192). One at 0.1.10
// or earlier is never offered a newer release in the app (there was no bridge release) and must be replaced by one
// download from the site. Checked on the production build in dist/: every page that speaks of updates says which
// copies need the account, each place a reader with an older copy may land says what to do, no page outside the
// blog says the current app asks GitHub, What's new has each release's entry, the phone page says what 0.1.16 does,
// and the pages for what 0.1.11 added (Share link, names for speakers, a video's comments) are built, linked
// and say that they were tested against stand-ins. The sentences come from the app's release notes
// (desktop/release-notes/v0.1.11.md) and README Status rows, so a reworded one has to be checked again.
// scripts/sync-docs.mjs is run on made-up docs: it refuses one that still says GitHub. And the build's guard:
// a production build on Vercel whose download page is not the sign-in one fails, since the text above would
// then stand over the old page.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, runNode } from "../lib/build.mjs";
import { pages } from "../lib/site.mjs";

const DIST = join(ROOT, "dist");
const all = pages(DIST);
const page = (path) => all.find((p) => p.path === path);
const textOf = (path, sel = "main") => page(path).root.querySelector(sel).text.replace(/\s+/g, " ").trim();
const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
const says = (text, sentences, where) => {
  for (const s of sentences) assert.ok(text.includes(s), `${where} does not say: ${s}`);
};
// A paragraph, list item, cell or answer, as one line of text.
const blocks = (p) => p.root.querySelectorAll("main p, main li, main td, main dd").filter((el) => !el.querySelector("p, li")).map((el) => el.text.replace(/\s+/g, " ").trim());
const OLDER = /0\.1\.10 or earlier|Older versions/;

describe("from 0.1.16 updates and the download need no account; 0.1.11 to 0.1.15 update through one", () => {
  test("the home page says so beside the download button and in its answers", () => {
    const home = textOf("/");
    says(home, [
      "The download needs no account, and from 0.1.16 neither do the app's updates.",
      "Once a day at launch, and whenever you choose Check for Updates..., the app asks Manualyst's own service for a newer version. From 0.1.16 that needs no account. Nothing is downloaded until you choose Download and Install.",
      "A copy at 0.1.11 to 0.1.15 gets its updates through a free Manualyst account: sign in with Manualyst account in the app, or download the current version once from the download page and replace the app.",
    ], "/");
    // The answer is in the FAQ's structured data too, since it is built from the same list.
    assert.ok(page("/").html.includes("How do updates work, and what if I have an older copy?"));
  });

  test("the install doc's Updates section is about the account and the service, not GitHub", () => {
    const doc = textOf("/docs/install-mac", "article.prose");
    says(doc, [
      // The app's own text (docs/install-macos.md of 0.1.16), synced by scripts/sync-docs.mjs.
      "Manualyst asks its own service (api.manualyst.com) whether a newer release is out. From 0.1.16 the request needs no account and carries nothing about you or your library.",
      "A copy at 0.1.11 to 0.1.15 asks as your Manualyst account, and asks nothing while signed out: sign in with Manualyst account",
      "or download the newest version once and replace the app. Only Share link uses a free Manualyst account from 0.1.16 on: an email address and the 6-digit code sent to it.",
      "Manualyst > Check for Updates Automatically turns the daily check off.",
      // The question of the site's own, which the sync script writes.
      "No. Downloading and running it need none, and from 0.1.16 neither does updating it. Share link does need a free Manualyst account: an email address and the 6-digit code sent to it.",
      // The site's one addition, which the sync script puts at the end of step 1.
      "a Processor is Intel.) No account is needed. Open the .dmg",
      "offers Open Download Page instead",
    ], "/docs/install-mac");
    assert.doesNotMatch(doc, /asks GitHub whether|versions to GitHub|Open Release Page|from the releases page|asks you to sign in with/);
    assert.ok(page("/docs/install-mac").root.querySelector("#updates"), "the Updates heading lost its anchor, which other pages link");
  });

  test("Privacy names the account's one use, what an older copy uses it for, and where the Mac app keeps its sign-in", () => {
    says(textOf("/privacy"), [
      "One thing needs an account with our service: sharing a page the assistant wrote through a private link.",
      "A copy of the app at 0.1.11 to 0.1.15 also asks for updates as that account.",
      "In the Mac app it is kept in the macOS keychain, or else in a file only your macOS account can read; Sign out there removes it.",
    ], "/privacy");
  });

  test("llms.txt and What's new's lede say it too", () => {
    says(llms.replace(/\s+/g, " "), [
      "from 0.1.16 the request needs no account and carries nothing about the user or the library.",
      "A copy at 0.1.11 to 0.1.15 checks only while signed in to a free Manualyst account (an email address and the 6-digit code sent to it), or is replaced by one download from the site.",
      "the key never goes to the service (it is in the link, and kept on the sharer's Mac), so the service cannot read the page.",
    ], "llms.txt");
    assert.doesNotMatch(llms, /release page/);
    says(textOf("/whats-new", ".lede"), ["download it here, with no account", "From 0.1.16 its updates need no account. A copy at 0.1.11 to 0.1.15 updates once it is signed in to a free Manualyst account; on 0.1.10 or earlier, download the newest one once and replace the app.", "such as starting Manualyst with a tunnel, work from the source"], "What's new's lede");
  });

  test("what leaves the computer names what 0.1.11 added: a shared page's encrypted copy, a video's comments, a transcript for names", () => {
    says(textOf("/how-it-works"), [
      "A YouTube link downloads that video's audio from YouTube, and its comments only when you ask for them;",
      "Share link, when you choose it for a page the assistant made: the page is encrypted on your Mac, and only the encrypted copy goes to Manualyst's service. The key stays in the link. It needs a Manualyst account, whose sign-in sends your email address and the code you were sent.",
    ], "/how-it-works");
    says(textOf("/privacy"), ["A YouTube link you import downloads that video's audio from YouTube, and its comments only when you ask for them. Working out who the speakers are sends the transcript to Claude, which may also read the project's documents for how names are spelled and, for a YouTube video, its description, chapters and tags."], "/privacy");
  });

  // From 0.1.15 a public GitHub repository is a source a project can hold: naming one says nothing of updates.
  const named = (t) => /GitHub/.test(t.replace(/GitHub repositor(?:y|ies)/g, ""));
  test("no page outside the blog says that the app's updates or the download come from GitHub, except for older copies", () => {
    const problems = [];
    for (const p of all) {
      if (p.path.startsWith("/blog")) continue;
      // What's new is a log: its entries for 0.1.1 to 0.1.10 are history. Its lede is checked above.
      if (p.path === "/whats-new") continue;
      for (const t of blocks(p)) if (named(t) && /\bupdates?\b|\bdownloads?\b|\breleases?\b/i.test(t) && !OLDER.test(t)) problems.push(`${p.path}: "${t.slice(0, 160)}"`);
    }
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
    for (const line of llms.split("\n")) if (named(line)) assert.match(line, OLDER, line.slice(0, 160));
    // The check can fail: the sentence the pages had before 0.1.11.
    const before = "The Mac app's update check asks GitHub whether a newer release is out.";
    assert.ok(named(before) && /\breleases?\b/i.test(before) && !OLDER.test(before));
  });
});

describe("the old GitHub releases are deleted: nothing links them", () => {
  test("no built page, feed or text file names the releases repository or a GitHub release page", () => {
    const problems = [];
    // The app's own releases: other projects' release pages (Docling's, say) are theirs and stay linked.
    const RELEASES = /manualyst-releases|github\.com\/kensteele\/[^"' <)]*\/releases\b|api\.github\.com/i;
    for (const p of all) if (RELEASES.test(p.html)) problems.push(`${p.path}: ${p.html.match(RELEASES)[0]}`);
    for (const f of ["llms.txt", "rss.xml", "sitemap.xml"]) if (RELEASES.test(readFileSync(join(DIST, f), "utf8"))) problems.push(f);
    assert.deepEqual(problems, [], "\n" + problems.join("\n"));
    // The check can fail: the link the release posts carried.
    assert.match('<a href="https://github.com/kensteele/some-releases/releases/tag/v0.1.9">release on GitHub</a>', RELEASES);
    // A draft is not in this build, so the source is read too: no post, draft or not, links them.
    const blog = join(ROOT, "src", "content", "blog");
    for (const f of readdirSync(blog)) assert.doesNotMatch(readFileSync(join(blog, f), "utf8"), RELEASES, f);
  });

  test("the posts that linked a release page read on without it", () => {
    for (const v of [4, 5, 6, 7, 8, 9, 10]) {
      const post = textOf(`/blog/release-0-1-${v}`);
      assert.doesNotMatch(post, /release on GitHub|both Mac builds and their checksums/, `release-0-1-${v}`);
      // What's new is in short since #207, so no post may send a reader there for every change.
      if (v > 4) assert.ok(post.includes("What's new has every release in short."), `release-0-1-${v}`);
    }
    says(textOf("/blog/recordings-cited-transcripts"), ["It shipped in the 0.1.4 release; the release post covers the rest of it."], "the recordings post");
  });

  // The blog skill is the owner's local, git-ignored file: a checkout without it (CI) skips this.
  const noSkill = !existsSync(join(ROOT, ".claude", "skills", "manualyst-blog", "SKILL.md")) && "the blog skill is a local file, absent here";
  test("the blog skill tells the next release post to link the download page, and where a release's record is", { skip: noSkill }, () => {
    const skill = (...p) => readFileSync(join(ROOT, ".claude", "skills", "manualyst-blog", ...p), "utf8");
    for (const f of [["SKILL.md"], ["references", "post-kinds.md"], ["references", "sources.md"]]) assert.doesNotMatch(skill(...f), /manualyst-releases|gh release view|github\.com\/[^ `)]*\/releases|public releases repository/, f.join("/"));
    assert.match(skill("references", "post-kinds.md"), /Link `\/download\/mac`, `\/whats-new` and the docs page of each feature\. There is no release page to link/);
    assert.match(skill("references", "sources.md"), /From 0\.1\.11 a release is not on GitHub/);
    assert.match(skill("SKILL.md"), /for a release, `\/download\/mac`: no release is on GitHub from 0\.1\.11/);
  });

  test("every ledger that cites a deleted release record says that it can no longer be opened", () => {
    const dir = join(ROOT, "content", "sources");
    const citing = readdirSync(dir).filter((f) => /releases v0\.1\.\d+/.test(readFileSync(join(dir, f), "utf8")));
    assert.deepEqual(citing.sort(), ["recordings-cited-transcripts.md", ...[10, 4, 5, 6, 7, 8, 9].map((v) => `release-0-1-${v}.md`)].sort());
    for (const f of citing) assert.match(readFileSync(join(dir, f), "utf8"), /^Later note \(after 0\.1\.11\): the release record cited below as "releases v0\.1\.\d+" was on the public GitHub releases repository, which was deleted .* can no longer be opened\./m, f);
  });
});

describe("a copy at 0.1.10 or earlier is told what to do, wherever its owner may land", () => {
  const WHERE = {
    "/": "A copy at 0.1.10 or earlier cannot find a newer version, since it looks for updates where they are no longer published: download the current one once from the download page and replace the app. Your library and chats are kept, since they are not inside the app.",
    "/download/mac": "Already have Manualyst? From 0.1.16 it updates from the app, with no account. A copy at 0.1.11 to 0.1.15 updates through a Manualyst account, or download the newest one here once and replace the app in Applications. A copy at 0.1.10 or earlier cannot find a newer version: download it here once. Your library and chats are kept.",
    "/docs/install-mac": "A Manualyst at 0.1.10 or earlier looks for updates where they are no longer published, so it finds no newer version: download the newest one once from the download page and replace the app.",
    "/how-it-works": "On 0.1.10 or earlier the app asks GitHub instead, with nothing about you, and finds no newer version: download the current one once and replace the app.",
    "/privacy": "Older versions of the app ask GitHub instead, with nothing about you.",
    "/whats-new": "On 0.1.15 or earlier? A copy at 0.1.11 to 0.1.15 gets this update once it is signed in to a Manualyst account; or download 0.1.16 once from the site, with no account, and replace the app. A copy at 0.1.10 or earlier cannot find it: download it once. From 0.1.16 on, updates need no account.",
  };
  for (const [path, sentence] of Object.entries(WHERE)) {
    test(`${path} says it`, () => says(textOf(path), [sentence], path));
  }

  test("llms.txt and the newest release post say it, and the download page's line holds no link to a file", () => {
    says(llms, ["A copy at 0.1.10 or earlier asks GitHub and finds no newer version: download the current one once from the site and replace the app."], "llms.txt");
    says(textOf("/blog/release-0-1-11"), ["The session is kept in the macOS keychain, or else in a file only your macOS account can read.","If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.11 once from the download page and replace the app.", "no bridge release"], "the release post");
    const line = page("/download/mac").root.querySelector("[data-dl-older]");
    assert.deepEqual(line.querySelectorAll("a").length, 0);
  });
});

describe("What's new has 0.1.19 first, then 0.1.18, 0.1.17 (test/static/docling-words.test.mjs), 0.1.16, 0.1.15, 0.1.14, 0.1.13, 0.1.12 and 0.1.11, from the app's release notes", () => {
  const entries = page("/whats-new").root.querySelectorAll(".log .items > li");
  const entry = entries.find((e) => e.querySelector("h3").text === "Manualyst 0.1.11 for Mac");

  test("0.1.19: who answers, Claude Code off, crawls, the advisor's box, the fixes and what to update by hand; three to five bullets, none over 55 words", () => {
    assert.equal(entries[0].querySelector("h3").text, "Manualyst 0.1.19 for Mac");
    const points = entries[0].querySelectorAll(".points > li").map((el) => el.text.replace(/\s+/g, " ").trim());
    assert.ok(points.length >= 3 && points.length <= 5, `${points.length} bullets`);
    for (const p of points) assert.ok(p.split(" ").length <= 55, `${p.split(" ").length} words: ${p}`);
    says(points.join(" "), [
      "Your choice is the default for every project that did not choose for itself.",
      "An exported ANTHROPIC_API_KEY is no longer passed on to Claude Code.",
      "Choose Never use it in Settings, and Manualyst does not start it for anything.",
      "If you set up 0.1.18 with a local model and without a signed-in Claude Code, it is off now, and Settings turns it on.",
      "Crawl anyway... goes on for that one crawl, at your own risk.",
      "A site on your own Mac or network needs such a yes too, given at the Mac and not over the phone link.",
      'If you relied on "Default" for it, tick Advisor once in each project',
      "If you installed Crawl4AI, update it in Setup and Checks: updating Manualyst does not do that",
    ], "the 0.1.19 entry");
    // Its title names who answers first, as its text does; the picture has the same words.
    const post = page("/blog/release-0-1-19").root, meta = (k) => post.querySelector(`meta[${k}]`)?.getAttribute("content");
    assert.equal(post.querySelector("h1").text.trim(), "0.1.19: choose who answers, and follow a crawl");
    assert.equal(meta('property="og:image:alt"'), "0.1.19: choose who answers, and follow a crawl");
    assert.ok(meta('name="description"').length < 155, `the description has ${meta('name="description"').length} characters`);
    // The post has what the entry has no room for.
    says(textOf("/blog/release-0-1-19"), ["That may not get further either. It solves no captcha and signs in nowhere.", "If your default cannot answer, Manualyst says so and asks nobody else.",
      "Load that page again. Otherwise it may refuse a question: \"This page is from before the update. Load it again, then ask.\""], "the 0.1.19 post");
    // robots.txt: no page says that it is always followed.
    says(textOf("/docs/limits"), ["From 0.1.19, when it refuses, you can choose to go on for that one crawl, at your own risk"], "/docs/limits");
    says(textOf("/use-cases/documentation-chatbot"), ["Manualyst follows robots.txt, the file in which a site says what programs may read, so the crawl stops."], "the use case");
    for (const path of ["/docs/limits", "/use-cases/documentation-chatbot", "/docs"]) assert.doesNotMatch(textOf(path), /robots\.txt is honored|honors the site's/, path);
    // Closing a shared page's notice: a one-view link has no second view to bring it back.
    says(textOf("/docs/share-link"), ["A link for only the first view has been used by then, so loading it again shows that the page is gone."], "/docs/share-link");
  });

  test("0.1.19: a key that only the shell sets: what the app says when it is chosen, and how far it was tried", () => {
    for (const path of ["/blog/release-0-1-19", "/docs/claude-plan"]) {
      says(textOf(path), ['the app says: "Quit Manualyst and open it again to use this key."'], path);
      assert.match(textOf(path), /We tried (?:it|this) with zsh and a made-up key, so no question has gone to a service with it yet\./, path);
    }
  });

  test("0.1.18: a model in LM Studio or Ollama, what was not read, model names, the fixes; no bullet over 55 words", () => {
    assert.equal(entries[1].querySelector("h3").text, "Manualyst 0.1.18 for Mac");
    const points = entries[1].querySelectorAll(".points > li").map((el) => el.text.replace(/\s+/g, " ").trim());
    assert.ok(points.length >= 3 && points.length <= 5, `${points.length} bullets`);
    for (const p of points) assert.ok(p.split(" ").length <= 55, `${p.split(" ").length} words: ${p}`);
    says(points.join(" "), [
      "Web lookup, interactive pages, charts and figures stay with Claude Code.",
      "If you use LM Link, LM Studio may pass a question on to your linked computer.",
      'A citation that still has no page behind it says "not read" and is not a link.',
    ], "the 0.1.18 entry");
    // Your own API keys: no run on a real key was made, and each place that offers them says so.
    for (const path of ["/whats-new", "/docs/claude-plan", "/docs/limits", "/privacy", "/how-it-works"]) assert.match(textOf(path), /not yet tried by us on a live account/, path);
    assert.match(readFileSync(join(DIST, "pricing.md"), "utf8"), /not yet tried by us on a live account/);
    assert.match(llms, /not yet tried by us on a live account/);
  });

  test("0.1.16: no account for downloads and updates, the phone link once it works, zips in the menu, no guest links; the phone page and llms.txt say the same", () => {
    assert.equal(entries[3].querySelector("h3").text, "Manualyst 0.1.16 for Mac");
    assert.deepEqual(entries[3].querySelectorAll(".points > li > strong").map((el) => el.text), [
      "Download and update without an account.",
      "The phone link is shown once it works.",
      "Zip files in Import Documents.",
      "Guest links are gone.",
      "On 0.1.15 or earlier?",
    ]);
    says(entries[3].text.replace(/\s+/g, " "), [
      "the daily update check sends nothing about you or your library. A Manualyst account is now only for Share link.",
      "The app now waits, says so, and shows the link once the address answers.",
      "A zip opens the same preview as a dropped one.",
    ], "the 0.1.16 entry");
    // The log keeps what was true on its day, and says what is gone.
    says(textOf("/whats-new"), ["The tunnel prints a second link for someone who should read and ask but not change anything. Removed in 0.1.16."], "What's new");
    // The page's words for the dialog, the check and Cloudflare's limit, read in the app's public/index.html,
    // lib/phonelink.mjs and lib/tunnel.mjs; the source's own tunnel prints its link at once (server/server.mjs).
    const phone = textOf("/docs/phone", "article.prose");
    says(phone, [
      // The button's condition (lib/phonelink.mjs `available`, phoneView) and where to meet it: the menu's item
      // (desktop/lib/menus.mjs), the screen's section (desktop/setup/index.html), the button's own words (setup/checks.mjs).
      "The button is there once cloudflared, a free program of Cloudflare's, is installed. To install it, choose Manualyst > Setup and Checks... and, under Optional, press Download cloudflared (about 20 MB). Press Phone link in the top bar.",
      "From 0.1.16 the dialog says so until it has, and you can close it and go on: Manualyst tells you when the link is ready.",
      "The link is shown once its address has answered a check from your Mac (in 0.1.15, at once).",
      "says that this computer could not check it.",
      "We cannot promise a time.",
      "From 0.1.16 the phone button shows the link once its address answers a check made from your Mac, without the key. (0.1.15 showed it at once, and a phone that opened it early found nothing.)",
      "When it refuses, wait a minute, then try again; from 0.1.16 Manualyst says that this is the reason.",
      "This starts the server with a link and prints it at once, so a new address may not answer for the first minutes.",
      "it comes back with the same key and a new address.",
      "This link is for you alone, and there is no second one for another person.",
    ], "the phone page");
    // No number for Cloudflare's delay: one measurement on one day would read as a promise.
    assert.doesNotMatch(phone, /can take a minute to work|\b\d+ minutes\b|guest revoke/);
    // Two releases later the pages that describe the app no longer name guest links; the log above keeps them.
    for (const path of ["/docs/phone", "/use-cases/documentation-chatbot", "/privacy", "/how-it-works", "/"]) assert.doesNotMatch(textOf(path), /guest link/i, path);
    const facts = llms.replace(/\s+/g, " ");
    says(facts, ["From 0.1.16 the link is shown once its address answers, which can take Cloudflare several minutes.", "links for other people to ask your library (Share link shares one page)"], "llms.txt");
    assert.doesNotMatch(facts, /guest link/i);
    // The use case's question, in the page and in its FAQPage.
    const answer = "No. Manualyst answers for the person at the Mac, through that person's own model in LM Studio or Ollama, or Claude plan.";
    says(textOf("/use-cases/documentation-chatbot"), [answer], "the use case");
    const faq = JSON.parse(page("/use-cases/documentation-chatbot").root.querySelector('script[type="application/ld+json"]').textContent)["@graph"].find((n) => n["@type"] === "FAQPage");
    assert.ok(faq.mainEntity.find((q) => q.name === "Can other people ask my documentation chatbot?").acceptedAnswer.text.includes(answer));
  });

  test("0.1.15: code repositories, folders, the phone link and website graphs; its post, the docs, Privacy and llms.txt say the same", () => {
    assert.equal(entries[4].querySelector("h3").text, "Manualyst 0.1.15 for Mac");
    says(entries[4].text.replace(/\s+/g, " "), [
      "Chat with a code repository.",
      "Answers cite the file and its lines. Manualyst asks before it turns local tools on.",
      "Import a whole folder.",
      "what is skipped and why, before anything is added.",
      "It is off until you press it, and needs cloudflared.",
      "the chat can list, sort and compare them.",
      "The 0.1.15 release post has the rest.",
    ], "the 0.1.15 entry");
    says(textOf("/blog/release-0-1-15"), [
      "Private repositories and other hosts are not supported.",
      "The app sends nothing.",
      "Over 500 files or 2 GB, it asks first.",
      "having Claude read the pages again is a paid build",
      "If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.15 once from the download page and replace the app.",
    ], "the 0.1.15 post");
    says(textOf("/docs/phone", "article.prose"), [
      "It is off until you press its button",
      "goes through Cloudflare",
      "The link closes after 12 hours, when you press Turn off, or when you quit the app.",
    ], "the phone page");
    says(textOf("/docs", "article.prose"), ["A code repository project (from 0.1.15) holds a public GitHub repository"], "the docs index");
    says(textOf("/docs/document-graphs", "article.prose"), ["A website project's graph made before 0.1.15 stays as it was until the project changes"], "the graphs page");
    says(textOf("/docs/limits", "article.prose"), ["Public GitHub repositories or a folder on this Mac; no private repositories and no other hosts"], "the limits page");
    says(textOf("/privacy"), ["The phone link is off until you turn it on.", "When you add a public GitHub repository, the app copies it from there to your computer"], "Privacy");
    for (const s of ["- Code (from 0.1.15):", "- Folders (from 0.1.15):", "- Phone link (from 0.1.15):"]) assert.ok(llms.includes(s), s);
    // What the project menu held is in the top bar now; only the old place of the Map and the menu's own entries still name the menu.
    for (const p of ["/docs/manuals", "/docs/patents", "/docs/legal", "/docs/research-papers"]) assert.doesNotMatch(textOf(p), /in the project menu/, p);
  });

  test("0.1.14: a crawled website, the chat's proposal, the Website kind, light or dark and the new look; its post, the docs and llms.txt say the same", () => {
    assert.equal(entries[5].querySelector("h3").text, "Manualyst 0.1.14 for Mac");
    says(entries[5].text.replace(/\s+/g, " "), [
      "Chat with a website.",
      "A bare address crawls the site, 25 pages unless you choose more; an address with a path imports that one page.",
      "Each page is cited with its address, and Crawl again brings a site up to date.",
      "The chat can suggest more pages.",
      "Nothing is added until you press Add these pages.",
      "A Website kind.",
      "answers say a price or version is as of the crawl",
      "Light or dark, and a new look for interactive pages.",
      "Choose System, Light or Dark for the app.",
      "The 0.1.14 release post has the rest.",
    ], "the 0.1.14 entry");
    const post = textOf("/blog/release-0-1-14");
    says(post, [
      "A bare address, such as example.com, crawls the site: 25 pages unless you choose more.",
      "When the site has a sitemap, Claude picks the pages most worth reading.",
      "An address with a path imports that one page.",
      "When the site is rate limiting, Crawl again refuses rather than shrink the document.",
      "The crawler it uses, agent-browser, is offered in Setup and Checks and is about 9 MB.",
      "A second crawler, crawl4ai, is an optional fallback.",
      "Nothing is added until you press Add these pages.",
      "they keep the site's own claims apart from what it documents.",
      "The project's picture is the site's logo, when the site offers one as a PNG, JPEG or WebP icon.",
      "The app has an appearance setting: System, Light or Dark.",
      "warm paper, a serif face and one visual idea per page.",
      "In the Share link dialog the button now reads Copied",
      "If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.14 once from the download page and replace the app.",
      "A site whose only icon is an SVG keeps the letter picture.",
    ], "the 0.1.14 post");
    // The post's link to the look lands on the doc's heading.
    assert.ok(page("/blog/release-0-1-14").root.querySelector('a[href="/docs/interactive-pages#the-look-from-0114"]'));
    assert.ok(page("/docs/interactive-pages").root.querySelector("#the-look-from-0114"), "the doc's heading id");
    says(textOf("/docs/interactive-pages", "article.prose"), [
      "From 0.1.14 the pages have a new default look",
      "legal papers, a crawled website (from 0.1.14) or other documents.",
    ], "the interactive pages doc");
    assert.doesNotMatch(textOf("/docs/interactive-pages"), /not in a release yet/);
    says(textOf("/docs", "article.prose"), [
      "a recording, or (from 0.1.14) a website's crawled pages.",
      "A website project (from 0.1.14) is made of crawled sites.",
      "an address with a path imports that one page.",
      "The crawler, agent-browser, is offered in Setup and Checks (about 9 MB).",
    ], "the docs index");
    assert.ok(llms.includes("- Websites (from 0.1.14): a site's address pasted in the Library or the New project dialog is crawled into the project, 25 pages unless the user chooses more;"));
  });

  test("0.1.13: Share link without the Publish setting, comments in the graph, whole speaker names; its post and the docs say the same", () => {
    assert.equal(entries[6].querySelector("h3").text, "Manualyst 0.1.13 for Mac");
    says(entries[6].text.replace(/\s+/g, " "), [
      "Share link works with Publish turned off.",
      "Share link no longer needs the project's Offer Publish to claude.ai setting, which is off by default.",
      "A video's comments reach the document graph.",
      "A short set is read by itself; a long one is offered first, with its estimated cost.",
      "Speaker names are filled in more often.",
      "When names are still suggested, the project's page says so, with a button that opens Name speakers.",
      "The 0.1.13 release post has the rest.",
    ], "the 0.1.13 entry");
    says(textOf("/blog/release-0-1-13"), [
      "It exists so that a page can be shared without claude.ai.",
      "Share link no longer looks at that setting.",
      "Publish itself still follows its setting.",
      "Comments are never described, translated or labeled with speakers.",
      "The rule itself is as strict as before.",
      "If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.13 once from the download page and replace the app.",
      "They have not been tried by hand on a real video or recording yet.",
    ], "the 0.1.13 post");
    says(textOf("/docs/document-graphs"), ["From 0.1.13 they are, after they are read"], "the graphs doc");
    says(textOf("/docs/recordings", "article.prose"), [
      "From 0.1.13, in a project with a document graph, the comments are added to the graph after they are read.",
      "From 0.1.13 the project's page says how many names are suggested",
    ], "the recordings doc");
    // Share link never depends on the Publish setting (app #217): no page says it needs it.
    assert.ok(llms.includes("Sharing needs an approved Manualyst account; from 0.1.13 it does not depend on the project's Publish setting."));
    for (const path of ["/docs/share-link", "/compare/notebooklm"]) assert.doesNotMatch(textOf(path), /Publish setting turned on/, path);
  });

  test("0.1.12: the map with a labeled recording, macOS 13, the new Claude Code; its post and the docs say the same", () => {
    assert.equal(entries[7].querySelector("h3").text, "Manualyst 0.1.12 for Mac");
    says(entries[7].text.replace(/\s+/g, " "), [
      "The Map opens for a project with a labeled recording.",
      "A graph you already have opens as it is, with no rebuild.",
      "macOS 13 is the minimum, and the app now says so.",
      "Ready for Claude Code 2.1.346.",
      "The 0.1.12 release post has the rest.",
    ], "the 0.1.12 entry");
    says(textOf("/blog/release-0-1-12"), [
      "Building the graph again did not help, because it wrote the same file.",
      "with no rebuild and no use of your Claude subscription",
      "If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.12 once from the download page and replace the app.",
      "It has not been tried on a Mac that old.",
    ], "the 0.1.12 post");
    says(textOf("/docs/document-graphs"), ["0.1.12 reads it, with no new build."], "the docs");
  });

  test("its entry has the notes' main additions in short, and its post has the rest", () => {
    assert.equal(entry.querySelector("h3").text, "Manualyst 0.1.11 for Mac");
    says(entry.text.replace(/\s+/g, " "), [
      "Updates through a Manualyst account. Until 0.1.16, updates need a free Manualyst account: an email address and a 6-digit code.",
      "Signed out, a copy before 0.1.16 asks for no updates and says Sign in to get updates, at launch at most once in 14 days.",
      "Share link. A page the assistant made can be shared with a private link. It is encrypted on your Mac before it is uploaded, and lasts 1, 7 or 30 days.",
      "Sharing needs an account that has been approved, and (until 0.1.13) the project's Publish setting turned on.",
      "Names for a recording's speakers.",
      "Names you set are never changed.",
      "A YouTube video's comments.",
      "The 0.1.11 release post has the rest.",
    ], "the 0.1.11 entry");
    // What the entry said before it was cut to bullets (#207).
    says(textOf("/blog/release-0-1-11"), [
      "can be limited to the first view",
      "A video with more than 10,000 comments asks before anything is read.",
      "Recordings and YouTube links added while creating a project, or from its settings, can now also have their speakers labeled, as in the Library.",
      "Share links and comments were tested against stand-ins before this release; the live service is new.",
      "A download needs no approval",
    ], "the 0.1.11 post");
  });

  test("0.1.15, 0.1.14, 0.1.13, 0.1.12, 0.1.11 and 0.1.10 keep the days they were released", () => {
    const html = readFileSync(join(DIST, "whats-new", "index.html"), "utf8");
    for (const [v, day] of [["0.1.15", "2026-12-15"], ["0.1.14", "2026-12-14"], ["0.1.13", "2026-12-12"], ["0.1.12", "2026-12-12"], ["0.1.11", "2026-12-11"], ["0.1.10", "2026-12-06"]]) {
      const at = html.indexOf(`Manualyst ${v} for Mac`);
      assert.ok(at > 0, v);
      assert.equal([...html.slice(0, at).matchAll(/<time datetime="([^"]+)"/g)].at(-1)[1], day, v);
    }
  });
});

describe("the pages for what 0.1.11 added", () => {
  test("Share link has a docs page, in the docs' navigation, the footer, the docs index and llms.txt", () => {
    const p = page("/docs/share-link");
    assert.ok(p, "/docs/share-link is not built");
    for (const from of ["/docs", "/docs/install-mac", "/"]) assert.ok(page(from).root.querySelector('a[href="/docs/share-link"]'), `${from} does not link it`);
    // Each on its own: the docs' navigation (on every docs page), and the docs index's own list.
    assert.equal(page("/docs/recordings").root.querySelector('nav.docs-nav a[href="/docs/share-link"]')?.text, "Share link");
    assert.equal(p.root.querySelector('nav.docs-nav a[href="/docs/share-link"]').getAttribute("aria-current"), "page");
    assert.ok(page("/docs").root.querySelector('article.prose a[href="/docs/share-link"]'), "the docs index's list");
    says(textOf("/docs", "article.prose"), ["download it, with no account. From 0.1.16 its updates need none either.", "a private, encrypted link to a page the assistant made, and the free account it needs."], "/docs");
    assert.ok(page("/").root.querySelector('footer.site-footer a[href="/docs/share-link"]'), "the footer's Docs column");
    assert.ok(llms.includes("https://manualyst.com/docs/share-link"));
    says(textOf("/docs/share-link", "article.prose"), [
      "The page is encrypted on your Mac before it is uploaded, and the key never goes to Manualyst's service: it is in the link, and in the app on your Mac so that Copy link can give you the link again. The service cannot read the page.",
      "In the app, the sign-in is kept in the macOS keychain, or else in a file only your macOS account can read.",
      "The live service is new: before 0.1.11, sharing was tested against stand-ins only.",
      "A Manualyst account that has been approved.",
      "From 0.1.13, nothing else. Share link does not depend on the project's Offer Publish to claude.ai setting, which is off by default: it is the way to share a page without claude.ai.",
      "How long it lasts: 1 day, 7 days (the default) or 30 days.",
      "Only the first view: tick it, and the link opens once.",
      "Deleting the chat or the project revokes its links first.",
      "From 0.1.16 the account serves one thing, Share link, and has to be approved for it, as above. Downloading and running the app need no account, and from 0.1.16 neither does updating it.",
      "A copy at 0.1.11 to 0.1.15 also gets its updates through the account.",
    ], "/docs/share-link");
    // The three hosts are the viewer's policy's, as Privacy lists them (test/static/share.test.mjs pins those).
    for (const host of ["cdnjs.cloudflare.com", "cdn.jsdelivr.net", "unpkg.com"]) assert.ok(p.html.includes(host), host);
  });

  test("the comparison's Sharing row describes Share link, and no longer says there is no sharing in the Mac app", () => {
    const row = textOf("/compare/notebooklm");
    says(row, ["Share link, from 0.1.11: a page the assistant made, through a private link that is encrypted on your Mac, lasts 1, 7 or 30 days and can be revoked. It needs an approved Manualyst account (from 0.1.13, not the project's Publish setting), and was tested against stand-ins before 0.1.11. Documents, chats and projects are not shared."], "/compare/notebooklm");
    assert.doesNotMatch(row, /Not in the Mac app yet\. From the source, a private/);
  });

  test("Recordings says how speakers get their names and how a video's comments are read, with what was not tried live", () => {
    const doc = textOf("/docs/recordings", "article.prose");
    says(doc, [
      "A name is filled in by itself only when the transcript shows it plainly: the speaker says it, or another speaker says it to them or introduces them, and nothing contradicts it.",
      "Names you set are never changed.",
      "Working out speakers' names sends the transcript to Claude. That run may also read the project's documents for how names are spelled and, for a YouTube video, its description, chapters and tags.",
      "This step uses your Claude plan or API key, unlike transcription.",
      "all three names were right: the host was named by itself and both guests were suggested, in 6.8 seconds, for what would be $0.17 at API prices",
      "Nothing is read unless you ask: tick Read its comments when you import the video, or choose Get the comments",
      "A video with at most 10,000 comments is read whole. One with more asks first, and at most 100,000 are read",
      "Reading the comments again replaces the earlier copy, and asks first.",
      "Reading comments has been tested against a stand-in, not yet against YouTube itself.",
      "From 0.1.11 it is also there for recordings and YouTube links added while creating a project, or from a project's settings.",
    ], "/docs/recordings");
    // The sentence the page had while names were typed by hand only.
    assert.doesNotMatch(doc, /no model guesses them/);
    for (const id of ["names-for-the-speakers", "a-youtube-videos-comments"]) assert.ok(page("/docs/recordings").root.querySelector(`#${id}`), `no #${id}`);
  });
});

describe("the build's guard for the switch (scripts/check-content.mjs)", () => {
  /** A throwaway project whose dist/ holds `downloadHtml` as /download/mac, and what the other guards read. */
  function check(downloadHtml, env) {
    const dir = mkdtempSync(join(tmpdir(), "manualyst-site-switch-"));
    try {
      mkdirSync(join(dir, "dist", "download", "mac"), { recursive: true });
      mkdirSync(join(dir, "dist", "share"), { recursive: true });
      if (downloadHtml !== null) writeFileSync(join(dir, "dist", "download", "mac", "index.html"), downloadHtml);
      for (const f of [["share", "turnstile.js"], ["analytics.js"]]) cpSync(join(DIST, ...f), join(dir, "dist", ...f));
      cpSync(join(ROOT, "vercel.json"), join(dir, "vercel.json"));
      const base = { ...process.env };
      for (const k of ["VERCEL", "VERCEL_ENV"]) delete base[k];
      return runNode(dir, [join(ROOT, "scripts", "check-content.mjs")], { ...base, ...env });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const OLD = '<html><body><main><section data-release="example/releases" id="dl"><h1>Download Manualyst for Mac</h1></section></main></body></html>';
  const LIVE = { VERCEL: "1", VERCEL_ENV: "production" };

  test("a production build on Vercel fails when its download page is not the open one, and says which variable to set", () => {
    const r = check(OLD, LIVE);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /download\/mac\/index\.html: not the open download page in a production build on Vercel: set PUBLIC_DOWNLOADS=open for Production in the Vercel project/);
    // The page as it was from 0.1.11 to 0.1.15 is not the open one either.
    assert.match(check('<section data-downloads="signin"></section>', LIVE).out, /not the open download page in a production build on Vercel/);
    // No page to check is a failure there too: a moved page must not pass unchecked.
    const none = check(null, LIVE);
    assert.equal(none.status, 1, none.out);
    assert.match(none.out, /download\/mac\/index\.html: missing in a production build on Vercel/);
    assert.equal(check(null, {}).status, 0);
  });

  test("no other build is stopped, and the open page passes on Vercel", () => {
    assert.equal(check(OLD, {}).status, 0);
    assert.equal(check(OLD, { VERCEL_ENV: "production" }).status, 0, "CI and the tests build for production without VERCEL=1");
    assert.equal(check(OLD, { VERCEL: "1", VERCEL_ENV: "preview" }).status, 0);
    const open = check(readFileSync(join(DIST, "download", "mac", "index.html"), "utf8"), LIVE);
    // The analytics token's guard is its own matter (test/static/analytics.test.mjs): this one must not speak.
    assert.doesNotMatch(open.out, /not the open download page/);
  });
});

describe("scripts/sync-docs.mjs", () => {
  const sync = (doc, env = {}) => {
    const dir = mkdtempSync(join(tmpdir(), "manualyst-site-sync-"));
    try {
      mkdirSync(join(dir, "app", "docs"), { recursive: true });
      mkdirSync(join(dir, "site", "src", "pages", "docs"), { recursive: true });
      writeFileSync(join(dir, "app", "docs", "install-macos.md"), doc);
      const r = runNode(join(dir, "site"), [join(ROOT, "scripts", "sync-docs.mjs")], { ...process.env, MANUALYST_REV: "", ...env, MANUALYST_REPO: join(dir, "app") });
      let out = null;
      try {
        out = readFileSync(join(dir, "site", "src", "pages", "docs", "install-mac.md"), "utf8");
      } catch {}
      return { ...r, written: out };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const STEP_ONE = "1. Download the `.dmg` (a **Chip** is Apple silicon, a\n   **Processor** is Intel.)\n2. Open the `.dmg`.\n\n";
  const head = `<!-- install-macos.md: for people. -->\n\n# Installing Manualyst on a Mac\n\n${STEP_ONE}`;

  test("refuses an app doc that still says updates ask GitHub, so the site's Updates section is not lost", () => {
    for (const old of ["Manualyst asks\nGitHub whether a newer release is out.", "it offers **Open Release Page** instead."]) {
      const r = sync(`${head}## Updates\n\n${old}\n`);
      assert.notEqual(r.status, 0, old);
      assert.match(r.out, /still says updates ask GitHub/);
      assert.equal(r.written, null, "the site's copy was written all the same");
    }
  });

  test("copies one that speaks of the service", () => {
    const r = sync(`${head}## Updates\n\nManualyst asks its own service whether a newer release is out.\n`);
    assert.equal(r.status, 0, r.out);
    assert.match(r.written, /^---\nlayout: \.\.\/\.\.\/layouts\/Doc\.astro\n/);
    assert.ok(r.written.includes("Manualyst asks its own service whether a newer release is out."));
    assert.ok(!r.written.includes("# Installing Manualyst on a Mac"), "the title comes from the frontmatter");
    // The site's one sentence goes at the end of step 1, and a comment names the app commit when given.
    assert.ok(r.written.includes("**Processor** is Intel.) No account is needed.\n2. Open the `.dmg`."));
    assert.match(r.written, /^# From the app's docs\/install-macos\.md; "No account is needed\." at step 1 is the site's\.\n# The opening sentence and the Questions before Sources are the site's too \(scripts\/sync-docs\.mjs\)\.\nsource: "Checked against Apple's pages on 29 November 2026\."$/m);
    // The site's other two additions (the content review of 2026-12-12): the requirement before step 1, and the
    // Questions, at the end when the app's doc has no Sources, else just before them.
    assert.ok(r.written.includes("---\n\nManualyst needs a Mac with macOS 13 or later, with Apple silicon or Intel. Installing it takes three steps,\nand its updates then install from the app:\n\n1. Download the `.dmg`"));
    assert.match(r.written, /\n## Questions\n\n### Is Manualyst signed and notarized by Apple\?\n[\s\S]*### How do I update from 0\.1\.10 or earlier\?\n[\s\S]*are kept, since they are not inside the app\.\n$/);
    const sourced = sync(`${head}## Updates\n\nText.\n\n## Sources\n\n- Apple.\n`);
    assert.match(sourced.written, /are kept, since they are not inside the app\.\n\n## Sources\n\n- Apple\.\n$/);
    // The question on accounts is the script's own, so it is true of 0.1.16 whatever the app's doc says.
    assert.ok(r.written.includes("No. Downloading and running it need none, and from 0.1.16 neither does updating it. Share link does need a free\nManualyst account:"));
    const named = sync(`${head}## Updates\n\nText.\n`, { MANUALYST_REV: "8556256" });
    assert.match(named.written, /^# From the app's docs\/install-macos\.md \(app 8556256\); "No account is needed\." at step 1 is the site's\.$/m);
    assert.notEqual(sync(`${head}Text.\n`, { MANUALYST_REV: "main; rm" }).status, 0);
  });

  test("stops when step 1 no longer ends where the site's sentence goes, and the committed page is a sync's output", () => {
    const r = sync("<!-- x -->\n\n# Installing Manualyst on a Mac\n\n1. Download it.\n\n## Updates\n\nText.\n");
    assert.notEqual(r.status, 0);
    assert.match(r.out, /step 1 no longer ends with the Chip and Processor note/);
    assert.equal(r.written, null);
    const committed = readFileSync(join(ROOT, "src", "pages", "docs", "install-mac.md"), "utf8");
    assert.match(committed, /^# From the app's docs\/install-macos\.md \(app [0-9a-f]{7,40}\); "No account is needed\." at step 1 is the site's\.$/m);
    assert.ok(committed.includes("**Processor** is Intel.) No account is needed.\n2. Open the `.dmg`"));
  });
});
