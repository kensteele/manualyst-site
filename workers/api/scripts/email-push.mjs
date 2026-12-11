// email-push.mjs: puts emails/code.html into the Supabase project as its sign-in email (#200), through
// Supabase's Management API: `PATCH /v1/projects/<ref>/config/auth`. Supabase sends the magic-link
// template to an address it knows and the confirmation template to a new one, so both get the same
// file and the same subject. The owner's or the coordinator's command, never CI's.
//   npm run email:push -- --dry-run   what would be sent; needs no token and sends Supabase nothing
//   npm run email:push -- --check     reads the live templates; exit 1 when they differ from the files
//   npm run email:push -- --yes       pushes; without --yes it only says what it would do (exit 3)
// The site is deployed first: a push asks the site for the template's logo (one HEAD, no token) and
// refuses unless it is served as an image; a dry run makes the same request and says what it found.
// SUPABASE_ACCESS_TOKEN comes from the environment only: never argv, never printed. The project ref is
// --ref, or the SUPABASE_URL of wrangler.deploy.jsonc (the owner's file, ignored by git).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { scrub } from "./admin.mjs";

const ROOT = join(import.meta.dirname, "..");
export const MANAGEMENT_API = "https://api.supabase.com";
/** The code stays in the subject (the owner's call): it can be copied from a notification. */
export const SUBJECT = "{{ .Token }} is your Manualyst sign-in code";
/** The four settings this script reads and writes. A push sends exactly these and no other. */
export const SETTINGS = Object.freeze(["mailer_subjects_magic_link", "mailer_templates_magic_link_content", "mailer_subjects_confirmation", "mailer_templates_confirmation_content"]);
/** A project ref's shape in Supabase's API. It also refuses the committed placeholder, "<project>". */
const REF = /^[a-z]{20}$/;
const TIMEOUT_MS = 30_000;

class PushError extends Error {
  constructor(message, exit = 1) {
    super(message);
    this.exit = exit;
  }
}

export const USAGE = `usage: node scripts/email-push.mjs [--dry-run | --check | --yes] [--ref <project ref>] [--config <wrangler config>]
  --dry-run   print what would be sent, and whether the site serves the logo (needs no token)
  --check     compare the live templates with emails/code.html; exit 1 when they differ
  --yes       push emails/code.html as the magic-link and the confirmation template;
              refused until the site serves the template's logo (deploy the site first)
SUPABASE_ACCESS_TOKEN is read from the environment. The ref is --ref, or SUPABASE_URL in
--config (default wrangler.deploy.jsonc).`;

export function parseArgs(argv) {
  const out = { dryRun: false, check: false, yes: false, help: false, ref: null, config: "wrangler.deploy.jsonc" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") out.dryRun = true;
    else if (a === "--check") out.check = true;
    else if (a === "--yes") out.yes = true;
    else if (a === "--help" || a === "help") out.help = true;
    else if (a === "--ref" || a === "--config") {
      if (i + 1 >= argv.length) throw new PushError(`${a} needs a value`, 64);
      out[a.slice(2)] = argv[++i];
    } else throw new PushError(`unknown argument ${a}\n${USAGE}`, 64);
  }
  if (out.check && out.yes) throw new PushError("--check only reads: it does not go with --yes", 64);
  return out;
}

/** The body of the PATCH: the one file for both templates, the one subject for both. */
export function settings(html) {
  return { mailer_subjects_magic_link: SUBJECT, mailer_templates_magic_link_content: html, mailer_subjects_confirmation: SUBJECT, mailer_templates_confirmation_content: html };
}

/** The project ref: --ref, or the host of SUPABASE_URL in the owner's wrangler file. */
export function projectRef(parsed, readFile) {
  let ref = parsed.ref;
  if (ref === null) {
    let text;
    try {
      text = readFile(parsed.config);
    } catch {
      throw new PushError(`No project ref: pass --ref <ref>, or keep ${parsed.config} here with the real SUPABASE_URL.`);
    }
    const m = text.match(/"SUPABASE_URL"\s*:\s*"https:\/\/([^."/]+)\.supabase\.co\/?"/);
    ref = m ? m[1] : "";
  }
  if (!REF.test(ref)) throw new PushError("That is not a Supabase project ref (20 lower-case letters). Pass --ref <ref>, or fill in SUPABASE_URL in the wrangler file.");
  return ref;
}

// What Supabase stores may differ from the file in line ends or in space at the two ends; nothing else
// is forgiven, so --check still catches a template edited in the dashboard.
const same = (a, b) => typeof a === "string" && typeof b === "string" && a.replace(/\r\n/g, "\n").trim() === b.replace(/\r\n/g, "\n").trim();

const short = (text) => `${Buffer.byteLength(text)} bytes, sha256 ${createHash("sha256").update(text).digest("hex").slice(0, 12)}`;

/** The names of the settings whose live value is not the file's. */
function differing(live, want) {
  return SETTINGS.filter((name) => !same(live && live[name], want[name]));
}

/**
 * Is every image the template names being served? One HEAD each, with no token: {url, ok, found}.
 * Served means 200 with an image content type; a page that answers 200 with HTML (a not-found page) is not.
 */
export async function imagesServed(html, fetch) {
  const urls = [...new Set([...html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]))];
  const out = [];
  for (const url of urls) {
    try {
      const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(TIMEOUT_MS) });
      // The header is another server's text: only its media type, cut short, with nothing odd in it.
      const type = (r.headers.get("content-type") || "").split(";")[0].trim().slice(0, 60).replace(/[^\w/+.-]/g, "?") || "no content type";
      out.push({ url, ok: r.status === 200 && type.startsWith("image/"), found: `HTTP ${r.status}, ${type}` });
    } catch {
      out.push({ url, ok: false, found: "no answer" });
    }
  }
  return out;
}

/** `fetch`, `base`, `readFile`, `print` and `printError` can be replaced in tests; none is a flag or an env var. */
export async function main(argv, { fetch = globalThis.fetch, env = process.env, base = MANAGEMENT_API, print = console.log, printError = console.error, readFile = (name) => readFileSync(resolve(ROOT, name), "utf8") } = {}) {
  try {
    const parsed = parseArgs(argv);
    if (parsed.help) {
      print(USAGE);
      return 0;
    }
    const html = readFile("emails/code.html");
    const want = settings(html);
    const ref = projectRef(parsed, readFile);
    const url = `${base}/v1/projects/${ref}/config/auth`;
    const say = (line) => print(scrub(line, env));
    const plan = [
      `PATCH ${url}`,
      `  mailer_subjects_magic_link and mailer_subjects_confirmation: ${SUBJECT}`,
      `  mailer_templates_magic_link_content and mailer_templates_confirmation_content: emails/code.html (${short(html)})`,
    ];
    if (parsed.dryRun) {
      for (const line of plan) say(line);
      // What a push would find: the one request a dry run makes is this HEAD to the site, never Supabase.
      const images = await imagesServed(html, fetch);
      for (const i of images) say(`  ${i.ok ? "served" : "NOT served"}  ${i.url} (${i.found})`);
      if (images.some((i) => !i.ok)) say("a push would be refused: deploy the site with the image first");
      say("dry run: nothing was sent to Supabase");
      return 0;
    }
    if (!parsed.check && !parsed.yes) throw new PushError(`${plan.join("\n")}\nThis changes the email every person signing in receives. Nothing was sent. Run it again with --yes to push, or with --check to compare.`, 3);
    const token = env.SUPABASE_ACCESS_TOKEN;
    if (!token) throw new PushError("Set SUPABASE_ACCESS_TOKEN in the environment first (a Supabase access token). Nothing was sent.");
    if (!parsed.check) {
      // The site first, then the template: a push before the deploy would send every code with a broken image.
      const missing = (await imagesServed(html, fetch)).filter((i) => !i.ok);
      if (missing.length) throw new PushError(`${missing.map((i) => `The email's image is not served yet: ${i.url} (${i.found}).`).join("\n")}\nDeploy the site with it first, then push. Nothing was sent to Supabase.`);
    }
    const call = async (method, body) => {
      let r;
      try {
        r = await fetch(url, {
          method,
          headers: { authorization: `Bearer ${token}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
          ...(body ? { body: JSON.stringify(body) } : {}),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        throw new PushError("Supabase's API could not be reached.");
      }
      // Only the status: an answer's body could repeat anything, the token included.
      if (!r.ok) throw new PushError(`Supabase's API answered HTTP ${r.status} to the ${method}.`);
      try {
        return await r.json();
      } catch {
        throw new PushError(`Supabase's API answered the ${method} without JSON.`);
      }
    };
    if (parsed.check) {
      const off = differing(await call("GET"), want);
      for (const name of SETTINGS) say(`${off.includes(name) ? "differs" : "matches"}  ${name}`);
      if (off.length) throw new PushError(`The live templates do not match emails/code.html (${short(html)}). Push with: npm run email:push -- --yes`);
      say(`The live templates match emails/code.html (${short(html)}).`);
      return 0;
    }
    // The answer to the PATCH is the whole config as it now is: the push is not called done on a 200 alone.
    const off = differing(await call("PATCH", want), want);
    if (off.length) throw new PushError(`Supabase accepted the push, but its answer does not hold the file for: ${off.join(", ")}. Run --check.`);
    say(`pushed emails/code.html (${short(html)}) as the magic-link and the confirmation template; the live templates match`);
    return 0;
  } catch (err) {
    if (err instanceof PushError) {
      printError(scrub(err.message, env));
      return err.exit;
    }
    // Not the message: an unexpected error could carry anything.
    printError(`email-push: unexpected ${err && err.constructor ? err.constructor.name : "error"}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main(process.argv.slice(2)));
