// vitest.config.mjs: two test projects. "worker" runs test/*.test.mjs inside workerd (Miniflare) with the
// bindings of wrangler.jsonc, local D1 and R2, and stand-in values for every var and secret, so nothing
// reaches Cloudflare, Supabase, Turnstile or Resend. "node" runs test/node/*.test.mjs in Node: the admin script
// and the checks on files (the fixture's hash, the config, the throwaway list).
import path from "node:path";
import { readFileSync } from "node:fs";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { NOTICES, renderNotice } from "./emails/notices.mjs";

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
                  TEST_DOWNLOAD_FIXTURE: readFileSync(path.join(here, "test/fixtures/download-contract-v1.json"), "utf8"),
                  TEST_DOWNLOAD_FIXTURE_V2: readFileSync(path.join(here, "test/fixtures/download-contract-v2.json"), "utf8"),
                  TEST_THROWAWAY_LIST: readFileSync(path.join(here, "data/disposable_email_blocklist.conf"), "utf8"),
                  TEST_WRANGLER_CONFIG: readFileSync(path.join(here, "wrangler.jsonc"), "utf8"),
                  SUPABASE_URL: "https://project.supabase.test",
                  SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
                  SUPABASE_SECRET_KEY: "test-secret-key-never-logged",
                  // Each notice as the admin script builds it, in Node from the file on disk: the Worker's
                  // must be the same, byte for byte (#208).
                  TEST_NOTICES: JSON.stringify(Object.fromEntries(Object.keys(NOTICES).map((kind) => [kind, renderNotice(kind, { replies: true })]))),
                  TURNSTILE_SECRET: "test-turnstile-secret-never-logged",
                  RESEND_API_KEY: "re_test-mail-key-never-logged",
                  // The download fixture's first vector key (a made-up test value), so its signed
                  // links come out byte for byte.
                  DOWNLOAD_SIGNING_KEY: "GzT2VfnQSRct6DOtL-1mv8iVCCDt57F6KjXgwNqJdaQ",
                  // The same for links without an account: the second fixture's vector key. And the key of
                  // the per-address limit, another made-up 32 bytes: no two of the three are one value.
                  PUBLIC_DOWNLOAD_SIGNING_KEY: "9s19onuH7osWQeuY-iKFrNa5mAjLdQ3WhhcAYOLJqFM",
                  IP_LIMIT_KEY: "RPLOt5EjzmbjKlsgvbSLRZf4RaQ0hIbKoRxPrYFq70I",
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
