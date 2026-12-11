// release-core.mjs: what the release commands do (#192: publish, verify, latest, list), with no knowledge
// of how the bucket or the disk is reached: release.mjs hands it `io` (the dist folder's files, put and
// get on the bucket, print), and the tests hand it an in-memory bucket or the Worker's own. Everything it
// uploads is first held to the checks the Worker serves by (src/releases.mjs), so a release these
// commands accept is one the routes answer. The order of a publish is the point: the files, then
// release.json, then latest.json last, so a release appears whole or not at all. This file reads no disk
// and no environment.
import { ARCHES, NOTES_MAX_CHARS, VERSION_PATTERN, checkFeedText, checkLatest, checkManifest, feedName, fileNames, releaseKey, zipName } from "../src/releases.mjs";

export class ReleaseError extends Error {
  constructor(message, exit = 1) {
    super(message);
    this.exit = exit;
  }
}
/** A command that uploads without --yes: exit 3, after the plan was printed. */
const needsYes = (what) => new ReleaseError(`${what}\nNothing was uploaded. Run it again with --yes to do it.`, 3);
const usage = (message) => new ReleaseError(message, 64);

export const BUCKET = "manualyst-releases";
export const SUMS = "SHA256SUMS.txt";
/** Wrangler's own cap for one `r2 object put` (MAX_UPLOAD_SIZE_BYTES in wrangler 4.173.1: 300 MiB). */
export const MAX_UPLOAD_BYTES = 314572800;

export const USAGE = `usage: node scripts/release.mjs <command> (--remote | --local [--persist-to <dir>]) [--config <wrangler config>]
  publish --dist <folder> --version x.y.z [--yes] [--dry-run]
                         check the folder's seven files, then upload them, release.json and, last, latest.json
  verify --version x.y.z [--dist <folder>]
                         get every object of a release back and compare it with its manifest (and the folder)
  latest <version> [--yes] [--dry-run]
                         point latest.json at a release that is already there (a rollback)
  list                   what latest.json names, and that release's files
Every command says where it works: --remote is the real bucket ${BUCKET}, --local is wrangler's local
state (tests, and trying a command). There is no default. Without --yes, publish and latest only print
what they would do (exit 3); --dry-run uploads nothing whatever else is given.
The seven files: Manualyst-<version>-<arm64|x64>.<dmg|zip>, update-mac-<arm64|x64>.json and ${SUMS}.
Nothing else in the folder is read or uploaded.`;

/** Splits argv into the command, its positional arguments and its options. */
export function parseArgs(argv) {
  const out = { command: null, args: [], dist: null, version: null, remote: false, local: false, persistTo: null, config: null, yes: false, dryRun: false };
  const valued = { "--dist": "dist", "--version": "version", "--persist-to": "persistTo", "--config": "config" };
  const flags = { "--remote": "remote", "--local": "local", "--yes": "yes", "--dry-run": "dryRun" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (Object.hasOwn(flags, a)) out[flags[a]] = true;
    else if (Object.hasOwn(valued, a)) {
      if (i + 1 >= argv.length || argv[i + 1].startsWith("--")) throw usage(`${a} needs a value`);
      out[valued[a]] = argv[++i];
    } else if (a.startsWith("-")) throw usage(`unknown option ${a}`);
    else if (out.command === null) out.command = a;
    else out.args.push(a);
  }
  return out;
}

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
/** The sha256 and size of a small text, as the bucket would hold it (UTF-8). */
async function digestText(text) {
  const bytes = new TextEncoder().encode(text);
  return { size: bytes.byteLength, sha256: hex(await crypto.subtle.digest("SHA-256", bytes)) };
}
const sameDigest = (a, b) => a.size === b.size && a.sha256 === b.sha256;
const versionNumbers = (v) => v.split(".").map(Number);
/** Whether version `a` is newer than `b`. */
export function isNewer(a, b) {
  const [x, y] = [versionNumbers(a), versionNumbers(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;

/** SHA256SUMS.txt as a map of name to hash: lines of "<64 hex>  <name>", as shasum writes them. */
export function parseSums(text) {
  const sums = new Map();
  for (const line of String(text).split("\n")) {
    if (line.trim() === "") continue;
    const m = /^([0-9a-f]{64}) [ *]([^\s/\\]+)$/.exec(line);
    if (!m) throw new ReleaseError(`${SUMS} has a line that is not "<sha256>  <file>".`);
    if (sums.has(m[2])) throw new ReleaseError(`${SUMS} lists ${m[2]} twice.`);
    sums.set(m[2], m[1]);
  }
  return sums;
}

/** The six names SHA256SUMS.txt lists: the four files and the two feeds. */
const summed = (version) => [...fileNames(version), ...ARCHES.map(feedName)];

/** Holds a release's sums to its six files: each one listed with its own hash, and nothing else listed. */
function checkSums(sums, digests, version) {
  const names = summed(version);
  for (const name of names) {
    if (!sums.has(name)) throw new ReleaseError(`${SUMS} does not list ${name}.`);
    if (sums.get(name) !== digests.get(name).sha256) throw new ReleaseError(`${SUMS} has another sha256 for ${name} than the file has.`);
  }
  for (const name of sums.keys()) if (!names.includes(name)) throw new ReleaseError(`${SUMS} lists ${name}, which is not a file of release ${version}.`);
}

/**
 * Holds the two feeds to the release: each is this version's feed for its zip at the canonical address
 * (the Worker's own check), with that zip's sha256 and size, and both carry one date and the same notes.
 * Returns {date, notes} for the manifest.
 */
function checkFeeds(feeds, digests, version) {
  let date = null;
  let notes = null;
  for (const arch of ARCHES) {
    let entry;
    try {
      entry = checkFeedText(feeds.get(arch), version, arch);
    } catch (err) {
      throw new ReleaseError(`${feedName(arch)}: ${err.message}.`);
    }
    const zip = digests.get(zipName(version, arch));
    if (entry.sha256 !== zip.sha256 || entry.size !== zip.size) throw new ReleaseError(`${feedName(arch)} has another sha256 or size than ${zipName(version, arch)}.`);
    const at = typeof entry.pub_date === "string" ? Date.parse(entry.pub_date) : NaN;
    if (Number.isNaN(at)) throw new ReleaseError(`${feedName(arch)} has no pub_date: the release's date comes from it.`);
    const feedNotes = entry.notes === undefined ? "" : entry.notes;
    if (date !== null && (at !== date || feedNotes !== notes)) throw new ReleaseError("The two feeds do not carry the same date and notes.");
    date = at;
    notes = feedNotes;
  }
  if (notes.length > NOTES_MAX_CHARS) throw new ReleaseError(`The notes are longer than ${NOTES_MAX_CHARS} characters.`);
  // The instant of pub_date, written as the contract writes a time: seconds, with a Z.
  return { date: new Date(date).toISOString().replace(/\.\d{3}Z$/, "Z"), notes };
}

/**
 * A version in its one spelling: x.y.z with no leading zeros. "0.1.012" passes the pattern and is the
 * same release as "0.1.12" to every comparison, so it would be a second set of keys for one release.
 */
export const isPlainVersion = (v) => typeof v === "string" && VERSION_PATTERN.test(v) && v.split(".").every((part) => String(Number(part)) === part);

function versionOption(parsed) {
  if (!isPlainVersion(parsed.version)) throw usage("give --version x.y.z (numbers with no leading zeros)");
  return parsed.version;
}

/** JSON out of the bucket, or null when the object is not there. A broken one is an error that names it. */
async function bucketJson(io, key) {
  const text = await io.getText(key);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ReleaseError(`${key} in the bucket is not JSON.`);
  }
}

/** The version latest.json names now, or null when there is none yet. */
async function currentLatest(io) {
  const value = await bucketJson(io, "latest.json");
  if (value === null) return null;
  try {
    return checkLatest(value);
  } catch (err) {
    throw new ReleaseError(`The bucket's ${err.message}.`);
  }
}

/** A release's manifest as the bucket holds it, checked; null when there is no such release. */
async function storedManifest(io, version) {
  const value = await bucketJson(io, releaseKey(version, "release.json"));
  if (value === null) return null;
  try {
    return checkManifest(value, version);
  } catch (err) {
    throw new ReleaseError(`${releaseKey(version, "release.json")} in the bucket: ${err.message}.`);
  }
}

const latestText = (version) => `${JSON.stringify({ v: 1, version })}\n`;

const commands = {
  async publish(io, parsed) {
    const version = versionOption(parsed);
    if (parsed.dist === null) throw usage("give --dist <folder>");
    if (parsed.args.length) throw usage("publish takes no other argument");
    const names = [...summed(version), SUMS];
    const present = new Set(await io.dist.list());
    const missing = names.filter((n) => !present.has(n));
    if (missing.length) throw new ReleaseError(`The folder does not hold ${missing.join(", ")}. A release is these seven files: ${names.join(", ")}.`);

    // Every hash and size is computed here, from the bytes that will be uploaded: nothing is taken on trust.
    const digests = new Map();
    for (const name of summed(version)) {
      const d = await io.dist.digest(name);
      if (!Number.isSafeInteger(d.size) || d.size <= 0) throw new ReleaseError(`${name} is empty.`);
      if (d.size > MAX_UPLOAD_BYTES) throw new ReleaseError(`${name} is ${mb(d.size)}: wrangler uploads at most ${mb(MAX_UPLOAD_BYTES)} a file. README.md, "Releases", says what to use instead.`);
      digests.set(name, d);
    }
    const sumsText = await io.dist.read(SUMS);
    checkSums(parseSums(sumsText), digests, version);
    const feeds = new Map();
    for (const arch of ARCHES) feeds.set(arch, await io.dist.read(feedName(arch)));
    const { date, notes } = checkFeeds(feeds, digests, version);
    const manifest = { v: 1, version, date, notes, files: fileNames(version).map((name) => ({ name, size: digests.get(name).size, sha256: digests.get(name).sha256 })) };
    try {
      checkManifest(manifest, version);
    } catch (err) {
      throw new ReleaseError(`The manifest would not pass the Worker's check: ${err.message}.`);
    }

    // What the bucket holds now. A release is never replaced, and latest never moves back by a publish.
    if ((await io.getText(releaseKey(version, "release.json"))) !== null) {
      throw new ReleaseError(`Release ${version} is already in the bucket, and a release is never replaced. To point latest.json at it: latest ${version} --yes.`);
    }
    const current = await currentLatest(io);
    if (current !== null && !isNewer(version, current)) {
      throw new ReleaseError(`latest.json names ${current}, which is not older than ${version}: a publish only moves latest forward.`);
    }

    io.print(`release ${version}, dated ${date}${current === null ? " (the bucket's first)" : `, after ${current}`}`);
    for (const name of summed(version)) io.print(`  ${releaseKey(version, name)}  ${digests.get(name).size} bytes  sha256 ${digests.get(name).sha256}`);
    io.print(`  ${releaseKey(version, SUMS)}`);
    io.print(`  ${releaseKey(version, "release.json")}  (${manifest.files.length} files, notes of ${notes.length} characters)`);
    io.print("  latest.json  last, so the release appears whole");
    if (parsed.dryRun) {
      io.print("dry run: every check passed and nothing was uploaded");
      return;
    }
    if (!parsed.yes) throw needsYes(`This uploads release ${version} to ${parsed.remote ? `the real bucket ${BUCKET}` : "wrangler's local bucket"} and makes it the latest.`);

    for (const name of [...summed(version), SUMS]) {
      await io.put(releaseKey(version, name), { file: name });
      io.print(`uploaded ${releaseKey(version, name)}`);
    }
    await io.put(releaseKey(version, "release.json"), { text: `${JSON.stringify(manifest, null, 2)}\n` });
    io.print(`uploaded ${releaseKey(version, "release.json")}`);
    await io.put("latest.json", { text: latestText(version) });
    io.print(`latest.json now names ${version}`);
  },

  async verify(io, parsed) {
    const version = versionOption(parsed);
    if (parsed.args.length) throw usage("verify takes no other argument");
    const manifest = await storedManifest(io, version);
    if (manifest === null) throw new ReleaseError(`The bucket holds no release ${version} (no ${releaseKey(version, "release.json")}).`);
    const expected = fileNames(version);
    if (manifest.files.length !== expected.length) throw new ReleaseError(`The manifest lists ${manifest.files.length} files, not the ${expected.length} of a release.`);
    // Every object comes back and is hashed again: what a person would download is what was built.
    const digests = new Map();
    for (const f of manifest.files) {
      const got = await io.digest(releaseKey(version, f.name));
      if (got === null) throw new ReleaseError(`${releaseKey(version, f.name)} is not in the bucket.`);
      if (!sameDigest(got, f)) throw new ReleaseError(`${releaseKey(version, f.name)} is not the file the manifest describes (its sha256 or size differs).`);
      digests.set(f.name, got);
      io.print(`ok  ${f.name}  ${got.size} bytes`);
    }
    const feeds = new Map();
    for (const arch of ARCHES) {
      const text = await io.getText(releaseKey(version, feedName(arch)));
      if (text === null) throw new ReleaseError(`${releaseKey(version, feedName(arch))} is not in the bucket.`);
      feeds.set(arch, text);
      digests.set(feedName(arch), await digestText(text));
    }
    const fromFeeds = checkFeeds(feeds, digests, version);
    if (fromFeeds.date !== manifest.date || fromFeeds.notes !== manifest.notes) throw new ReleaseError("The manifest's date or notes are not the feeds'.");
    for (const arch of ARCHES) io.print(`ok  ${feedName(arch)}`);
    const sumsText = await io.getText(releaseKey(version, SUMS));
    if (sumsText === null) throw new ReleaseError(`${releaseKey(version, SUMS)} is not in the bucket.`);
    checkSums(parseSums(sumsText), digests, version);
    io.print(`ok  ${SUMS}`);
    if (parsed.dist !== null) {
      // And against the folder it was published from, when that is at hand.
      for (const name of summed(version)) {
        if (!sameDigest(await io.dist.digest(name), digests.get(name))) throw new ReleaseError(`${name} in the folder is not the object in the bucket.`);
      }
      if ((await io.dist.read(SUMS)) !== sumsText) throw new ReleaseError(`${SUMS} in the folder is not the object in the bucket.`);
      io.print("ok  the folder's seven files are the bucket's");
    }
    const current = await currentLatest(io);
    io.print(`verified release ${version}: ${current === version ? "it is the latest" : `latest.json names ${current === null ? "nothing yet" : current}`}`);
  },

  async latest(io, parsed) {
    const version = parsed.args[0];
    if (parsed.args.length !== 1 || !isPlainVersion(version)) throw usage("latest takes one version, x.y.z (numbers with no leading zeros)");
    // Only a release that is there, with a manifest the Worker accepts: latest.json never names a hole.
    if ((await storedManifest(io, version)) === null) throw new ReleaseError(`The bucket holds no release ${version}, so latest.json cannot name it.`);
    const current = await currentLatest(io);
    if (current === version) {
      io.print(`latest.json already names ${version}; nothing was changed`);
      return;
    }
    io.print(`latest.json names ${current === null ? "nothing yet" : current}; it would name ${version}`);
    if (parsed.dryRun) {
      io.print("dry run: nothing was uploaded");
      return;
    }
    if (!parsed.yes) throw needsYes(`This makes ${version} the release every signed-in app and the download page offer.`);
    await io.put("latest.json", { text: latestText(version) });
    io.print(`latest.json now names ${version}`);
  },

  async list(io, parsed) {
    if (parsed.args.length) throw usage("list takes no argument");
    const current = await currentLatest(io);
    if (current === null) {
      io.print("latest.json: none (no release yet)");
      return;
    }
    io.print(`latest.json names ${current}`);
    const manifest = await storedManifest(io, current);
    if (manifest === null) throw new ReleaseError(`latest.json names ${current}, and the bucket holds no manifest for it: the Worker answers 500 until latest.json names a release that is there.`);
    io.print(`  dated ${manifest.date}`);
    for (const f of manifest.files) io.print(`  ${f.name}  ${f.size} bytes  sha256 ${f.sha256}`);
    // Wrangler has no command that lists a bucket's objects, so older releases are not shown.
    io.print("Older releases are not listed (wrangler cannot list a bucket): verify --version x.y.z checks one by name.");
  },
};

/** Runs one release command. Throws ReleaseError (with its exit code) for anything it will not do. */
export async function runRelease(parsed, io) {
  const command = Object.hasOwn(commands, parsed.command) ? commands[parsed.command] : null;
  if (!command) throw usage(USAGE);
  // The docs disagree about wrangler's default (local or remote), so no command relies on it.
  if (parsed.remote === parsed.local) throw usage("say where: --remote (the real bucket) or --local (wrangler's local state), one of the two");
  if (parsed.persistTo !== null && !parsed.local) throw usage("--persist-to goes with --local");
  await command(io, parsed);
}
