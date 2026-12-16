// files.test.mjs: checks on the Worker's files that need the disk: the shared fixture and the throwaway
// list are the pinned bytes, the bundled list matches its source, wrangler.jsonc keeps invocation logs
// off and holds no secret or real project name, the package pins exact versions, Vercel never sees
// workers/, CI runs these tests, and only log.mjs writes to the console.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DOMAINS } from "../../src/throwaway-domains.mjs";
import { isThrowaway } from "../../src/throwaway.mjs";

const ROOT = join(import.meta.dirname, "..", "..");
const REPO = join(ROOT, "..", "..");
const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const sha256 = (...p) => createHash("sha256").update(readFileSync(join(ROOT, ...p))).digest("hex");

/** wrangler.jsonc without its comments (none of its strings holds "//" but a URL, which is kept). */
function jsonc(text) {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === "\\") out += text[++i];
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else out += c;
  }
  return JSON.parse(out);
}

describe("pinned files", () => {
  it("the shared fixture is the coordinator's file, byte for byte", () => {
    expect(sha256("test/fixtures/share-contract-v1.json")).toBe("c9a23ab13a54d6505c23f62c59936a4132d3911e9380691b53d7663a7ef4528b");
  });

  it("the download fixture (#192) is the coordinator's file, byte for byte", () => {
    expect(sha256("test/fixtures/download-contract-v1.json")).toBe("26388c1d573a41edf7299a48ed112908bfd429f9b82c404b23992ae38de758e6");
  });

  it("the site's copy of the second download fixture is this one, byte for byte (its sha256: ../public-releases.test.mjs)", () => {
    expect(sha256("..", "..", "test", "fixtures", "download-contract-v2.json")).toBe(sha256("test/fixtures/download-contract-v2.json"));
  });

  it("the throwaway list is the upstream file at the noted commit, with its licence", () => {
    expect(sha256("data/disposable_email_blocklist.conf")).toBe("24c56d590a66d26d31210c65c1ba91a0fcde04834a0e3c067fe2d8aac869a5df");
    const notes = read("data/README.md");
    expect(notes).toContain("b1f44bca6fa9770956651a68d6f55b8f05d1c45a");
    expect(notes).toContain("24c56d590a66d26d31210c65c1ba91a0fcde04834a0e3c067fe2d8aac869a5df");
    expect(read("data/LICENSE.disposable-email-domains.txt")).toContain("CC0 1.0 Universal");
  });

  it("the bundled list is exactly the source list (npm run build:throwaway)", () => {
    const source = read("data/disposable_email_blocklist.conf").split("\n").map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#"));
    expect(DOMAINS.split("\n")).toEqual(source);
    expect(source.length).toBeGreaterThan(10000);
  });

  it("isThrowaway: listed domains and their subdomains, never an ordinary provider or a bare suffix", () => {
    for (const email of ["a@mailinator.com", "a@x.y.mailinator.com", "A@MAILINATOR.COM", "a@yopmail.com"]) expect(isThrowaway(email), email).toBe(true);
    for (const email of ["a@example.com", "a@gmail.com", "a@mailinator.example.org","a@mailinator.com.example.org", "a@com"]) expect(isThrowaway(email), email).toBe(false);
  });
});

describe("wrangler.jsonc", () => {
  const config = jsonc(read("wrangler.jsonc"));

  it("is the one Worker on its custom domain, with no workers.dev host or preview URLs", () => {
    expect(config.name).toBe("manualyst-api");
    expect(config.main).toBe("src/index.mjs");
    expect(config.routes).toEqual([{ pattern: "api.manualyst.com", custom_domain: true }]);
    expect(config.workers_dev).toBe(false);
    expect(config.preview_urls).toBe(false);
    expect(config.triggers).toEqual({ crons: ["0 * * * *"] });
  });

  it("keeps invocation logs and traces off: they record request URLs, and a share's URL holds its id", () => {
    expect(config.observability.logs.invocation_logs).toBe(false);
    expect(config.observability.traces.enabled).toBe(false);
    expect(config.observability.enabled).toBe(true);
  });

  it("binds the D1 database and the R2 bucket by the contract's names", () => {
    expect(config.d1_databases).toHaveLength(1);
    expect(config.d1_databases[0]).toMatchObject({ binding: "DB", database_name: "manualyst-api", migrations_dir: "migrations" });
    // Two private buckets: ciphertext, and (#192) the release files only /v1/dl reads.
    expect(config.r2_buckets).toEqual([{ binding: "SHARES", bucket_name: "manualyst-shares" }, { binding: "RELEASES", bucket_name: "manualyst-releases" }]);
  });

  it("names the download signing keys and the limit's key only in a comment: they are Worker secrets, never vars", () => {
    const text = read("wrangler.jsonc");
    for (const name of ["DOWNLOAD_SIGNING_KEY", "PUBLIC_DOWNLOAD_SIGNING_KEY", "IP_LIMIT_KEY"]) {
      expect(text).toMatch(new RegExp(`\\b${name}\\b`));
      expect(JSON.stringify(config)).not.toContain(name);
      // And the README's table of secrets has each.
      expect(read("README.md")).toContain(`\n| \`${name}\` | `);
    }
    // The stand-in the tests sign with is the download fixture's first vector key, a made-up value.
    const fixture = JSON.parse(read("test/fixtures/download-contract-v1.json"));
    expect(read("vitest.config.mjs")).toContain(`DOWNLOAD_SIGNING_KEY: "${fixture.signature.vectors[0].key}"`);
  });

  it("every migration starts with a comment saying what it is for, and they are numbered in order", () => {
    const names = readdirSync(join(ROOT, "migrations")).sort();
    expect(names).toEqual(["0001_init.sql", "0002_deleted_and_held.sql", "0003_downloads.sql", "0004_signins.sql", "0005_public_downloads.sql"]);
    for (const f of names) expect(read("migrations", f).startsWith(`-- ${f}: `), f).toBe(true);
    // One signed link counts once (#192): the link's own columns, uniquely.
    expect(read("migrations", "0003_downloads.sql")).toContain("CREATE UNIQUE INDEX downloads_link ON downloads (account_id, version, file, exp);");
    // A sign-in row (#203) is the account, the time and the client: no column could hold an IP address
    // or a user agent. The site's privacy page says so, and its tests read this file too.
    const signins = /CREATE TABLE signins \(([^;]*)\);/.exec(read("migrations", "0004_signins.sql"))[1];
    expect(signins.split(",\n").map((line) => line.trim().split(/\s+/)[0])).toEqual(["id", "account_id", "at", "client"]);
    expect(read("migrations", "0004_signins.sql")).toContain("ALTER TABLE downloads ADD COLUMN client TEXT");
    // Nor could one of a download without an account: it is the file, the two times, the link's own id and the client.
    const open = /CREATE TABLE public_downloads \(([^;]*)\);/.exec(read("migrations", "0005_public_downloads.sql"))[1];
    expect(open.split(",\n").map((line) => line.trim().split(/\s+/)[0])).toEqual(["id", "version", "file", "at", "exp", "link", "client"]);
    expect(read("migrations", "0005_public_downloads.sql")).toContain("CREATE UNIQUE INDEX public_downloads_link ON public_downloads (version, file, exp, link);");
    // The yearly sweep and the owner's numbers read by time.
    expect(read("migrations", "0005_public_downloads.sql")).toContain("CREATE INDEX public_downloads_at ON public_downloads (at);");
  });

  it("the README sets up downloads without an account in the one safe order: the migration, the two secrets, the deploy", () => {
    const readme = read("README.md");
    const start = readme.indexOf("## Setting up downloads without an account");
    const section = readme.slice(start, readme.indexOf("\n## ", start + 1));
    const at = ["npx wrangler d1 migrations apply manualyst-api --remote", "for name in PUBLIC_DOWNLOAD_SIGNING_KEY IP_LIMIT_KEY; do", "npx wrangler deploy"].map((command) => section.indexOf(command));
    expect(start).toBeGreaterThan(0);
    expect(at[0]).toBeGreaterThan(0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    // Each names the deploy's own config: the committed one holds placeholders, and wrangler reads it when none is named.
    const commands = section.match(/\bwrangler (?:d1|secret|deploy|rollback)\b[^\n`]*/g);
    expect(commands.map((c) => c.split(" ")[1])).toEqual(["d1", "secret", "deploy", "rollback"]);
    for (const command of commands) expect(command).toMatch(/ --config wrangler\.deploy\.jsonc(?= |$)/);
  });

  it("starts approved-only with app code requests on, and holds placeholders, never a secret or a real project", () => {
    expect(config.vars.SHARE_MODE).toBe("approved-only");
    expect(config.vars.APP_CODE_REQUESTS).toBe("on");
    expect(config.vars.TURNSTILE_HOSTNAMES).toBe("manualyst.com,www.manualyst.com");
    expect(config.vars.SUPABASE_URL).toBe("https://<project>.supabase.co");
    expect(config.vars.SUPABASE_PUBLISHABLE_KEY).toMatch(/^<.*>$/);
    expect(config.d1_databases[0].database_id).toMatch(/^<.*>$/);
    // The owner's stats (#203) are open to nobody from the committed file: the real address is the deploy copy's.
    expect(config.vars.ADMIN_EMAILS).toBe("owner@example.com");
    expect(Object.keys(config.vars).sort()).toEqual(["ADMIN_EMAILS", "APP_CODE_REQUESTS", "SHARE_MODE", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_URL", "TURNSTILE_HOSTNAMES"]);
    const text = read("wrangler.jsonc");
    for (const secret of ["SUPABASE_SECRET_KEY\":", "TURNSTILE_SECRET\":", "sb_secret_", "sb_publishable_", "eyJ"]) expect(text.includes(secret), secret).toBe(false);
  });
});

describe("the package and the repo around it", () => {
  it("the suite needs no .dev.vars: every var and secret a test uses is a stand-in set in vitest.config.mjs", () => {
    // (CI and a fresh clone have no .dev.vars, so the suite running there is the proof; this pins
    // that the stand-ins stay in the config.)
    const config = read("vitest.config.mjs");
    for (const name of ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "TURNSTILE_SECRET"]) expect(config, name).toMatch(new RegExp(`${name}: "test-|${name}: "https://project\\.supabase\\.test"`));
  });

  it("has exact-version dev dependencies only: wrangler, vitest and Cloudflare's vitest plugin, on one workerd", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.dependencies).toBeUndefined();
    expect(Object.keys(pkg.devDependencies).sort()).toEqual(["@cloudflare/vitest-plugin", "vitest", "wrangler"]);
    expect(pkg.devDependencies.vitest).toMatch(/^4\./);
    const packages = JSON.parse(read("package-lock.json")).packages;
    // One workerd for the tests and for wrangler: what the tests run on is what wrangler bundles for.
    const workerds = [...new Set(Object.keys(packages).filter((p) => p.endsWith("node_modules/workerd")).map((p) => packages[p].version))];
    expect(workerds).toHaveLength(1);
    // The compatibility date is one that workerd knows: its version carries its build date.
    const built = workerds[0].match(/^1\.(\d{4})(\d{2})(\d{2})\./).slice(1).join("-");
    const date = jsonc(read("wrangler.jsonc")).compatibility_date;
    expect(date, "a full date").toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(date <= built, `${date} <= ${built}`).toBe(true);
    // And not left far behind it: an upgrade of wrangler and the plugin moves the date along. Measured
    // against the pinned workerd, so this never needs editing by hand.
    const daysBehind = (Date.parse(built) - Date.parse(date)) / 86400000;
    expect(daysBehind, `${date} is ${daysBehind} days behind workerd's ${built}`).toBeLessThanOrEqual(90);
    for (const [name, version] of Object.entries(pkg.devDependencies)) expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    const lock = JSON.parse(read("package-lock.json"));
    for (const [name, version] of Object.entries(pkg.devDependencies)) expect(lock.packages[`node_modules/${name}`].version, name).toBe(version);
  });

  it("local secrets and wrangler's state are ignored by git, and Vercel never uploads workers/", () => {
    const ignore = read(".gitignore").split("\n");
    for (const line of [".dev.vars", ".wrangler/", "node_modules/", ".env", "wrangler.deploy.jsonc"]) expect(ignore, line).toContain(line);
    expect(readFileSync(join(REPO, ".vercelignore"), "utf8").split("\n")).toContain("workers");
  });

  it("CI has a job that installs and tests the Worker", () => {
    const ci = readFileSync(join(REPO, ".github", "workflows", "ci.yml"), "utf8");
    const job = ci.slice(ci.indexOf("\n  worker:"));
    expect(ci).toContain("\n  worker:");
    expect(job).toContain("working-directory: workers/api");
    expect(job).toContain("npm ci");
    expect(job).toContain("npm test");
    expect(job).toContain("npm run check:bundle");
  });

  it("only log.mjs writes to the console, and no source file holds an em dash", () => {
    for (const f of readdirSync(join(ROOT, "src"))) {
      const text = read("src", f);
      if (f !== "log.mjs") expect(/console\.\w+\(/.test(text), f).toBe(false);
    }
    for (const dir of ["src", "scripts", "emails", "test", "test/node", "migrations", "."]) {
      for (const f of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        if (!f.isFile() || !/\.(mjs|md|sql|jsonc|json|html)$/.test(f.name) || f.name === "package-lock.json" || f.name === "throwaway-domains.mjs") continue;
        expect(read(dir, f.name).includes(String.fromCharCode(0x2014)), `${dir}/${f.name}`).toBe(false);
      }
    }
  });

  it("every source file starts with a comment saying what it is for", () => {
    for (const dir of ["src", "scripts", "emails", "test", "test/node"]) {
      for (const f of readdirSync(join(ROOT, dir)).filter((n) => n.endsWith(".mjs"))) expect(read(dir, f).startsWith(`// ${f}: `), `${dir}/${f}`).toBe(true);
    }
  });
});
