// run-tests.mjs: the entry point of `npm test` (static) and `npm run test:browser` (browser). It makes a fresh
// production build of the site in dist/ (test/lib/build.mjs: astro build plus the content check, with
// VERCEL_ENV=production and no drafts), then runs the test files of that kind with node:test. `--no-build`
// reuses the dist/ an earlier step built (CI builds once, in `npm test`).
import { spawnSync } from "node:child_process";
import { buildSite, ROOT } from "../test/lib/build.mjs";

const kind = process.argv[2];
if (!["static", "browser"].includes(kind)) {
  console.error("usage: node scripts/run-tests.mjs static|browser [--no-build]");
  process.exit(64);
}
const started = Date.now();
if (!process.argv.includes("--no-build")) {
  console.log("Building the site for production (VERCEL_ENV=production, no drafts)...");
  const r = buildSite();
  if (!r.ok) {
    console.error(`${r.step} failed:\n${r.out}`);
    process.exit(1);
  }
  console.log(`Built in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
}
// Browser files share one Chrome each and are heavy; the static ones are quick and can run side by side.
const args = ["--test", `--test-concurrency=${kind === "browser" ? 1 : 4}`, `test/${kind}/*.test.mjs`];
const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" });
console.log(`${kind} tests: ${((Date.now() - started) / 1000).toFixed(1)} s in all.`);
process.exit(r.status ?? 1);
