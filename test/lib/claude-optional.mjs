// claude-optional.mjs: finds the paragraphs that say or suggest that Manualyst needs Claude without naming the other
// choice. Since 0.1.18 a model in LM Studio or Ollama is enough to set the app up and to ask questions, so a paragraph
// that names a Claude plan, Claude Code or an API key as what the app or its answers need, run on or go to must name
// that choice too, in the same paragraph: a reader, a search result or an AI answer often has only that one.
// What only Claude does as an extra (figure descriptions, a document graph) is not looked for: the rules below want the
// app, its answers or a question beside Claude's name. claude-optional.test.mjs has the allowed exceptions.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { files, pages } from "./site.mjs";

const CLAUDE = String.raw`(?:Claude(?!\.ai|[ -]Desktop| Projects)(?: Code| Pro|'s)?|API key)`;
/** What a paragraph says of Claude, by the name of the rule. */
export const RULES = {
  needs: new RegExp(String.raw`\b(?:needs?(?! no )|requires?|required|has to be|have to be|must|only with)\b[^.;:]{0,140}\b${CLAUDE}|\b${CLAUDE}\b[^.;:]{0,60}\b(?:is|are|has to be|have to be) (?:needed|required|installed)`, "i"),
  "runs on": new RegExp(String.raw`\b(?:answers?|questions?|chats?|Manualyst|app|they|it)\b[^.;]{0,90}\b(?:runs?|run by|go|goes|going|works?|sent|starts?|uses?) (?:through |on |with |to |in |by )?(?:the |your |their |its |own |paid |a |an )*${CLAUDE}`, "i"),
  "written by": /\b(?:written|writes?|answered|given) (?:by|through) Claude|\banswers? (?:come|comes|came) from Claude|\bClaude (?:answers|to write the answer)/i,
  "your own plan": /\b(?:your|the user's) own (?:paid )?(?:Claude (?:plan|subscription|account|Pro)|plan or (?:API )?key)|\bown Claude plan|\bset up Claude Code/i,
};
/** The other choice, by any name the site gives it. */
export const LOCAL = /LM Studio|Ollama|local model|Claude is not required|without Claude/i;

const clean = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();
const BLOCKS = "p,li,dd,dt,td,th,h1,h2,h3,h4,h5,h6,figcaption,caption,blockquote,summary";

/** The paragraphs of a built page: its innermost blocks, its description, its image texts and its structured answers. */
export function paragraphs(page) {
  const out = [];
  const { root } = page;
  for (const el of root.querySelectorAll(BLOCKS)) {
    // A list item with paragraphs or lists of its own: only the words that stand in it directly.
    const inner = el.querySelector(BLOCKS);
    out.push(clean(inner ? el.childNodes.filter((n) => !(n.querySelector && (n.matches?.(BLOCKS) || n.querySelector(BLOCKS)) || /^(UL|OL)$/.test(n.tagName ?? ""))).map((n) => n.text).join(" ") : el.text));
  }
  for (const m of root.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[property="og:image:alt"]')) out.push(clean(m.getAttribute("content") ?? ""));
  for (const i of root.querySelectorAll("[alt],[aria-label]")) out.push(clean(i.getAttribute("alt") ?? i.getAttribute("aria-label") ?? ""));
  const strings = (v) => { if (typeof v === "string") out.push(clean(v)); else if (v && typeof v === "object") Object.values(v).forEach(strings); };
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) strings(JSON.parse(s.textContent));
  return [...new Set(out.filter(Boolean))];
}

/** The paragraphs of a text file: its blocks between empty lines, each list item and table row alone. */
export const textParagraphs = (text) => text.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.) |\||#{1,6} )/).map(clean).filter(Boolean);

/** "It does not work without Claude Code" names Claude's absence and still says that Claude is needed. */
export const NOT_WITHOUT = /\b(?:cannot|can't|can not|do(?:es)? not (?:work|run|answer)|don't|doesn't|will not|won't)\b[^.;:]{0,60}\bwithout (?:a )?Claude/i;

/** The rules a paragraph breaks, or [] when it names the local choice, only asks a question or says nothing of the kind. */
export function broken(paragraph) {
  if (NOT_WITHOUT.test(paragraph)) return ["not without"];
  if (LOCAL.test(paragraph) || /^[^.:!]*\?$/.test(paragraph)) return [];
  return Object.entries(RULES).filter(([, re]) => re.test(paragraph)).map(([name]) => name);
}

/** Every paragraph of a build that needs a look: { where, text, rules }. */
export function claudeOnly(dist) {
  const all = pages(dist).map((p) => [p.path, paragraphs(p)]);
  for (const f of files(dist).filter((f) => /^[^/]+\.(?:txt|md|xml)$/.test(f))) all.push([`/${f}`, textParagraphs(readFileSync(join(dist, f), "utf8"))]);
  return all.flatMap(([where, list]) => list.map((text) => ({ where, text, rules: broken(text) })).filter((x) => x.rules.length));
}
