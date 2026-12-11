// setup.mjs: runs before each test file in workerd: applies the D1 migrations to the local database.
// applyD1Migrations only applies what is not there yet, so running it per file is safe.
import { applyD1Migrations, env } from "cloudflare:test";

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
