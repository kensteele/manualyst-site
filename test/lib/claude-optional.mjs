// claude-optional.mjs: finds the paragraphs that say or suggest that Manualyst needs Claude without naming the other
// choice. Since 0.1.18 a model in LM Studio or Ollama is enough to set the app up and to ask questions, so a paragraph
// that names a Claude plan, Claude Code or an API key as what the app or its answers need, run on or go to must name
// that choice too, in the same paragraph: a reader, a search result or an AI answer often has only that one.
// What only Claude does as an extra (figure descriptions, a document graph) is not looked for: the rules below want the
// app, its answers or a question beside Claude's name. claude-optional.test.mjs has the allowed exceptions.
// Two kinds of rule: RULES pass when the paragraph names the local choice; ALWAYS fail whatever else it names, since a
// paragraph can name LM Studio and still call Claude a must. These are patterns, not a reader: a new wording can get past
// them, and the test file keeps the made-up ones that do.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { files, pages } from "./site.mjs";

const CLAUDE = String.raw`(?:Claude(?!\.ai|[ -]Desktop| Projects)(?: Code| Pro|'s)?|API key)`;
// Anthropic's name counts too, for its account, plan or sign-in.
const MAKER = String.raw`(?:Claude(?!\.ai|[ -]Desktop| Projects)(?: Code| Pro)?|Anthropic)`;
/** What a paragraph says of Claude, by the name of the rule. */
export const RULES = {
  needs: new RegExp(String.raw`(?<!\bnot |n't )\b(?:needs?(?! no )|requires?|required|has to be|have to be|must|only with)\b[^.;:]{0,140}\b${CLAUDE}|\b${CLAUDE}\b[^.;:]{0,60}\b(?:(?:is|are) (?:needed|required|installed|mandatory|compulsory|essential|a must)|(?:has to|have to|must) be (?:needed|required|installed|set up|signed in))\b`, "i"),
  "runs on": new RegExp(String.raw`\b(?:answers?|questions?|chats?|Manualyst|app|they|it|everything)\b[^.;]{0,90}\b(?:runs?|run by|go|goes|going|works?|sent|starts?|uses?) (?:through |on |with |to |in |by )?(?:the |your |their |its |own |paid |a |an )*${CLAUDE}`, "i"),
  "written by": /\b(?:written|writes?|answered|given) (?:by|through) Claude|\banswers? (?:come|comes|came) from Claude|\bClaude (?:answers|to write the answer)/i,
  "your own plan": /\b(?:your|the user's) own (?:paid )?(?:Claude (?:plan|subscription|account|Pro)|plan or (?:API )?key)|\bown Claude plan|\bset up Claude Code/i,
  "works with": new RegExp(String.raw`\b(?:works?|free|comes?|bundled) with (?:your |a |an |the |any )?(?:own |paid )?${MAKER}`, "i"),
  "sign in first": new RegExp(String.raw`\bsign(?:ed|ing)? in to ${MAKER}\b[^.]{0,40}\b(?:to (?:begin|start|use)|first|then|before)|\b(?:first|before you (?:start|begin)|step 1)\b[^.]{0,40}\b(?:sign(?:ed)? in to|install) ${MAKER}`, "i"),
  "an account": new RegExp(String.raw`(?<!\bnot |n't )\b(?:needs?(?! no )|requires?|required|must have)\b[^.;]{0,80}\b(?:an? )?(?:${MAKER} (?:account|subscription|plan|sign-in)|subscription to ${MAKER})|\b${MAKER} (?:account|subscription|plan)\b[^.;]{0,40}\b(?:is|are) (?:required|needed|all it takes)|\bA Claude Pro, Max or Ultra plan is all it takes`, "i"),
  "built on": new RegExp(String.raw`\b(?:powered by|built on|a front end for|depends on|rel(?:y|ies) on) ${MAKER}|\b${MAKER}\b[^.;]{0,20}\bis a prerequisite|\b(?:prerequisites?|requires?|requirements?|you need)\s*:[^.]{0,80}${MAKER}`, "i"),
  "its price": new RegExp(String.raw`\b(?:price|costs?)\b[^.;]{0,50}\b(?:is|beyond|besides|except) (?:your |a |the )?${MAKER}`, "i"),
  "Claude answers": new RegExp(String.raw`\bClaude reads your [^.;]{0,40}\band answers\b|\bevery answer is Claude's|\bClaude does the answering|\bClaude (?:Code )?(?:writes|gives) (?:every|each|all|the) answers?\b|\b${MAKER} is the only (?:model|way|assistant)\b|\b(?:brain|engine|model) behind (?:Manualyst|the app|it) is ${MAKER}|\b(?:Manualyst|the app) talks to ${MAKER}|\banswers? (?:comes?|came) from ${MAKER}|\b${MAKER} (?:plan|subscription|account) pays for (?:every|each|the|your) answers?`, "i"),
  "a first step": new RegExp(String.raw`(?:^|[.!?] )(?:first,? )?(?:get|buy|have|install|set up|subscribe to|sign up for|log ?in (?:to|with)|sign in (?:to|with)) (?:a |an |your )?(?:own |paid )*${MAKER}\b[^.!?]{0,40}\b(?:first|then|ready|before|to (?:get started|start|begin|use))\b`, "i"),
  "who it is for": new RegExp(String.raw`\bfor (?:people|anyone|everyone|those|users|owners) (?:with|who (?:have|pay for)) ${MAKER.replace("(?:Claude", "(?:an? )?(?:Claude")}|\b(?:wrapper|shell|front end|layer) (?:around|over|on top of) ${MAKER}|\b(?:exclusively|entirely|solely) (?:on|with|through) ${MAKER}`, "i"),
};
/** What no other word in the paragraph excuses: Claude is called a must, or its absence the end of the answers. */
const PLAN = String.raw`(?:a |an |the |your )?(?:own |paid )*${MAKER}(?: (?:plan|account|subscription))?`;
export const ALWAYS = {
  "not without": /\b(?:cannot|can't|can not|do(?:es)? not (?:work|run|answer)|don't|doesn't|will not|won't)\b[^.;:]{0,60}\bwithout (?:a )?Claude/i,
  "no way without": new RegExp(String.raw`\bno way to\b[^.;]{0,40}\bwithout ${PLAN}`, "i"),
  "only with": new RegExp(String.raw`\b(?:(?:Manualyst|the app|it|answers?) only (?:works?|runs?|answers?) (?:with|through)|(?:Manualyst|the app|answers?|questions?)\b[^.;:]{0,30}\b(?:works?|runs?|answers?) only (?:with|through|if you (?:use|have))) ${PLAN}\b(?!'s| Code's)`, "i"),
  "nothing without": new RegExp(String.raw`\bwithout ${PLAN},? (?:there (?:is|are) no (?:answers?|way)|nothing (?:answers|works|runs))|\bno ${MAKER}(?: (?:plan|account|subscription))?, no answers?`, "i"),
  "nothing else": new RegExp(String.raw`\bonly (?:Claude|Anthropic) (?:can |may )?answers?\b|\blocal models? (?:is|are) not (?:supported|possible|offered)|\b(?:only possible|not possible without|possible only) (?:with )?${PLAN}|\b(?:cannot|can't|will not|won't|does not|doesn't) (?:start|open|work|run|answer) (?:until|unless) (?:you (?:have|install|sign in to|set up) )?${PLAN}`, "i"),
  // "It needs Claude Code, or a model in LM Studio" gives the choice; "Unlike Ollama, it needs Claude Code" does not.
  "a must": new RegExp(String.raw`\b(?:Manualyst|the app|it|you) (?:still |also |will |always )?(?:needs?|requires?|must have) ${PLAN}\b(?![^.;]{0,120}\bor\b)`, "i"),
};
/** The other choice, by any name the site gives it. "Without Claude" alone is not one: it can end in "nothing answers". */
export const LOCAL = /LM Studio|Ollama|local model|Claude is not required|\b(?:works?|answers?) without Claude/i;
/** "If you use Claude Code" and "With Claude, ..." are conditions, not claims, and so is what follows from the choice
 *  ("If you choose Claude, you need a plan"): the rules read the sentence without them. */
const CHOSEN = /\bif you (?:use|choose|pick) Claude(?: Code)?,[^.;]*/gi;
const CONDITION = /\bif you (?:use|choose|pick) Claude(?: Code)?\b|(?<=^|[.!?] )With Claude(?: Code)?(?=,)/g;

const clean = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();
const BLOCKS = "p,li,dd,dt,td,th,h1,h2,h3,h4,h5,h6,figcaption,caption,blockquote,summary";

const SKIP = /^(?:SCRIPT|STYLE|TEMPLATE|HEAD)$/;
// Boxes that hold paragraphs of their own; anything else outside a block (a span, a link, a button) is part of a line.
const BOXES = "div,section,main,article,nav,header,footer,aside,figure,details,ul,ol,dl,table,form,fieldset,body";

/** The text outside the blocks: what stands in a bare div, span, link or button, one line for each run of it. */
function loose(el, out) {
  let run = [];
  const flush = () => { out.push(clean(run.join(" ")).replace(/ (?=[.,;:!?])/g, "")); run = []; };
  for (const n of el.childNodes) {
    if (!n.tagName) { if (n.nodeType === 3) run.push(n.text); continue; }
    if (SKIP.test(n.tagName)) continue;
    const block = n.matches(BLOCKS);
    if (!block && !n.matches(BOXES) && !n.querySelector(`${BLOCKS},${BOXES}`)) { run.push(n.text); if (/^(?:A|BUTTON)$/.test(n.tagName)) out.push(clean(n.text)); continue; }
    flush();
    // A block is read by paragraphs(); only the boxes inside one that has blocks of its own still hide loose text.
    if (!block) loose(n, out);
    else if (n.querySelector(BLOCKS)) for (const c of n.childNodes) if (c.tagName && !c.matches(BLOCKS) && c.querySelector(BLOCKS)) loose(c, out);
  }
  flush();
}

/** The paragraphs of a built page: its innermost blocks, the text outside them, its title, its description, its image
 *  texts and its structured answers. */
export function paragraphs(page) {
  const out = [];
  const { root } = page;
  for (const el of root.querySelectorAll(BLOCKS)) {
    // A list item with paragraphs or lists of its own: only the words that stand in it directly.
    const inner = el.querySelector(BLOCKS);
    out.push(clean(inner ? el.childNodes.filter((n) => !(n.querySelector && (n.matches?.(BLOCKS) || n.querySelector(BLOCKS)) || /^(UL|OL)$/.test(n.tagName ?? ""))).map((n) => n.text).join(" ") : el.text));
  }
  loose(root.querySelector("body") ?? root, out);
  for (const t of root.querySelectorAll("title")) out.push(clean(t.text));
  for (const m of root.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"],meta[property="og:image:alt"]')) out.push(clean(m.getAttribute("content") ?? ""));
  for (const a of ["alt", "aria-label", "title", "placeholder"]) for (const i of root.querySelectorAll(`[${a}]`)) out.push(clean(i.getAttribute(a) ?? ""));
  const strings = (v) => { if (typeof v === "string") out.push(clean(v)); else if (v && typeof v === "object") Object.values(v).forEach(strings); };
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) strings(JSON.parse(s.textContent));
  return [...new Set(out.filter(Boolean))];
}

/** The paragraphs of a text file: its blocks between empty lines, each list item and table row alone. */
export const textParagraphs = (text) => text.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.) |\||#{1,6} )/).map(clean).filter(Boolean);

/** The rules a paragraph breaks, or [] when it names the local choice, only asks a question or says nothing of the kind. */
export function broken(paragraph) {
  if (/^[^.:!]*\?$/.test(paragraph)) return [];
  const hits = (rules, text) => Object.entries(rules).filter(([, re]) => re.test(text)).map(([name]) => name);
  const text = paragraph.replace(CHOSEN, "");
  const always = hits(ALWAYS, text);
  return always.length || LOCAL.test(paragraph) ? always : hits(RULES, text.replace(CONDITION, "if you like"));
}

/** Every paragraph of a build that needs a look: { where, text, rules }. */
export function claudeOnly(dist) {
  const all = pages(dist).map((p) => [p.path, paragraphs(p)]);
  for (const f of files(dist).filter((f) => /^[^/]+\.(?:txt|md|xml)$/.test(f))) all.push([`/${f}`, textParagraphs(readFileSync(join(dist, f), "utf8"))]);
  return all.flatMap(([where, list]) => list.map((text) => ({ where, text, rules: broken(text) })).filter((x) => x.rules.length));
}
