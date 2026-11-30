// astro.config.mjs: the site is fully static; Vercel serves dist/ as plain files, no functions.
// Smart punctuation is off: it turns "---" into an em dash (never allowed here) and "--json" in
// prose into an en dash, which would misprint command flags.
import { defineConfig } from "astro/config";
import { satteri } from "@astrojs/markdown-satteri";

export default defineConfig({
  site: "https://manualyst.com",
  output: "static",
  trailingSlash: "never",
  build: { format: "directory", inlineStylesheets: "always" },
  devToolbar: { enabled: false },
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
});
