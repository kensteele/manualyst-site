// sync-docs.mjs: copies the app's docs/install-macos.md into src/pages/docs/install-mac.md.
// Run it by hand (npm run sync:docs) when that doc changes, and commit the result: the Vercel build
// never reads the app's repository, which is private and not checked out there.
// Usage: MANUALYST_REPO=/path/to/app/checkout npm run sync:docs   (default: ../bronco)
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const repo = resolve(process.env.MANUALYST_REPO || "../bronco");
const src = resolve(repo, "docs/install-macos.md");
let md = readFileSync(src, "utf8");

md = md.replace(/^<!--[\s\S]*?-->\s*/, "");          // the file's own header comment
md = md.replace(/^# .*\n+/, "");                      // the title comes from the frontmatter
if (md.includes("\u2014")) throw new Error("install-macos.md has an em dash; fix it upstream first");

const out = `---
layout: ../../layouts/Doc.astro
title: "Installing Manualyst on a Mac"
description: "How to install and open Manualyst on a Mac, and how it tells you about updates."
source: "From the app's docs/install-macos.md, checked against Apple's pages on 2026-11-29."
---

${md.trim()}
`;
writeFileSync(resolve("src/pages/docs/install-mac.md"), out);
console.log(`synced ${src} -> src/pages/docs/install-mac.md`);
