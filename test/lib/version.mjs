// version.mjs: the released version and the signing wording, checked over a built dist/. The version shown
// anywhere must be APP_VERSION (src/config.ts), except history: What's new names every release up to it, and a
// phrase such as "from 0.1.1" or "Still on 0.1.0?" talks about an older one on purpose. "Open Anyway",
// "unsigned", "not (yet) signed" and "no automatic updates" belong only to text about 0.1.0 (its paragraph or
// list item names it) and to the synced install doc, which is the app's own text and keeps a section for 0.1.0 holders.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { ROOT } from "./build.mjs";
import { pages } from "./site.mjs";

export const appReleased = (root = ROOT) => {
  const m = readFileSync(join(root, "src", "config.ts"), "utf8").match(/export const APP_RELEASED = "(\d{4}-\d{2}-\d{2})";/);
  if (!m) throw new Error("no APP_RELEASED in src/config.ts");
  return m[1];
};

export const appVersion = (root = ROOT) => {
  const m = readFileSync(join(root, "src", "config.ts"), "utf8").match(/export const APP_VERSION = "(\d+\.\d+\.\d+)";/);
  if (!m) throw new Error("no APP_VERSION in src/config.ts");
  return m[1];
};

export const cmp = (a, b) => {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};

/** The page's visible text, one line per block (paragraph, list item, heading, cell), and its JSON-LD apart. */
function texts(html) {
  const root = parse(html);
  const ld = root.querySelectorAll('script[type="application/ld+json"]').map((s) => s.textContent);
  for (const el of root.querySelectorAll("script, style, noscript, template")) el.remove();
  const title = root.querySelector("title")?.text ?? "";
  const metas = root.querySelectorAll("meta[content]").map((m) => m.getAttribute("content"));
  const BLOCK = /<\/?(?:p|li|h[1-6]|div|section|article|aside|header|footer|nav|main|ul|ol|dl|dd|dt|table|tr|td|th|caption|figure|figcaption|blockquote|summary|details|br|span class="eyebrow[^"]*")\b[^>]*>/gi;
  const body = parse((root.querySelector("body") ?? root).innerHTML.replace(BLOCK, "\n")).text;
  const text = [title, ...metas, body].join("\n").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
  return { text, ld };
}

const lineAt = (text, i) => text.slice(text.lastIndexOf("\n", i) + 1, (text.indexOf("\n", i) + 1 || text.length + 1) - 1);
const sentenceAt = (text, i) => {
  const line = lineAt(text, i);
  const j = i - (text.lastIndexOf("\n", i) + 1);
  const start = Math.max(line.lastIndexOf(". ", j), line.lastIndexOf("? ", j), line.lastIndexOf("! ", j)) + 1;
  const ends = [". ", "? ", "! "].map((e) => line.indexOf(e, j)).filter((n) => n >= 0);
  return line.slice(start, ends.length ? Math.min(...ends) + 1 : line.length).trim();
};

const VERSION = /\b(?:Manualyst|[Vv]ersion|softwareVersion"?:?)\s*"?(\d+\.\d+\.\d+)\b/g;
const HISTORY = /\b(?:[Ff]rom|[Oo]ver|[Ss]till on|[Uu]pdating from|[Ii]f you still have Manualyst|the)\s+(?:version\s+)?(\d+\.\d+\.\d+)\b/g;
const OLD_WORDING = /open anyway|unsigned|not (?:yet )?signed|no automatic updates/gi;
// From 0.1.2 the app installs updates itself (after asking); 0.1.1's "tells you, never installs" is history then.
const UPDATES_FROM = "0.1.2";
const OLD_UPDATES = /never (?:downloads or )?installs|does not install|(?:is|still) a new download|tells you when a new version is out|checks for a newer version once a day and tells you/gi;
const SYNCED = new Set(["/docs/install-mac"]);

/** Problems in one page's text: a version other than `want`, or old signing wording outside 0.1.0 text. */
export function versionProblems(path, html, want) {
  const problems = [];
  const { text, ld } = texts(html);
  if (text.includes("%APP_VERSION%") || html.includes("%APP_VERSION%")) problems.push(`${path}: an unreplaced %APP_VERSION%`);
  const history = new Set([...text.matchAll(HISTORY)].map((m) => m.index + m[0].length - m[1].length));
  for (const m of text.matchAll(VERSION)) {
    const v = m[1];
    const at = m.index + m[0].length - v.length;
    if (v === want) continue;
    if (cmp(v, want) < 0 && (history.has(at) || path === "/whats-new" || SYNCED.has(path))) continue;
    problems.push(`${path}: shows version ${v}, the release is ${want}: "${sentenceAt(text, at).slice(0, 160)}"`);
  }
  for (const m of text.matchAll(/\b(\d+\.\d+\.\d+)\b/g)) {
    // Another program's own version, right after its name: "LM Studio 0.4.31", "Ollama 0.40.24", "Crawl4AI 0.9.7".
    if (/\b(?:LM Studio|Ollama|Crawl4AI) $/.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
    // A bare version newer than the release is never right ("0.1.2" while 0.1.1 is out).
    if (/^0\.\d+\.\d+$/.test(m[1]) && cmp(m[1], want) > 0) problems.push(`${path}: names ${m[1]}, newer than the release ${want}`);
  }
  for (const j of ld) {
    for (const m of j.matchAll(/"softwareVersion":"([^"]*)"/g)) if (m[1] !== want) problems.push(`${path}: JSON-LD softwareVersion ${m[1]}, the release is ${want}`);
  }
  if (cmp(want, UPDATES_FROM) >= 0 && path !== "/whats-new") {
    for (const m of text.matchAll(OLD_UPDATES)) {
      // A block about 0.1.1 or 0.1.0 may say what those did: "0.1.1 can only point you to the release page".
      const block = lineAt(text, m.index);
      if (!/\b0\.1\.[01]\b/.test(block)) problems.push(`${path}: "${m[0]}" (before in-app updates) outside text about 0.1.1: "${sentenceAt(text, m.index).slice(0, 160)}"`);
    }
  }
  if (!SYNCED.has(path)) {
    for (const m of text.matchAll(OLD_WORDING)) {
      // The block it is in (a paragraph, a list item) must be about 0.1.0: "Still on 0.1.0? It was not signed".
      const block = lineAt(text, m.index);
      if (!/\b0\.1\.0\b/.test(block)) problems.push(`${path}: "${m[0]}" outside text about 0.1.0: "${sentenceAt(text, m.index).slice(0, 160)}"`);
    }
  }
  return problems;
}

/** Every built page and llms.txt. */
export function checkVersions(dist, want) {
  const problems = [];
  for (const p of pages(dist)) problems.push(...versionProblems(p.path, p.html, want));
  const llms = readFileSync(join(dist, "llms.txt"), "utf8");
  problems.push(...versionProblems("/llms.txt", `<html><body>${llms.replace(/</g, "&lt;")}</body></html>`, want));
  return problems;
}
