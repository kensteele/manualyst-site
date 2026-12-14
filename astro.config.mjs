// astro.config.mjs: the site is fully static; Vercel serves dist/ as plain files, no functions.
// Smart punctuation is off: it turns "---" into an em dash (never allowed here) and "--json" in
// prose into an en dash, which would misprint command flags.
import { defineConfig } from "astro/config";
import { satteri } from "@astrojs/markdown-satteri";
import fingerprintAssets from "./scripts/fingerprint-assets.mjs";

/** A Shiki transformer that lifts the theme's comment colour to one that passes WCAG AA on its background. */
function commentContrast() {
  return {
    name: "comment-contrast",
    span(node) {
      const s = node.properties?.style;
      if (typeof s === "string") node.properties.style = s.replace(/#6a737d/gi, "#959DA5");
    },
  };
}

export default defineConfig({
  site: "https://manualyst.com",
  output: "static",
  trailingSlash: "never",
  build: { format: "directory", inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
  // The hand-written page assets in public/ go out minified and content-hashed (scripts/fingerprint-assets.mjs).
  integrations: [fingerprintAssets()],
  markdown: {
    processor: satteri({ features: { smartPunctuation: false } }),
    // Shiki's github-dark prints comments in #6a737d on #24292e, 3.0:1; GitHub's own lighter grey is 5.3:1
    // (WCAG AA wants 4.5). test/browser/a11y.test.mjs runs axe over the docs' code blocks.
    shikiConfig: { theme: "github-dark", transformers: [commentContrast()] },
  },
});
