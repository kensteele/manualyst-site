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
// The one thing the site adds: the app's doc sends the reader to the site's download page, and only the
// site knows that this page asks for a sign-in first. It goes at the end of step 1; a doc whose step 1 no
// longer ends as expected stops the sync, so the sentence is never dropped without a word.
const STEP_ONE_END = /(\*\*Processor\*\* is Intel\.\))\n/;
if (!STEP_ONE_END.test(md)) throw new Error("install-macos.md: step 1 no longer ends with the Chip and Processor note; move the site's sign-in sentence in scripts/sync-docs.mjs");
md = md.replace(STEP_ONE_END, "$1 The page asks you to sign in with a Manualyst\n   account first: it is free, an email address and the 6-digit code sent to it, and a download needs\n   no approval.\n");

const rev = (process.env.MANUALYST_REV ?? "").trim();
if (rev && !/^[0-9a-f]{7,40}$/.test(rev)) throw new Error(`MANUALYST_REV="${rev}" is not a commit id`);
const out = `---
layout: ../../layouts/Doc.astro
title: "Installing Manualyst on a Mac"
description: "How to install and open Manualyst on a Mac, and how it updates itself."
# From the app's docs/install-macos.md${rev ? ` (app ${rev})` : ""}; the sign-in sentence at step 1 is the site's.
source: "Checked against Apple's pages on 29 November 2026."
---

${md.trim()}
`;
writeFileSync(resolve("src/pages/docs/install-mac.md"), out);
console.log(`synced ${src} -> src/pages/docs/install-mac.md`);
