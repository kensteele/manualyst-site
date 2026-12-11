// email-push.test.mjs: scripts/email-push.mjs against a stand-in for Supabase's Management API (a
// local HTTP server; nothing here reaches Supabase): a push sends emails/code.html as both sign-in
// templates with one subject and nothing else, only with --yes; --check compares and exits 1 on a
// difference; --dry-run needs no token and sends nothing; and the access token is never printed or
// put on a command line.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MANAGEMENT_API, SETTINGS, SUBJECT, main, parseArgs, projectRef, settings } from "../../scripts/email-push.mjs";

const ROOT = join(import.meta.dirname, "..", "..");
const TOKEN = "sbp_access-token-marker-0123456789abcdef";
const REF = "abcdefghijklmnopqrst";
const html = readFileSync(join(ROOT, "emails", "code.html"), "utf8");

/** The stand-in: keeps a config, answers GET and PATCH on the one path, records every request whole. */
const api = { requests: [], config: {}, status: null, answer: null, logo: null, server: null, base: "" };
const LOGO = "https://manualyst.com/email/logo.png";
beforeAll(async () => {
  api.server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      api.requests.push({ method: req.method, url: req.url, headers: req.headers, body });
      // The site's side of the stand-in: the logo, as the test says it is served.
      if (req.url === "/email/logo.png") {
        res.writeHead(api.logo.status, api.logo.type ? { "content-type": api.logo.type } : {});
        res.end();
        return;
      }
      if (api.status) {
        res.writeHead(api.status, { "content-type": "application/json" });
        // A refusal that repeats the token, as a careless service might.
        res.end(JSON.stringify({ message: `bad token ${TOKEN}` }));
        return;
      }
      if (req.headers.authorization !== `Bearer ${TOKEN}` || req.url !== `/v1/projects/${REF}/config/auth`) {
        res.writeHead(401);
        res.end("{}");
        return;
      }
      if (req.method === "PATCH") Object.assign(api.config, JSON.parse(body));
      res.writeHead(200, { "content-type": "application/json" });
      res.end(api.answer ?? JSON.stringify({ site_url: "https://manualyst.com", ...api.config }));
    });
  });
  await new Promise((done) => api.server.listen(0, "127.0.0.1", done));
  api.base = `http://127.0.0.1:${api.server.address().port}`;
});
afterAll(() => new Promise((done) => api.server.close(done)));

/**
 * Runs main against the stand-in, with the token in the environment only. A request for the site
 * (the logo) goes to the stand-in too, and any other address fails the test: `requests` are the ones
 * to Supabase's side, `site` the ones to the site's.
 */
async function push(argv, { env = { SUPABASE_ACCESS_TOKEN: TOKEN }, config = {}, status = null, answer = null, files = {}, logo = { status: 200, type: "image/png" } } = {}) {
  api.requests = [];
  api.config = { ...config };
  api.status = status;
  api.answer = answer;
  api.logo = logo;
  const out = [];
  const errors = [];
  const asked = [];
  const exit = await main(argv, {
    env,
    base: api.base,
    fetch: async (url, init) => {
      asked.push(url);
      if (logo === "down" && url === LOGO) throw new TypeError("fetch failed");
      if (url === LOGO) return fetch(`${api.base}/email/logo.png`, init);
      if (!url.startsWith(api.base)) throw new Error(`a test reached for ${url}`);
      return fetch(url, init);
    },
    print: (l) => out.push(l),
    printError: (l) => errors.push(l),
    readFile: (name) => {
      if (name in files) return files[name];
      if (name === "emails/code.html") return html;
      throw new Error("ENOENT");
    },
  });
  const site = api.requests.filter((q) => q.url === "/email/logo.png");
  return { exit, out: out.join("\n"), errors: errors.join("\n"), requests: api.requests.filter((q) => !site.includes(q)), site, asked };
}

describe("email:push", () => {
  it("a push sends the one file as both templates and the one subject as both subjects, and no other setting", async () => {
    const r = await push(["--yes", "--ref", REF]);
    expect(r.exit, r.errors).toBe(0);
    expect(r.requests).toHaveLength(1);
    const [req] = r.requests;
    expect(req.method).toBe("PATCH");
    expect(req.url).toBe(`/v1/projects/${REF}/config/auth`);
    expect(req.headers.authorization).toBe(`Bearer ${TOKEN}`);
    expect(req.headers["content-type"]).toBe("application/json");
    const sent = JSON.parse(req.body);
    expect(Object.keys(sent).sort()).toEqual([...SETTINGS].sort());
    expect(sent.mailer_templates_magic_link_content).toBe(html);
    expect(sent.mailer_templates_confirmation_content).toBe(sent.mailer_templates_magic_link_content);
    expect(sent.mailer_subjects_magic_link).toBe("{{ .Token }} is your Manualyst sign-in code");
    expect(sent.mailer_subjects_confirmation).toBe(sent.mailer_subjects_magic_link);
    expect(SUBJECT).toBe(sent.mailer_subjects_magic_link);
    expect(r.out).toContain("the live templates match");
    expect(r.out + r.errors).not.toContain(TOKEN);
    expect(MANAGEMENT_API).toBe("https://api.supabase.com");
  });

  it("without --yes nothing is sent: it says what it would do and exits 3", async () => {
    const r = await push(["--ref", REF]);
    expect(r.exit).toBe(3);
    expect(r.requests).toHaveLength(0);
    expect(r.errors).toContain("--yes");
    expect(r.errors).toContain("Nothing was sent");
  });

  it("a push asks the site for the logo first, with no token, and refuses until it is served as an image", async () => {
    const good = await push(["--yes", "--ref", REF]);
    expect(good.exit, good.errors).toBe(0);
    // The site before Supabase, and the HEAD carries nothing of ours.
    expect(good.asked).toEqual([LOGO, `${api.base}/v1/projects/${REF}/config/auth`]);
    expect(good.site.map((q) => q.method)).toEqual(["HEAD"]);
    expect(good.site[0].headers.authorization).toBeUndefined();
    expect(JSON.stringify(good.site[0].headers)).not.toContain(TOKEN);
    // Not there yet; a not-found page served as 200; no content type; a site that does not answer.
    for (const [logo, found] of [[{ status: 404, type: "text/html" }, "HTTP 404, text/html"], [{ status: 200, type: "text/html; charset=utf-8" }, "HTTP 200, text/html"], [{ status: 200, type: null }, "HTTP 200, no content type"], ["down", "no answer"]]) {
      const r = await push(["--yes", "--ref", REF], { logo });
      expect(r.exit, found).toBe(1);
      expect(r.requests, found).toHaveLength(0);
      expect(r.errors, found).toContain(`The email's image is not served yet: ${LOGO} (${found}).`);
      expect(r.errors, found).toContain("Deploy the site with it first, then push. Nothing was sent to Supabase.");
      // A dry run says the same, and still exits 0: it is a report.
      const dry = await push(["--dry-run", "--ref", REF], { logo, env: {} });
      expect(dry.exit, found).toBe(0);
      expect(dry.out, found).toContain(`NOT served  ${LOGO} (${found})`);
      expect(dry.out, found).toContain("a push would be refused: deploy the site with the image first");
      expect(dry.requests, found).toHaveLength(0);
    }
    // --check only reads Supabase: it does not need the site.
    const check = await push(["--check", "--ref", REF], { config: settings(html), logo: { status: 404, type: "text/html" } });
    expect(check.exit, check.errors).toBe(0);
    expect(check.site).toHaveLength(0);
    // Without --yes, and without the token, the site is not asked either.
    expect((await push(["--ref", REF])).asked).toEqual([]);
    expect((await push(["--yes", "--ref", REF], { env: {} })).asked).toEqual([]);
  });

  it("--dry-run prints what would be sent and whether the logo is served, needs no token and sends Supabase nothing, also with --yes", async () => {
    for (const argv of [["--dry-run", "--ref", REF], ["--dry-run", "--yes", "--ref", REF]]) {
      const r = await push(argv, { env: {} });
      expect(r.exit, r.errors).toBe(0);
      expect(r.requests).toHaveLength(0);
      expect(r.asked).toEqual([LOGO]);
      expect(r.site[0].headers.authorization).toBeUndefined();
      expect(r.out).toContain(`PATCH ${api.base}/v1/projects/${REF}/config/auth`);
      expect(r.out).toContain("{{ .Token }} is your Manualyst sign-in code");
      expect(r.out).toContain(`${Buffer.byteLength(html)} bytes`);
      expect(r.out).toContain(`served  ${LOGO} (HTTP 200, image/png)`);
      expect(r.out).not.toContain("NOT served");
      expect(r.out).toContain("dry run: nothing was sent to Supabase");
    }
    // The token is in the environment and still never shown.
    const withToken = await push(["--dry-run", "--ref", REF]);
    expect(withToken.out + withToken.errors).not.toContain(TOKEN);
  });

  it("--check reads only, says matches when the live templates are the file, and exits 1 naming what differs", async () => {
    const good = await push(["--check", "--ref", REF], { config: settings(html) });
    expect(good.exit, good.errors).toBe(0);
    expect(good.requests.map((q) => q.method)).toEqual(["GET"]);
    expect(good.requests[0].body).toBe("");
    expect(good.out).toContain("The live templates match emails/code.html");
    // What a dashboard may do to the stored text (line ends, space at the ends) is not a difference.
    const stored = await push(["--check", "--ref", REF], { config: settings(`${html.replace(/\n/g, "\r\n")}\r\n`) });
    expect(stored.exit, stored.errors).toBe(0);

    const old = "<h2>Your Manualyst sign-in code</h2><p>{{ .Token }}</p>";
    const oneOff = await push(["--check", "--ref", REF], { config: { ...settings(html), mailer_templates_confirmation_content: old } });
    expect(oneOff.exit).toBe(1);
    expect(oneOff.requests.map((q) => q.method)).toEqual(["GET"]);
    expect(oneOff.out).toContain("differs  mailer_templates_confirmation_content");
    expect(oneOff.out).toContain("matches  mailer_templates_magic_link_content");
    expect(oneOff.errors).toContain("do not match");
    const subject = await push(["--check", "--ref", REF], { config: { ...settings(html), mailer_subjects_magic_link: "Your code" } });
    expect(subject.exit).toBe(1);
    expect(subject.out).toContain("differs  mailer_subjects_magic_link");
    // A project that has none of them set differs in all four.
    const empty = await push(["--check", "--ref", REF]);
    expect(empty.exit).toBe(1);
    expect(empty.out.match(/differs/g)).toHaveLength(4);
    expect((await push(["--check", "--yes", "--ref", REF])).exit).toBe(64);
  });

  it("a push is not called done on a 200 whose answer does not hold the file", async () => {
    const r = await push(["--yes", "--ref", REF], { answer: JSON.stringify({ ...settings(html), mailer_templates_magic_link_content: "something else" }) });
    expect(r.exit).toBe(1);
    expect(r.errors).toContain("mailer_templates_magic_link_content");
    expect((await push(["--yes", "--ref", REF], { answer: "not json" })).exit).toBe(1);
  });

  it("without the token nothing is sent; a refusal is reported by its status, never its words", async () => {
    const none = await push(["--yes", "--ref", REF], { env: {} });
    expect(none.exit).toBe(1);
    expect(none.requests).toHaveLength(0);
    expect(none.errors).toContain("SUPABASE_ACCESS_TOKEN");
    for (const argv of [["--yes", "--ref", REF], ["--check", "--ref", REF]]) {
      const refused = await push(argv, { status: 403 });
      expect(refused.exit).toBe(1);
      expect(refused.errors).toContain("HTTP 403");
      expect(refused.out + refused.errors).not.toContain(TOKEN);
      expect(refused.errors).not.toContain("bad token");
    }
    // A service that cannot be reached at all.
    const out = [];
    const exit = await main(["--check", "--ref", REF], { env: { SUPABASE_ACCESS_TOKEN: TOKEN }, base: "http://127.0.0.1:1", print: () => {}, printError: (l) => out.push(l), readFile: () => html });
    expect(exit).toBe(1);
    expect(out.join("\n")).toContain("could not be reached");
    expect(out.join("\n")).not.toContain(TOKEN);
  });

  it("the project ref comes from --ref or from the owner's wrangler file, and a placeholder is refused", async () => {
    const deploy = `{ // the owner's copy\n "vars": { "SUPABASE_URL": "https://${REF}.supabase.co", "SUPABASE_PUBLISHABLE_KEY": "x" } }`;
    const fromFile = await push(["--check"], { config: settings(html), files: { "wrangler.deploy.jsonc": deploy } });
    expect(fromFile.exit, fromFile.errors).toBe(0);
    expect(fromFile.requests[0].url).toBe(`/v1/projects/${REF}/config/auth`);
    const named = await push(["--check", "--config", "other.jsonc"], { config: settings(html), files: { "other.jsonc": deploy } });
    expect(named.exit, named.errors).toBe(0);
    // No file and no --ref; the committed placeholder; a ref that could change the path.
    const missing = await push(["--yes"]);
    expect(missing.exit).toBe(1);
    expect(missing.errors).toContain("--ref");
    const committed = readFileSync(join(ROOT, "wrangler.jsonc"), "utf8");
    for (const r of [await push(["--yes"], { files: { "wrangler.deploy.jsonc": committed } }), await push(["--yes", "--ref", "../../v1/organizations"]), await push(["--yes", "--ref", "ABCDEFGHIJKLMNOPQRST"]), await push(["--yes", "--ref", ""])]) {
      expect(r.exit).toBe(1);
      expect(r.requests).toHaveLength(0);
      expect(r.errors).toContain("not a Supabase project ref");
    }
    expect(projectRef(parseArgs(["--ref", REF]), () => "")).toBe(REF);
  });

  it("unknown arguments are refused, the token is no argument, and help prints the usage", async () => {
    expect((await push(["--token", TOKEN])).exit).toBe(64);
    expect((await push(["--ref"])).exit).toBe(64);
    const help = await push(["--help"]);
    expect(help.exit).toBe(0);
    expect(help.out).toContain("usage: node scripts/email-push.mjs");
    const text = readFileSync(join(ROOT, "scripts", "email-push.mjs"), "utf8");
    // Read from the environment in one place, and sent only as the Authorization header.
    expect(text.match(/env\.SUPABASE_ACCESS_TOKEN/g)).toHaveLength(1);
    expect(text).not.toMatch(/argv[^\n]*TOKEN|--token/);
    expect(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).scripts["email:push"]).toBe("node scripts/email-push.mjs");
  });

  it("the README gives the order: the site is deployed first, then the template is pushed", () => {
    const readme = readFileSync(join(ROOT, "README.md"), "utf8");
    expect(readme).toContain("**Pushing it: the site first, then the template.**");
    const steps = ["1. Deploy the site with `public/email/logo.png`.", "2. `npm run email:push -- --dry-run`", "3. `npm run email:push -- --yes`"].map((s) => readme.indexOf(s));
    expect(steps.every((at) => at > 0)).toBe(true);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    // The live check says the same.
    const check = readme.slice(readme.indexOf("\n21. "), readme.indexOf("\n22. "));
    expect(check).toMatch(/deploy the site with `public\/email\/logo\.png` first, then[\s\S]*--\s+--dry-run[\s\S]*then `npm run email:push -- --yes`/);
  });

  it("the script itself: a bare run from the command line prints the plan and no token, and exits 3", () => {
    // Only the runs that reach nothing: a dry run asks the real site for the logo, so it is not run here.
    const env = { PATH: process.env.PATH, SUPABASE_ACCESS_TOKEN: TOKEN };
    const run = (...args) => spawnSync(process.execPath, [join(ROOT, "scripts", "email-push.mjs"), ...args], { cwd: ROOT, env, encoding: "utf8" });
    const bare = run("--ref", REF);
    expect(bare.status).toBe(3);
    expect(bare.stderr).toContain(`PATCH https://api.supabase.com/v1/projects/${REF}/config/auth`);
    expect(bare.stderr).toContain("Nothing was sent");
    const help = run("--help");
    expect(help.status).toBe(0);
    expect(help.stdout).toContain("deploy the site first");
    expect(bare.stdout + bare.stderr + help.stdout + help.stderr).not.toContain(TOKEN);
  });
});
