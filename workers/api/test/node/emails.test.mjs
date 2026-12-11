// emails.test.mjs: the emails as files (#200, #201): emails/code.html is a whole, self-contained
// document with the code in it exactly once, no script, no remote font, nothing that tracks, and a logo
// that exists on the site; every account notice is the same shell with its own words, in HTML and in
// plain text; and nothing in the folder holds an em dash, a real address or a local path.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FROM, NOTICES, renderNotice } from "../../emails/notices.mjs";
import { NOTICE_KINDS } from "../../scripts/admin-core.mjs";

const ROOT = join(import.meta.dirname, "..", "..");
const REPO = join(ROOT, "..", "..");
const code = readFileSync(join(ROOT, "emails", "code.html"), "utf8");
const KINDS = ["approved", "suspended", "unsuspended", "banned", "deleted"];

/** What holds for the code email and for every notice's HTML alike. */
function checkDocument(html, name) {
  expect(html.startsWith("<!DOCTYPE html>\n"), name).toBe(true);
  expect(html, name).toMatch(/<html lang="en"[ >]/);
  expect(html, name).toMatch(/<meta charset="utf-8">/);
  expect(html, name).toMatch(/<title>[^<]+<\/title>/);
  expect(html.trimEnd().endsWith("</html>"), name).toBe(true);
  // Dark mode: both metas, and every background it paints is paired with a text colour of its own.
  expect(html, name).toContain('<meta name="color-scheme" content="light dark">');
  expect(html, name).toContain('<meta name="supported-color-schemes" content="light dark">');
  expect(html, name).toContain("@media (prefers-color-scheme: dark)");
  // A table layout with inline styles: no class carries the light look by itself.
  expect(html, name).toMatch(/<table role="presentation"/);
  expect(html, name).not.toMatch(/<div/);
  // The column is 560 px by attribute and by style, with max-width for a phone: Outlook on the desktop
  // ignores max-width and would stretch a width of 100%. No conditional comment (Supabase's Go template
  // may strip comments), so nothing depends on one.
  expect(html.match(/<table[^>]*width="560"[^>]*>/g), name).toEqual(['<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px; max-width:100%;">']);
  expect(html, name).not.toMatch(/<!--\[if|<!\[endif\]/);
  // The outer table has a fixed layout: without it a 560 px column widens its cell past a phone's
  // screen and max-width does nothing (seen in Chrome at 360 px: the code was cut off).
  expect(html.match(/<table[^>]*width="100%"[^>]*bgcolor[^>]*>/)[0], name).toContain("style=\"width:100%; table-layout:fixed;");
  const style = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
  expect(style.replace(/@media \(prefers-color-scheme: dark\) \{[\s\S]*\n  \}/, "").match(/\.m-/g), name).toBeNull();
  // Nothing runs, nothing is fetched but the one logo, nothing is posted.
  for (const banned of [/<script/i, /<link/i, /@import/i, /@font-face/i, /url\(/i, /<iframe/i, /<form/i, /<object/i, /<embed/i, /<video/i, /<audio/i, /\son\w+\s*=/i, /javascript:/i, /background=/i, /srcset/i]) expect(html, `${name} ${banned}`).not.toMatch(banned);
  // No em dash, typed or as an entity.
  for (const dash of [String.fromCharCode(0x2014), "&mdash;", "&#8212;", "&#x2014;"]) expect(html.toLowerCase().includes(dash), name).toBe(false);
  // The one image: the logo, hosted on the site, with its size and its words, and the file is there.
  const imgs = html.match(/<img\b[^>]*>/g);
  expect(imgs, name).toHaveLength(1);
  for (const img of imgs) {
    // The alt is the name alone: it is what an inbox preview reads out before the heading.
    expect(img, name).toMatch(/\salt="Manualyst"/);
    expect(img, name).toMatch(/\swidth="48"/);
    expect(img, name).toMatch(/\sheight="48"/);
    const src = img.match(/\ssrc="([^"]*)"/)[1];
    expect(src, name).toMatch(/^https:\/\/manualyst\.com\/[a-z0-9/._-]+$/);
    const png = readFileSync(join(REPO, "public", src.slice("https://manualyst.com/".length)));
    // A PNG (Gmail shows no SVG), 96 x 96 for a sharp 48 x 48, and opaque: colour type 3 or 2 has no
    // alpha channel, so a dark background cannot show through the mark.
    expect(png.subarray(0, 8).toString("hex"), name).toBe("89504e470d0a1a0a");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], name).toEqual([96, 96]);
    expect([2, 3], name).toContain(png[25]);
    expect(png.includes(Buffer.from("tRNS")), name).toBe(false);
  }
  // Every link goes to the site, by https, with no query string to follow a click by.
  const hrefs = [...html.matchAll(/\shref="([^"]*)"/g)].map((m) => m[1]);
  expect(hrefs.length, name).toBeGreaterThanOrEqual(2);
  for (const href of hrefs) expect(href, name).toMatch(/^https:\/\/manualyst\.com\/[a-z/]*$/);
  expect(hrefs, name).toContain("https://manualyst.com/");
  expect(hrefs, name).toContain("https://manualyst.com/privacy");
  // Every painted cell names its background twice (attribute and style), so no client leaves it clear.
  for (const cell of html.match(/<t[dr]\b[^>]*bgcolor[^>]*>/g) || []) expect(cell, name).toMatch(/background-color:#[0-9a-f]{6}/);
}

describe("the sign-in code email (emails/code.html)", () => {
  it("is a whole document: a table layout, the hosted logo, dark-mode colours, no script, font or tracker", () => {
    checkDocument(code, "code.html");
    expect(code).toContain("<title>Your Manualyst sign-in code</title>");
  });

  it("holds the code exactly once, as text in the body, and no other template action", () => {
    // Supabase runs the file as a Go template: any other "{{" would be run too.
    expect(code.match(/\{\{/g)).toHaveLength(1);
    expect(code.match(/\{\{ \.Token \}\}/g)).toHaveLength(1);
    const body = code.slice(code.indexOf("<body"));
    expect(body).toMatch(/>\{\{ \.Token \}\}<\/td>/);
    // Large, in a monospace face.
    const cell = body.match(/<td[^>]*>\{\{ \.Token \}\}<\/td>/)[0];
    expect(cell).toMatch(/font-family:ui-monospace,[^;]*monospace;/);
    expect(Number(cell.match(/font-size:(\d+)px/)[1])).toBeGreaterThanOrEqual(28);
    // Letter-spacing adds its space after the last digit too: the same amount of extra padding on the
    // left puts the six digits in the middle of the box.
    const spacing = Number(cell.match(/letter-spacing:(\d+)px/)[1]);
    const [, , right, , left] = cell.match(/padding:(\d+)px (\d+)px (\d+)px (\d+)px;/).map(Number);
    expect(spacing).toBeGreaterThan(0);
    expect(left - right).toBe(spacing);
  });

  it("says why it came, how long the code works, and where the site and the privacy page are", () => {
    const text = code.slice(code.indexOf("<body")).replace(/<[^>]+>/g, " ").replace(/&middot;/g, "").replace(/\s+/g, " ");
    expect(text).toContain("You asked to sign in to Manualyst on manualyst.com or in the app.");
    expect(text).toContain("It works for 10 minutes.");
    expect(text).toContain("If you did not ask for it, you can ignore this email.");
    expect(text).toContain("Replies to this email are not read.");
    expect(code).toContain('<a class="m-link" href="https://manualyst.com/privacy"');
  });

  it("starts, after the doctype, with a comment saying what it is for, and names no path or person", () => {
    expect(code.split("\n")[1]).toMatch(/^<!-- code\.html: .+ -->$/);
    expect(code).not.toMatch(/\/Users\/|\/home\/|\/tmp\//);
    expect(code).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});

describe("the account notices (emails/notices.mjs)", () => {
  it("there is one for each status change the admin script announces, sent from the address the codes come from", () => {
    expect(Object.keys(NOTICES)).toEqual(KINDS);
    // The admin script's own list (what `notice` takes) is the same one.
    expect([...NOTICE_KINDS]).toEqual(KINDS);
    expect(FROM).toBe("Manualyst <no-reply@mail.manualyst.com>");
    expect(() => renderNotice("unbanned")).toThrow();
    expect(() => renderNotice("constructor")).toThrow();
  });

  it("each is the code email's own shell around its own words: a whole document, with no code in it", () => {
    const outside = (html) => html.slice(0, html.indexOf("<h1")).replace(/<title>[^<]*<\/title>/, "") + html.slice(html.lastIndexOf("</p>") + 4);
    const shellOfCode = outside(code.replace(/^(<!DOCTYPE html>\n)<!--[^>]*-->\n/, "$1").replace(/<!-- \/?(content|replies) -->\n/g, ""));
    for (const kind of KINDS) {
      const n = renderNotice(kind);
      checkDocument(n.html, kind);
      expect(n.html, kind).not.toContain("{{");
      expect(n.html, kind).not.toContain("<!--");
      for (const codeWords of ["Your sign-in code", "Enter this code", "10 minutes"]) expect(n.html, kind).not.toContain(codeWords);
      expect(n.html, kind).toContain(`<title>${n.subject}</title>`);
      expect(outside(n.html), kind).toBe(shellOfCode);
    }
  });

  it("the subjects and what each one says", () => {
    const said = (kind) => renderNotice(kind).html.slice(renderNotice(kind).html.indexOf("<body")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(renderNotice("approved").subject).toBe("Your Manualyst account is approved");
    expect(said("approved")).toContain("can now make private links to pages");
    // True for an app with Share link and for one released before it: the version is part of the sentence.
    expect(said("approved")).toContain("In Manualyst 0.1.11 or later, choose Share link beside Publish.");
    expect(said("approved")).not.toContain("In the Manualyst app");
    expect(NOTICES.approved.paragraphs.join(" ").length).toBeLessThan(420);
    // Downloads are built (#192) and never needed approval: the notice says where, and no longer "later".
    expect(said("approved")).toContain("The same account downloads Manualyst itself: sign in at https://manualyst.com/download/mac.");
    expect(said("approved")).not.toMatch(/coming later|until then/);
    expect(renderNotice("approved").text).toContain("sign in at https://manualyst.com/download/mac.");
    expect(renderNotice("approved").html).toContain('href="https://manualyst.com/signin"');
    expect(renderNotice("suspended").subject).toBe("Your Manualyst account is paused");
    expect(said("suspended")).toContain("cannot make new private links for now");
    expect(renderNotice("unsuspended").subject).toBe("Your Manualyst account can share again");
    expect(renderNotice("banned").subject).toBe("Your Manualyst account is banned");
    expect(said("banned")).toContain("has been banned. Every page it shared has been deleted");
    expect(renderNotice("deleted").subject).toBe("Your Manualyst account was deleted");
    expect(said("deleted")).toContain("We deleted your Manualyst account");
    // A ban or a delete is said plainly, and no way back is promised.
    for (const kind of ["banned", "deleted"]) {
      expect(said(kind).replace("Replies to this email are not read.", ""), kind).not.toMatch(/appeal|contact|reply|review|reinstat/i);
      expect(renderNotice(kind).html, kind).not.toContain("/signin");
    }
  });

  it("the plain text says the same as the HTML, with whole links and no markup", () => {
    for (const kind of KINDS) {
      const n = renderNotice(kind);
      expect(n.text.startsWith(`${n.subject}\n\n`), kind).toBe(true);
      expect(n.text, kind).not.toMatch(/[<>]|&[a-z]+;|\{\{/);
      expect(n.text.includes(String.fromCharCode(0x2014)), kind).toBe(false);
      for (const p of NOTICES[kind].paragraphs) {
        expect(n.text, kind).toContain(p);
        expect(n.html.replace(/&quot;/g, '"').replace(/&amp;/g, "&"), kind).toContain(`>${p}</p>`);
      }
      if (NOTICES[kind].action) expect(n.text, kind).toContain(`${NOTICES[kind].action.label}: ${NOTICES[kind].action.url}`);
      expect(n.text, kind).toContain("Manualyst, https://manualyst.com/\nPrivacy: https://manualyst.com/privacy\n");
      expect(n.text.endsWith("Replies to this email are not read.\n"), kind).toBe(true);
    }
  });

  it("with a Reply-To set, neither body says that replies are not read", () => {
    for (const kind of KINDS) {
      const n = renderNotice(kind, { replies: true });
      expect(n.html, kind).not.toContain("Replies to this email");
      expect(n.text, kind).not.toContain("Replies to this email");
      expect(n.text.endsWith("Privacy: https://manualyst.com/privacy\n"), kind).toBe(true);
      checkDocument(n.html, kind);
    }
  });
});

describe("the emails folder", () => {
  it("holds the template and the notices, each starting with what it is for, with no em dash", () => {
    expect(readdirSync(join(ROOT, "emails")).sort()).toEqual(["code.html", "notices.mjs"]);
    const notices = readFileSync(join(ROOT, "emails", "notices.mjs"), "utf8");
    expect(notices.startsWith("// notices.mjs: ")).toBe(true);
    expect(notices.includes(String.fromCharCode(0x2014))).toBe(false);
    // The only address in the folder is the sender's.
    expect(notices.match(/[\w.+-]+@[\w-]+\.[\w.]+/g)).toEqual(["no-reply@mail.manualyst.com"]);
  });
});
