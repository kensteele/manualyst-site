// release.mjs: the owner's release commands for the private bucket manualyst-releases (#192: publish,
// verify, latest, list; release-core.mjs has what each does). It reaches R2 only through the project's own
// wrangler (`r2 object put` and `get`, one object a call), started with an argv array, never a shell, and
// always with an explicit --remote or --local: the docs disagree about wrangler's default. Wrangler reads
// CLOUDFLARE_API_TOKEN from the environment by itself: this script never reads it for use, never puts it
// on argv and never prints it. Files are hashed as streams and uploaded by path, so a 120 MB file is
// never held in memory.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { pathToFileURL } from "node:url";
import { scrub } from "./admin.mjs";
import { BUCKET, ReleaseError, USAGE, parseArgs, runRelease } from "./release-core.mjs";

const ROOT = join(import.meta.dirname, "..");
/** What wrangler says, locally and remotely, for an object that is not there (its own UserError). */
const MISSING = "The specified key does not exist";

// --config names the wrangler file with the real account's settings (the committed one holds placeholders).
function where({ local = false, persistTo = null, config = null } = {}) {
  return [local ? "--local" : "--remote", ...(local && persistTo ? ["--persist-to", persistTo] : []), ...(config ? ["--config", config] : [])];
}

const contentType = (key) => (key.endsWith(".json") ? "application/json" : key.endsWith(".txt") ? "text/plain; charset=utf-8" : key.endsWith(".dmg") ? "application/x-apple-diskimage" : "application/zip");

/** The argv (after `wrangler`) that uploads one file as one object. */
export function putArgs(key, file, target = {}) {
  return ["r2", "object", "put", `${BUCKET}/${key}`, "--file", file, "--content-type", contentType(key), ...where(target)];
}

/** The argv (after `wrangler`) that writes one object into a file. */
export function getArgs(key, file, target = {}) {
  return ["r2", "object", "get", `${BUCKET}/${key}`, "--file", file, ...where(target)];
}

/** Runs the project's own wrangler, by its file: never a bare name looked up on PATH. Answers {ok, said}. */
function wrangler(args) {
  const pkg = createRequire(import.meta.url).resolve("wrangler/package.json");
  const bin = join(dirname(pkg), "bin", "wrangler.js");
  const r = spawnSync(process.execPath, [bin, ...args], {
    cwd: ROOT,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  return { ok: !r.error && r.status === 0, said: `${r.stderr || ""}\n${r.stdout || ""}` };
}

async function digestFile(path) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return { size: statSync(path).size, sha256: hash.digest("hex") };
}

/**
 * The `io` release-core needs, built on wrangler and the disk. `run` and `print` can be replaced in
 * tests; neither is a flag or an env var. `close` removes the temporary folder objects are fetched into.
 */
export function makeIo(parsed, { run = wrangler, env = process.env, print = console.log } = {}) {
  const target = { local: parsed.local, persistTo: parsed.persistTo, config: parsed.config };
  const dist = parsed.dist === null ? null : resolve(parsed.dist);
  let temp = null;
  let n = 0;
  /** A new path in a folder of our own, made empty: a fetched object never lands beside anything else. */
  const tempFile = () => {
    if (temp === null) temp = mkdtempSync(join(tmpdir(), "manualyst-release-"));
    return join(temp, `object-${++n}`);
  };
  // Wrangler's last words, as they are: main cuts every secret out of an error before it prints one.
  const failed = (what, said) => new ReleaseError(`wrangler ${what} failed:\n${said.trim().split("\n").slice(-12).join("\n")}`);
  /** Fetches one object into a temporary file: its path, or null when the bucket has no such object. */
  const fetchObject = (key) => {
    const file = tempFile();
    const r = run(getArgs(key, file, target));
    if (r.ok) return file;
    if (r.said.includes(MISSING)) return null;
    throw failed(`r2 object get ${key}`, r.said);
  };
  /** A file of the dist folder by its plain name: never a path that leaves the folder. */
  const inDist = (name) => {
    if (dist === null) throw new ReleaseError("This needs --dist <folder>.", 64);
    if (name !== String(name).replace(/[/\\]/g, "") || name.startsWith(".")) throw new ReleaseError(`Not a file name: ${name}`);
    return join(dist, name);
  };
  return {
    print: (line) => print(scrub(line, env)),
    dist: {
      list: async () => {
        if (dist === null) throw new ReleaseError("This needs --dist <folder>.", 64);
        try {
          return readdirSync(dist, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name);
        } catch {
          throw new ReleaseError(`The folder ${parsed.dist} cannot be read.`);
        }
      },
      read: async (name) => readFileSync(inDist(name), "utf8"),
      digest: async (name) => digestFile(inDist(name)),
    },
    put: async (key, { file, text }) => {
      let from;
      if (text !== undefined) {
        from = tempFile();
        writeFileSync(from, text);
      } else from = inDist(file);
      const r = run(putArgs(key, from, target));
      if (!r.ok) throw failed(`r2 object put ${key}`, r.said);
    },
    getText: async (key) => {
      const file = fetchObject(key);
      return file === null ? null : readFileSync(file, "utf8");
    },
    digest: async (key) => {
      const file = fetchObject(key);
      if (file === null) return null;
      const d = await digestFile(file);
      // A release's files are large: each goes as soon as it is hashed, not at the end.
      rmSync(file, { force: true });
      return d;
    },
    close: () => {
      if (temp !== null) rmSync(temp, { recursive: true, force: true });
    },
  };
}

export async function main(argv, deps = {}) {
  const print = deps.print || console.log;
  const printError = deps.printError || console.error;
  let io = null;
  try {
    const parsed = parseArgs(argv);
    if (!parsed.command || parsed.command === "help") {
      print(USAGE);
      return parsed.command ? 0 : 64;
    }
    io = makeIo(parsed, deps);
    await runRelease(parsed, io);
    return 0;
  } catch (err) {
    if (err instanceof ReleaseError) {
      printError(scrub(err.message, deps.env || process.env));
      return err.exit;
    }
    // Not the message: an unexpected error could carry anything.
    printError(`release: unexpected ${err && err.constructor ? err.constructor.name : "error"}`);
    return 1;
  } finally {
    if (io) io.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main(process.argv.slice(2)));
