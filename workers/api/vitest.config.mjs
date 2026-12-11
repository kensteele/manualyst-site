// vitest.config.mjs: two test projects. "worker" runs test/*.test.mjs inside workerd (Miniflare) with the
// bindings of wrangler.jsonc, local D1 and R2, and stand-in values for every var and secret, so nothing
// reaches Cloudflare, Supabase or Turnstile. "node" runs test/node/*.test.mjs in Node: the admin script
// and the checks on files (the fixture's hash, the config, the throwaway list).
import path from "node:path";
import { readFileSync } from "node:fs";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

const here = import.meta.dirname;

export default defineConfig(async () => {
  const migrations = await readD1Migrations(path.join(here, "migrations"));
  return {
    test: {
      projects: [
        {
          plugins: [
            cloudflareTest({
              wrangler: { configPath: "./wrangler.jsonc" },
              miniflare: {
                bindings: {
                  // Test-only bindings: the migrations for the setup file, and files a test in workerd
                  // cannot read from disk.
                  TEST_MIGRATIONS: migrations,
                  TEST_FIXTURE: readFileSync(path.join(here, "test/fixtures/share-contract-v1.json"), "utf8"),
                  TEST_THROWAWAY_LIST: readFileSync(path.join(here, "data/disposable_email_blocklist.conf"), "utf8"),
                  TEST_WRANGLER_CONFIG: readFileSync(path.join(here, "wrangler.jsonc"), "utf8"),
                  SUPABASE_URL: "https://project.supabase.test",
                  SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
                  SUPABASE_SECRET_KEY: "test-secret-key-never-logged",
                  TURNSTILE_SECRET: "test-turnstile-secret-never-logged",
                },
              },
            }),
          ],
          test: {
            name: "worker",
            include: ["test/*.test.mjs"],
            setupFiles: ["./test/setup.mjs"],
          },
        },
        {
          test: {
            name: "node",
            environment: "node",
            include: ["test/node/*.test.mjs"],
            testTimeout: 60_000,
          },
        },
      ],
    },
  };
});
