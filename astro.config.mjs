// astro.config.mjs: the site is fully static; Vercel serves dist/ as plain files, no functions.
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://manualyst.com",
  output: "static",
  trailingSlash: "never",
  build: { format: "directory", inlineStylesheets: "always" },
  devToolbar: { enabled: false },
});
