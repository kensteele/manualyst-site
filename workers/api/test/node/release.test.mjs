// release.test.mjs: the release script (scripts/release.mjs over release-core.mjs, #192): the wrangler argv
// it builds (an array, always an explicit --remote or --local), what publish checks before it uploads
// anything, the order of a publish (latest.json last), --yes and --dry-run, verify, the rollback, that no
// secret is printed, and one real run against wrangler's local R2 in a temporary folder. That the Worker
// serves what a publish wrote is tested in ../releases.test.mjs.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getArgs, main, putArgs } from "../../scripts/release.mjs";
import { BUCKET, MAX_UPLOAD_BYTES, ReleaseError, SUMS, isNewer, isPlainVersion, parseArgs, parseSums, runRelease } from "../../scripts/release-core.mjs";
import { canonicalUrl, checkManifest, fileNames } from "../../src/releases.mjs";

const ROOT = join(import.meta.dirname, "..", "..");
const TOKEN = "cf-token-marker-0123456789abcdef";
const fixture = JSON.parse(readFileSync(join(ROOT, "test", "fixtures", "download-contract-v1.json"), "utf8"));
const scratch = mkdtempSync(join(tmpdir(), "manualyst-release-test-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const FEEDS = ["update-mac-arm64.json", "update-mac-x64.json"];

/** A dist folder as the app's build leaves it, with small stand-in files: the seven, and one stray. */
function makeDist(version, { notes = "What is new.\n\n- One thing.", pubDate = "2026-12-20T18:00:00+00:00", change = () => {} } = {}) {
  const dir = mkdtempSync(join(scratch, "dist-"));
  const files = {};
  for (const name of fileNames(version)) files[name] = Buffer.from(`the bytes of ${name}`);
  for (const arch of ["arm64", "x64"]) {
    const zip = `Manualyst-${version}-${arch}.zip`;
    const updateTo = { version, name: `Manualyst ${version}`, notes, pub_date: pubDate, url: canonicalUrl(version, zip), sha256: sha256(files[zip]), size: files[zip].length };
    files[`update-mac-${arch}.json`] = Buffer.from(`${JSON.stringify({ currentRelease: version, releases: [{ version, updateTo }] }, null, 2)}\n`);
  }
  // `change` edits the files (null leaves one out) before the sums are written, or writes its own sums.
  change(files);
  if (!(SUMS in files)) files[SUMS] = Buffer.from(Object.entries(files).filter(([, bytes]) => bytes !== null).map(([name, bytes]) => `${sha256(bytes)}  ${name}\n`).join(""));
  for (const [name, bytes] of Object.entries(files)) if (bytes !== null) writeFileSync(join(dir, name), bytes);
  writeFileSync(join(dir, "builder-debug.yml"), "not part of a release\n");
  mkdirSync(join(dir, "mac-arm64"));
  return dir;
}

/** A stand-in for wrangler's r2 object put and get over a Map, recording every argv. */
function fakeBucket(objects = new Map()) {
  const ran = [];
  const run = (args) => {
    ran.push(args);
    const key = args[3].slice(BUCKET.length + 1);
    const file = args[args.indexOf("--file") + 1];
    if (args[2] === "put") objects.set(key, readFileSync(file));
    else if (!objects.has(key)) return { ok: false, said: `\nX [ERROR] The specified key does not exist.\n` };
    else writeFileSync(file, objects.get(key));
    return { ok: true, said: "" };
  };
  return { objects, ran, run, puts: () => ran.filter((a) => a[2] === "put").map((a) => a[3].slice(BUCKET.length + 1)) };
}

async function run(argv, bucket = fakeBucket(), env = {}) {
  const out = [];
  const errors = [];
  const exit = await main(argv, { run: bucket.run, env, print: (l) => out.push(l), printError: (l) => errors.push(l) });
  return { exit, out: out.join("\n"), errors: errors.join("\n"), bucket };
}
const V = "0.1.12";
const keys = (version) => [...fileNames(version), ...FEEDS, SUMS, "release.json"].map((n) => `releases/${version}/${n}`);

describe("the wrangler commands it builds", () => {
  it("put and get: the releases bucket, one object by path, --remote or --local said every time", () => {
    expect(BUCKET).toBe(fixture.api.bucket);
    expect(putArgs("releases/0.1.12/Manualyst-0.1.12-arm64.dmg", "/d/a.dmg")).toEqual(["r2", "object", "put", "manualyst-releases/releases/0.1.12/Manualyst-0.1.12-arm64.dmg", "--file", "/d/a.dmg", "--content-type", "application/x-apple-diskimage", "--remote"]);
    expect(putArgs("latest.json", "/t/x", { local: true, persistTo: "/p" })).toEqual(["r2", "object", "put", "manualyst-releases/latest.json", "--file", "/t/x", "--content-type", "application/json", "--local", "--persist-to", "/p"]);
    expect(getArgs("latest.json", "/t/x", { config: "wrangler.deploy.jsonc" })).toEqual(["r2", "object", "get", "manualyst-releases/latest.json", "--file", "/t/x", "--remote", "--config", "wrangler.deploy.jsonc"]);
    // --persist-to never rides along with --remote.
    expect(putArgs("latest.json", "/t/x", { persistTo: "/p" })).not.toContain("--persist-to");
    expect(putArgs("releases/1.0.0/Manualyst-1.0.0-x64.zip", "/z").slice(6, 8)).toEqual(["--content-type", "application/zip"]);
  });

  it("the script starts wrangler by file with an argv array: no shell, no bare program name, the token only masked", () => {
    const text = readFileSync(join(ROOT, "scripts", "release.mjs"), "utf8");
    expect(text).toContain("spawnSync(process.execPath, [bin, ...args]");
    expect(text).not.toMatch(/shell:\s*true/);
    expect(text).not.toMatch(/\bexec(Sync)?\(/);
    expect(text).not.toMatch(/process\.env\.[A-Z]/);
    // release-core reads no disk and no environment.
    const core = readFileSync(join(ROOT, "scripts", "release-core.mjs"), "utf8");
    expect(core).not.toMatch(/from "node:|process\./);
    expect(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).scripts.release).toBe("node scripts/release.mjs");
  });

  it("the upload cap is wrangler's own number", () => {
    const cli = readFileSync(join(dirname(createRequire(import.meta.url).resolve("wrangler/package.json")), "wrangler-dist", "cli.js"), "utf8");
    expect(cli).toContain(`MAX_UPLOAD_SIZE_BYTES = ${MAX_UPLOAD_BYTES};`);
    // And the words this script reads a missing object by are wrangler's, for a local and a remote get.
    expect(cli.split('UserError$1("The specified key does not exist."').length).toBe(3);
  });
});

describe("where a command works", () => {
  it("every command refuses to run without exactly one of --remote and --local, and reaches nothing", async () => {
    const dist = makeDist(V);
    for (const argv of [["publish", "--dist", dist, "--version", V, "--yes"], ["verify", "--version", V], ["latest", V, "--yes"], ["list"]]) {
      for (const place of [[], ["--remote", "--local"]]) {
        const r = await run([...argv, ...place]);
        expect(r.exit, argv[0]).toBe(64);
        expect(r.errors).toContain("--remote");
        expect(r.bucket.ran).toEqual([]);
      }
    }
    expect((await run(["list", "--remote", "--persist-to", "/tmp/x"])).exit).toBe(64);
  });

  it("a version has one spelling: leading zeros are refused by every command, before anything is reached", async () => {
    for (const v of ["0.1.012", "00.1.12", "0.01.12", "0.1.00"]) {
      const dist = makeDist("0.1.12");
      for (const argv of [["publish", "--dist", dist, "--version", v, "--remote", "--yes"], ["verify", "--version", v, "--remote"], ["latest", v, "--remote", "--yes"]]) {
        const r = await run(argv);
        expect(r.exit, `${argv[0]} ${v}`).toBe(64);
        expect(r.errors, `${argv[0]} ${v}`).toContain("no leading zeros");
        expect(r.bucket.ran, `${argv[0]} ${v}`).toEqual([]);
      }
      expect(isPlainVersion(v), v).toBe(false);
    }
    for (const v of ["0.1.12", "0.0.0", "10.20.30", "0.1.10"]) expect(isPlainVersion(v), v).toBe(true);
    for (const v of [null, undefined, 12, "0.1", "v0.1.12", "0.1.12 "]) expect(isPlainVersion(v), String(v)).toBe(false);
  });

  it("no command, help and an unknown one print the usage; an unknown option is refused", async () => {
    expect((await run([])).exit).toBe(64);
    expect((await run(["help"])).exit).toBe(0);
    expect((await run(["help"])).out).toContain("usage: node scripts/release.mjs");
    expect((await run(["upload", "--local"])).exit).toBe(64);
    expect((await run(["list", "--local", "--force"])).exit).toBe(64);
    expect((await run(["publish", "--local", "--dist"])).exit).toBe(64);
    expect((await run(["publish", "--local", "--dist", "--yes"])).exit).toBe(64);
    expect(() => parseArgs(["list", "--notes", "x"])).toThrow(ReleaseError);
    expect(parseArgs(["latest", "0.1.2", "--remote", "--dry-run"])).toMatchObject({ command: "latest", args: ["0.1.2"], remote: true, local: false, dryRun: true, yes: false });
  });
});

describe("publish", () => {
  it("without --yes it prints the plan and exits 3; with --dry-run it uploads nothing, --yes or not", async () => {
    const dist = makeDist(V);
    const plan = await run(["publish", "--dist", dist, "--version", V, "--remote"]);
    expect(plan.exit).toBe(3);
    expect(plan.errors).toContain("--yes");
    expect(plan.errors).toContain("the real bucket manualyst-releases");
    for (const key of keys(V)) expect(plan.out).toContain(key);
    expect(plan.out).toContain("latest.json  last");
    expect(plan.bucket.puts()).toEqual([]);
    for (const extra of [[], ["--yes"]]) {
      const dry = await run(["publish", "--dist", dist, "--version", V, "--remote", "--dry-run", ...extra]);
      expect(dry.exit).toBe(0);
      expect(dry.out).toContain("dry run: every check passed and nothing was uploaded");
      expect(dry.bucket.puts()).toEqual([]);
      expect(dry.bucket.objects.size).toBe(0);
    }
  });

  it("--yes uploads the seven files, then release.json, then latest.json last, and nothing else from the folder", async () => {
    const dist = makeDist(V);
    const r = await run(["publish", "--dist", dist, "--version", V, "--remote", "--yes", "--config", "wrangler.deploy.jsonc"]);
    expect(r.exit, r.errors).toBe(0);
    expect(r.bucket.puts()).toEqual([...keys(V), "latest.json"]);
    for (const args of r.bucket.ran) {
      expect(args).toContain("--remote");
      expect(args).not.toContain("--local");
      expect(args.slice(-2)).toEqual(["--config", "wrangler.deploy.jsonc"]);
    }
    // The bytes are the folder's; the manifest is one the Worker's own check passes; latest names it.
    for (const name of [...fileNames(V), ...FEEDS, SUMS]) expect(r.bucket.objects.get(`releases/${V}/${name}`).equals(readFileSync(join(dist, name))), name).toBe(true);
    const manifest = JSON.parse(r.bucket.objects.get(`releases/${V}/release.json`).toString());
    expect(checkManifest(manifest, V).files.map((f) => f.name)).toEqual(fileNames(V));
    expect(manifest).toMatchObject({ v: 1, version: V, date: "2026-12-20T18:00:00Z", notes: "What is new.\n\n- One thing." });
    for (const f of manifest.files) expect(f).toEqual({ name: f.name, size: readFileSync(join(dist, f.name)).length, sha256: sha256(readFileSync(join(dist, f.name))) });
    expect(JSON.parse(r.bucket.objects.get("latest.json").toString())).toEqual({ v: 1, version: V });
    expect([...r.bucket.objects.keys()].sort()).toEqual([...keys(V), "latest.json"].sort());
    expect(r.out).toContain(`latest.json now names ${V}`);
  });

  it("the fixture's own date rule: a feed's pub_date instant becomes the manifest's date with a Z", async () => {
    const stored = JSON.parse(fixture.feed.stored).releases[0].updateTo;
    const r = await run(["publish", "--dist", makeDist(V, { pubDate: stored.pub_date, notes: stored.notes }), "--version", V, "--local", "--yes"]);
    const manifest = JSON.parse(r.bucket.objects.get(`releases/${V}/release.json`).toString());
    expect(manifest.date).toBe(fixture.bucket["release.json"].date);
    expect(manifest.notes).toBe(fixture.bucket["release.json"].notes);
    // A local run never names the real bucket's place.
    for (const args of r.bucket.ran) expect(args).not.toContain("--remote");
    const offset = await run(["publish", "--dist", makeDist(V, { pubDate: "2026-12-20T20:00:00+02:00" }), "--version", V, "--local", "--yes"]);
    expect(JSON.parse(offset.bucket.objects.get(`releases/${V}/release.json`).toString()).date).toBe("2026-12-20T18:00:00Z");
  });

  it("refuses, before any upload, a folder that is not exactly a release", async () => {
    const zip = `Manualyst-${V}-arm64.zip`;
    const feedOf = (files, arch = "arm64") => JSON.parse(files[`update-mac-${arch}.json`].toString());
    const setEntry = (files, over, arch = "arm64") => {
      const feed = feedOf(files, arch);
      Object.assign(feed.releases[0].updateTo, over);
      files[`update-mac-${arch}.json`] = Buffer.from(`${JSON.stringify(feed, null, 2)}\n`);
    };
    const cases = {
      "does not hold Manualyst-0.1.12-x64.dmg": (f) => { f[`Manualyst-${V}-x64.dmg`] = null; },
      "does not hold SHA256SUMS.txt": (f) => { f[SUMS] = null; },
      "does not hold update-mac-x64.json": (f) => { f["update-mac-x64.json"] = null; },
      "is empty": (f) => { f[zip] = Buffer.alloc(0); },
      "has another sha256 for": (f) => { f[SUMS] = Buffer.from(Object.entries(f).map(([n, b]) => `${sha256(n === zip ? "other" : b)}  ${n}\n`).join("")); },
      "does not list Manualyst-0.1.12-arm64.dmg": (f) => { f[SUMS] = Buffer.from(Object.entries(f).filter(([n]) => !n.endsWith("arm64.dmg")).map(([n, b]) => `${sha256(b)}  ${n}\n`).join("")); },
      "which is not a file of release": (f) => { f[SUMS] = Buffer.from(`${Object.entries(f).map(([n, b]) => `${sha256(b)}  ${n}\n`).join("")}${"0".repeat(64)}  Manualyst-0.1.11-arm64.dmg\n`); },
      'is not "<sha256>  <file>"': (f) => { f[SUMS] = Buffer.from("sums\n"); },
      "canonical address": (f) => setEntry(f, { url: `https://github.com/example/releases/download/v${V}/${zip}` }),
      "the feed is not this version's": (f) => { const feed = feedOf(f); feed.currentRelease = "0.1.11"; f["update-mac-arm64.json"] = Buffer.from(JSON.stringify(feed)); },
      "update-mac-x64.json has another sha256 or size": (f) => setEntry(f, { size: 5 }, "x64"),
      "update-mac-arm64.json has another sha256 or size": (f) => setEntry(f, { sha256: "0".repeat(64) }),
      "has no pub_date": (f) => setEntry(f, { pub_date: undefined }),
      "do not carry the same date and notes": (f) => setEntry(f, { notes: "Other notes." }, "x64"),
      "the same date and notes": (f) => setEntry(f, { pub_date: "2026-12-21T18:00:00+00:00" }, "x64"),
      "the feed's notes are too long": (f) => { setEntry(f, { notes: "x".repeat(1501) }); setEntry(f, { notes: "x".repeat(1501) }, "x64"); },
      "the feed is not JSON": (f) => { f["update-mac-arm64.json"] = Buffer.from("{"); },
    };
    for (const [says, change] of Object.entries(cases)) {
      const r = await run(["publish", "--dist", makeDist(V, { change }), "--version", V, "--remote", "--yes"]);
      expect(r.exit, says).toBe(1);
      expect(r.errors, says).toContain(says);
      expect(r.bucket.ran, says).toEqual([]);
    }
    // A folder for another version, a version that is not one, a folder that is not there.
    expect((await run(["publish", "--dist", makeDist("0.1.11"), "--version", V, "--remote", "--yes"])).errors).toContain("does not hold");
    expect((await run(["publish", "--dist", makeDist(V), "--version", "v0.1.12", "--remote", "--yes"])).exit).toBe(64);
    expect((await run(["publish", "--version", V, "--remote", "--yes"])).exit).toBe(64);
    expect((await run(["publish", "--dist", join(scratch, "nowhere"), "--version", V, "--remote", "--yes"])).errors).toContain("cannot be read");
  });

  it("refuses a file over wrangler's cap, a release that is already there, and moving latest back", async () => {
    // The cap, with a stand-in for the disk: no test writes 300 MiB.
    const dist = makeDist(V);
    const printed = [];
    const big = `Manualyst-${V}-x64.dmg`;
    const io = {
      print: (l) => printed.push(l),
      dist: { list: async () => readdirSync(dist), read: async (n) => readFileSync(join(dist, n), "utf8"), digest: async (n) => ({ size: n === big ? MAX_UPLOAD_BYTES + 1 : 10, sha256: "0".repeat(64) }) },
      put: async () => { throw new Error("no upload expected"); },
      getText: async () => null,
    };
    await expect(runRelease(parseArgs(["publish", "--dist", dist, "--version", V, "--remote", "--yes"]), io)).rejects.toThrow(/wrangler uploads at most 314\.6 MB a file/);

    const first = await run(["publish", "--dist", dist, "--version", V, "--remote", "--yes"]);
    expect(first.exit).toBe(0);
    const before = new Map(first.bucket.objects);
    const again = await run(["publish", "--dist", makeDist(V, { notes: "Changed." }), "--version", V, "--remote", "--yes"], fakeBucket(first.bucket.objects));
    expect(again.exit).toBe(1);
    expect(again.errors).toContain("already in the bucket, and a release is never replaced");
    expect(again.bucket.puts()).toEqual([]);
    const older = await run(["publish", "--dist", makeDist("0.1.11"), "--version", "0.1.11", "--remote", "--yes"], fakeBucket(first.bucket.objects));
    expect(older.exit).toBe(1);
    expect(older.errors).toContain("a publish only moves latest forward");
    expect(older.bucket.puts()).toEqual([]);
    expect(first.bucket.objects).toEqual(before);
    // A newer one goes through and takes latest.
    const newer = await run(["publish", "--dist", makeDist("0.2.0"), "--version", "0.2.0", "--remote", "--yes"], fakeBucket(first.bucket.objects));
    expect(newer.exit, newer.errors).toBe(0);
    expect(newer.out).toContain("after 0.1.12");
    expect(JSON.parse(first.bucket.objects.get("latest.json").toString()).version).toBe("0.2.0");
    expect(isNewer("0.10.0", "0.9.9")).toBe(true);
    expect(isNewer("1.0.0", "1.0.0")).toBe(false);
    expect(isNewer("0.1.9", "0.1.10")).toBe(false);
  });

  it("an upload that fails stops the publish before latest.json, and wrangler's words are printed without the token", async () => {
    const bucket = fakeBucket();
    const inner = bucket.run;
    bucket.run = (args) => (args[2] === "put" && args[3].endsWith("release.json") ? { ok: false, said: `Authentication error for ${TOKEN}` } : inner(args));
    const r = await run(["publish", "--dist", makeDist(V), "--version", V, "--remote", "--yes"], bucket, { CLOUDFLARE_API_TOKEN: TOKEN });
    expect(r.exit).toBe(1);
    expect(r.errors).toContain("wrangler r2 object put releases/0.1.12/release.json failed");
    expect(r.errors).toContain("[hidden]");
    expect(r.errors + r.out).not.toContain(TOKEN);
    expect(bucket.objects.has("latest.json")).toBe(false);
    expect(bucket.objects.has(`releases/${V}/release.json`)).toBe(false);
    expect(JSON.stringify(bucket.ran)).not.toContain(TOKEN);
    // A get that fails for another reason than a missing object is an error, never "not there".
    const down = fakeBucket();
    down.run = () => ({ ok: false, said: "fetch failed" });
    const failed = await run(["list", "--remote"], down);
    expect(failed.exit).toBe(1);
    expect(failed.errors).toContain("wrangler r2 object get latest.json failed");
    // An unexpected failure prints its kind, not its message.
    const thrown = fakeBucket();
    thrown.run = () => { throw new TypeError(`boom ${TOKEN}`); };
    expect((await run(["list", "--remote"], thrown)).errors).toBe("release: unexpected TypeError");
  });
});

describe("verify, latest and list", () => {
  async function published(...versions) {
    const bucket = fakeBucket();
    const dists = {};
    for (const v of versions) {
      dists[v] = makeDist(v);
      expect((await run(["publish", "--dist", dists[v], "--version", v, "--remote", "--yes"], bucket)).exit).toBe(0);
    }
    bucket.ran.length = 0;
    return { bucket, dists };
  }

  it("verify gets every object back and compares it: with the manifest, the feeds, the sums and the folder", async () => {
    const { bucket, dists } = await published(V);
    const ok = await run(["verify", "--version", V, "--remote", "--dist", dists[V]], bucket);
    expect(ok.exit, ok.errors).toBe(0);
    expect(ok.out).toContain("verified release 0.1.12: it is the latest");
    expect(ok.out).toContain("the folder's seven files are the bucket's");
    expect(bucket.puts()).toEqual([]);
    expect(new Set(bucket.ran.map((a) => a[3].slice(BUCKET.length + 1)))).toEqual(new Set([...keys(V), "latest.json"]));
    expect((await run(["verify", "--version", "0.1.99", "--remote"], bucket)).errors).toContain("holds no release 0.1.99");
    expect((await run(["verify", "--remote"], bucket)).exit).toBe(64);

    const breaks = {
      "is not the file the manifest describes": (o) => o.set(`releases/${V}/Manualyst-${V}-x64.zip`, Buffer.from("tampered")),
      "Manualyst-0.1.12-arm64.dmg is not in the bucket": (o) => o.delete(`releases/${V}/Manualyst-${V}-arm64.dmg`),
      "update-mac-x64.json is not in the bucket": (o) => o.delete(`releases/${V}/update-mac-x64.json`),
      "canonical address": (o) => o.set(`releases/${V}/update-mac-arm64.json`, Buffer.from(o.get(`releases/${V}/update-mac-arm64.json`).toString().replace("api.manualyst.com", "example.com"))),
      "SHA256SUMS.txt is not in the bucket": (o) => o.delete(`releases/${V}/${SUMS}`),
      "has another sha256 for update-mac-arm64.json": (o) => o.set(`releases/${V}/update-mac-arm64.json`, Buffer.from(`${o.get(`releases/${V}/update-mac-arm64.json`).toString()}\n`)),
      "release.json in the bucket: the manifest": (o) => o.set(`releases/${V}/release.json`, Buffer.from(JSON.stringify({ v: 1, version: V }))),
      "release.json in the bucket is not JSON": (o) => o.set(`releases/${V}/release.json`, Buffer.from("{")),
      "The manifest's date or notes are not the feeds'": (o) => o.set(`releases/${V}/release.json`, Buffer.from(JSON.stringify({ ...JSON.parse(o.get(`releases/${V}/release.json`).toString()), notes: "Other." }))),
    };
    for (const [says, change] of Object.entries(breaks)) {
      const objects = new Map(bucket.objects);
      change(objects);
      const r = await run(["verify", "--version", V, "--remote"], fakeBucket(objects));
      expect(r.exit, says).toBe(1);
      expect(r.errors, says).toContain(says);
    }
    // Against a folder that is not the one published.
    const other = await run(["verify", "--version", V, "--remote", "--dist", makeDist(V, { notes: "Rebuilt." })], bucket);
    expect(other.exit).toBe(1);
    expect(other.errors).toContain("in the folder is not the object in the bucket");
    // Each file is compared by its own bytes, not through the sums: a folder with the bucket's sums and
    // another dmg is caught by the dmg, and one that differs only in its sums by the sums.
    const sums = bucket.objects.get(`releases/${V}/${SUMS}`);
    const dmg = `Manualyst-${V}-arm64.dmg`;
    const swapped = await run(["verify", "--version", V, "--remote", "--dist", makeDist(V, { change: (f) => { f[dmg] = Buffer.from("another build"); f[SUMS] = sums; } })], bucket);
    expect(swapped.exit).toBe(1);
    expect(swapped.errors).toBe(`${dmg} in the folder is not the object in the bucket.`);
    const resummed = await run(["verify", "--version", V, "--remote", "--dist", makeDist(V, { change: (f) => { f[SUMS] = Buffer.concat([sums, Buffer.from("\n")]); } })], bucket);
    expect(resummed.exit).toBe(1);
    expect(resummed.errors).toBe(`${SUMS} in the folder is not the object in the bucket.`);
  });

  it("latest points latest.json at a release that is there (a rollback), with --yes, and --dry-run uploads nothing", async () => {
    const { bucket } = await published("0.1.11", V);
    expect(JSON.parse(bucket.objects.get("latest.json").toString()).version).toBe(V);
    const plan = await run(["latest", "0.1.11", "--remote"], bucket);
    expect(plan.exit).toBe(3);
    expect(plan.out).toContain("latest.json names 0.1.12; it would name 0.1.11");
    for (const extra of [[], ["--yes"]]) {
      const dry = await run(["latest", "0.1.11", "--remote", "--dry-run", ...extra], bucket);
      expect(dry.exit).toBe(0);
      expect(dry.out).toContain("dry run: nothing was uploaded");
    }
    expect(bucket.puts()).toEqual([]);
    const back = await run(["latest", "0.1.11", "--remote", "--yes"], bucket);
    expect(back.exit).toBe(0);
    expect(bucket.puts()).toEqual(["latest.json"]);
    expect(bucket.objects.get("latest.json").toString()).toBe('{"v":1,"version":"0.1.11"}\n');
    expect((await run(["verify", "--version", V, "--remote"], bucket)).out).toContain("verified release 0.1.12: latest.json names 0.1.11");
    expect((await run(["latest", "0.1.11", "--remote", "--yes"], bucket)).out).toContain("already names 0.1.11; nothing was changed");
    // Never a release that is not there, or whose manifest the Worker would refuse.
    bucket.ran.length = 0;
    const none = await run(["latest", "0.1.99", "--remote", "--yes"], bucket);
    expect(none.exit).toBe(1);
    expect(none.errors).toContain("holds no release 0.1.99");
    bucket.objects.set(`releases/${V}/release.json`, Buffer.from(JSON.stringify({ v: 1, version: V, files: [] })));
    expect((await run(["latest", V, "--remote", "--yes"], bucket)).exit).toBe(1);
    expect(bucket.puts()).toEqual([]);
    for (const argv of [["latest", "--remote", "--yes"], ["latest", "newest", "--remote", "--yes"], ["latest", V, "0.1.11", "--remote", "--yes"]]) expect((await run(argv, bucket)).exit).toBe(64);
  });

  it("list shows what latest.json names and that release's files, and says what it cannot show", async () => {
    expect((await run(["list", "--remote"])).out).toBe("latest.json: none (no release yet)");
    const { bucket } = await published(V);
    const r = await run(["list", "--remote"], bucket);
    expect(r.exit).toBe(0);
    expect(r.out).toContain("latest.json names 0.1.12");
    for (const name of fileNames(V)) expect(r.out).toContain(name);
    expect(r.out).toContain("Older releases are not listed");
    expect(bucket.puts()).toEqual([]);
    bucket.objects.set("latest.json", Buffer.from('{"v":1,"version":"0.3.0"}'));
    expect((await run(["list", "--remote"], bucket)).errors).toContain("the bucket holds no manifest for it");
    bucket.objects.set("latest.json", Buffer.from('{"v":1,"version":"newest"}'));
    expect((await run(["list", "--remote"], bucket)).errors).toContain("latest.json does not name a version");
  });

  it("sums: shasum's two forms of a line, and nothing that could be a path", () => {
    const h = "a".repeat(64);
    expect([...parseSums(`${h}  one.zip\n${h} *two.dmg\n\n`)]).toEqual([["one.zip", h], ["two.dmg", h]]);
    for (const bad of [`${h}  ../one.zip`, `${h}  a/b.zip`, `${h.slice(1)}  one.zip`, `${h.toUpperCase()}  one.zip`, `${h}  one.zip\n${h}  one.zip`]) expect(() => parseSums(bad), bad).toThrow(ReleaseError);
  });
});

describe("a real run against wrangler's local R2", () => {
  const dir = mkdtempSync(join(scratch, "wrangler-"));
  const wranglerBin = join(dirname(createRequire(import.meta.url).resolve("wrangler/package.json")), "bin", "wrangler.js");
  // No credentials reach these children: everything is --local.
  const env = { PATH: process.env.PATH, HOME: dir, TMPDIR: dir, CI: "true", WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true", CLOUDFLARE_API_TOKEN: TOKEN };
  const release = (...args) => spawnSync(process.execPath, [join(ROOT, "scripts", "release.mjs"), ...args, "--local", "--persist-to", dir], { cwd: ROOT, env, encoding: "utf8" });
  const object = (key) => spawnSync(process.execPath, [wranglerBin, "r2", "object", "get", `${BUCKET}/${key}`, "--pipe", "--local", "--persist-to", dir], { cwd: ROOT, env, encoding: "utf8" });

  it("publish, verify, list and a rollback do what they say, and the token is never printed", () => {
    const outputs = [];
    const run = (...args) => {
      const r = release(...args);
      outputs.push(r.stdout, r.stderr);
      return r;
    };
    expect(run("list").stdout.trim()).toBe("latest.json: none (no release yet)");
    const dist = makeDist("0.1.11");
    expect(run("publish", "--dist", dist, "--version", "0.1.11").status).toBe(3);
    expect(run("publish", "--dist", dist, "--version", "0.1.11", "--dry-run", "--yes").status).toBe(0);
    expect(object("latest.json").status).not.toBe(0);
    const first = run("publish", "--dist", dist, "--version", "0.1.11", "--yes");
    expect(first.status, first.stderr).toBe(0);
    expect(object("latest.json").stdout).toBe('{"v":1,"version":"0.1.11"}\n');
    expect(object("releases/0.1.11/Manualyst-0.1.11-arm64.dmg").stdout).toBe("the bytes of Manualyst-0.1.11-arm64.dmg");
    expect(checkManifest(JSON.parse(object("releases/0.1.11/release.json").stdout), "0.1.11").files).toHaveLength(4);
    const verified = run("verify", "--version", "0.1.11", "--dist", dist);
    expect(verified.status, verified.stderr).toBe(0);
    expect(verified.stdout).toContain("verified release 0.1.11: it is the latest");
    expect(run("publish", "--dist", dist, "--version", "0.1.11", "--yes").status).toBe(1);
    const second = run("publish", "--dist", makeDist(V), "--version", V, "--yes");
    expect(second.status, second.stderr).toBe(0);
    expect(run("list").stdout).toContain("latest.json names 0.1.12");
    expect(run("latest", "0.1.11", "--yes").stdout).toContain("latest.json now names 0.1.11");
    expect(object("latest.json").stdout).toBe('{"v":1,"version":"0.1.11"}\n');
    expect(run("verify", "--version", "0.1.99").status).toBe(1);
    expect(outputs.join("\n")).not.toContain(TOKEN);
    // The temporary folder objects were fetched into is removed after every command.
    expect(readdirSync(dir).filter((n) => n.startsWith("manualyst-release-"))).toEqual([]);
    // About 60 wrangler processes, a second each on a quiet machine and several on a busy one.
  }, 300_000);
});
