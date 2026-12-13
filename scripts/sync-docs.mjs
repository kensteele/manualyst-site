// sync-docs.mjs: copies the app's docs/install-macos.md into src/pages/docs/install-mac.md.
// Run it by hand (npm run sync:docs) when that doc changes, and commit the result: the Vercel build
// never reads the app's repository, which is private and not checked out there.
// Usage: MANUALYST_REPO=/path/to/app/checkout [MANUALYST_REV=<short sha>] npm run sync:docs   (default: ../bronco)
// MANUALYST_REV, the app commit the doc was read at, goes into a comment in the page's frontmatter when it is given: readers cannot open it.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const repo = resolve(process.env.MANUALYST_REPO || "../bronco");
const src = resolve(repo, "docs/install-macos.md");
let md = readFileSync(src, "utf8");

md = md.replace(/^<!--[\s\S]*?-->\s*/, "");          // the file's own header comment
md = md.replace(/^# .*\n+/, "");                      // the title comes from the frontmatter
if (md.includes("—")) throw new Error("install-macos.md has an em dash; fix it upstream first");
// From 0.1.11 updates and downloads come through Manualyst's service and an account (#192). A doc from
// before that (it says updates ask GitHub) would put the old text back on the site.
if (/asks\s+GitHub whether a newer release is out|Open Release Page/.test(md)) {
  throw new Error("install-macos.md still says updates ask GitHub (or Open Release Page); fix it upstream first, or the site's Updates section is lost");
}
// The first of three things the site adds (the other two are below): the app's doc sends the reader to the site's download page, and only the
// site knows that this page asks for a sign-in first. It goes at the end of step 1; a doc whose step 1 no
// longer ends as expected stops the sync, so the sentence is never dropped without a word.
const STEP_ONE_END = /(\*\*Processor\*\* is Intel\.\))\n/;
if (!STEP_ONE_END.test(md)) throw new Error("install-macos.md: step 1 no longer ends with the Chip and Processor note; move the site's sign-in sentence in scripts/sync-docs.mjs");
md = md.replace(STEP_ONE_END, "$1 The page asks you to sign in with a Manualyst\n   account first: it is free, an email address and the 6-digit code sent to it, and a download needs\n   no approval.\n");

// Two more additions of the site's (the content review of 2026-12-12): an opening sentence that answers "what does it
// need" before step 1, since the app's doc starts on step 1 and never names the minimum macOS (the app's
// electron-builder config sets 13.0), and a Questions section before Sources, which Doc.astro turns into the page's
// FAQPage (src/lib/faq.ts). Every answer restates this page or the site's other pages; none is new.
const OPENING = `Manualyst needs a Mac with macOS 13 or later, with Apple silicon or Intel. Installing it takes three steps,
and its updates then install from the app:

`;
const QUESTIONS = `## Questions

### Is Manualyst signed and notarized by Apple?

Yes, from version 0.1.1. It is signed with an Apple Developer ID and notarized by Apple, so it opens
with a double-click. The first time, macOS may ask whether to open an app downloaded from the Internet;
click **Open**.

### Does Manualyst run on an Intel Mac?

Yes. There is a build for Apple silicon (\`arm64\`) and one for Intel (\`x64\`), both for macOS 13 or later.
Transcribing recordings and dictating a question need Apple silicon and macOS 14 or later.

### Do I need an account to use Manualyst?

Downloading it and getting its updates need a free Manualyst account: an email address and the 6-digit
code sent to it. Apart from Share link, everything else works without one, and your library and chats stay
on your Mac.

### How do I update from 0.1.10 or earlier?

Download the newest version once from the download page and replace the app in Applications. Those
versions look for updates where they are no longer published, so they find none. Your library and chats
are kept, since they are not inside the app.

`;
// The last of the site's additions (Semrush's site audit, 13 December 2026): no bare address as a link's only text.
// The app's doc writes its sources as `"Title" (date):` with the address on the next line, and once sends the reader to
// the download page by its address. Here a source's title becomes its link and the address goes; the download page's
// address becomes "the download page". An address left bare after that stops the sync, so a new one is named here first.
md = md.replace(/"([^"\n]+)"([^\n]*):\n(\s+)(https:\/\/[^\s)]+)\s*/g, (_, title, rest, indent, url) => `"[${title}](${url})"${rest}:\n${indent}`);
md = md.replace(/https:\/\/manualyst\.com\/download\/mac\b/g, "[the download page](/download/mac)");
const bare = md.match(/(?<!\]\()https?:\/\/[^\s)]+/);
if (bare) throw new Error(`install-macos.md: ${bare[0]} would be a link with its address for text; name it in scripts/sync-docs.mjs`);
md = OPENING + md.trim() + "\n";
md = /\n## Sources\n/.test(md) ? md.replace(/\n## Sources\n/, `\n${QUESTIONS}## Sources\n`) : `${md}\n${QUESTIONS}`;

const rev = (process.env.MANUALYST_REV ?? "").trim();
if (rev && !/^[0-9a-f]{7,40}$/.test(rev)) throw new Error(`MANUALYST_REV="${rev}" is not a commit id`);
const out = `---
layout: ../../layouts/Doc.astro
title: "Installing Manualyst on a Mac"
description: "How to install and open Manualyst on a Mac, and how it updates itself."
# From the app's docs/install-macos.md${rev ? ` (app ${rev})` : ""}; the sign-in sentence at step 1 is the site's.
# The opening sentence and the Questions before Sources are the site's too (scripts/sync-docs.mjs).
source: "Checked against Apple's pages on 29 November 2026."
---

${md.trim()}
`;
writeFileSync(resolve("src/pages/docs/install-mac.md"), out);
console.log(`synced ${src} -> src/pages/docs/install-mac.md`);
