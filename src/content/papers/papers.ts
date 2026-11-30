// papers.ts: the paper explainers of the showcase, read at build time from src/content/papers/*.json (one file
// per paper: the paper, its license and attribution, the runs that made the explainer with their measured time
// and cost, and its Check sources summary). A paper is shown
// only when its explainer and posters are in public/showcase/<slug>/ and its clip in public/media/papers/.
import { existsSync } from "node:fs";
import { join } from "node:path";

export interface Run {
  what: string;
  model?: string;
  effort?: string;
  seconds?: number;
  usd?: number;
  turns?: number;
  note?: string;
}
export interface Paper {
  slug: string;
  order: number;
  field: string;
  title: string;
  shortTitle: string;
  authors: string[];
  arxiv: string;
  version: string;
  submitted: string;
  attribution: string;
  /** What the explainer lets a reader do, one paragraph. */
  summary: string;
  /** One line for the gallery card. */
  teaser: string;
  /** The model that wrote the explainer, as shown, and its id. */
  model: string;
  modelId: string;
  effort: string;
  /** The advisor the run had (the owner's Claude Code setting) and how often it was consulted, as shown. */
  advisor?: string;
  /** Every claude run behind the page, in order: import steps, the build, each fix turn. */
  runs: Run[];
  /** The explainer's file size in bytes and its sections, for the page. */
  explainer: { bytes: number; sections: string[]; built: string };
  /** The Check sources report of the final file, as label and value rows. */
  check: { values: [string, string][]; quotes: [string, string][]; note: string };
  /** What the phone clip shows. */
  clip: string;
  /** Exceptions to the license, kept out of the explainer (third-party figures). */
  excluded?: string;
  /** Anything else worth knowing about how it was made (a comparison run not in the table). */
  aside?: string;
  motif: "swimmer" | "oscillators" | "bee" | "walks";
}

const pub = join(process.cwd(), "public");
const found = Object.values(import.meta.glob<{ default: Paper }>("../../content/papers/*.json", { eager: true })).map((m) => m.default);

const ready = (p: Paper) =>
  ["explainer.htm", "poster-light.webp", "poster-dark.webp", "poster-wide-light.webp", "poster-wide-dark.webp"].every((f) => existsSync(join(pub, "showcase", p.slug, f))) &&
  ["light", "dark"].every((t) => ["mp4", "webm"].every((x) => existsSync(join(pub, "media", "papers", `${p.slug}-${t}.${x}`))) && existsSync(join(pub, "media", "papers", `${p.slug}-${t}-poster.webp`)));

export const papers: Paper[] = found.filter(ready).sort((a, b) => a.order - b.order);

export const totalSeconds = (p: Paper) => p.runs.reduce((s, r) => s + (r.seconds ?? 0), 0);
export const totalUsd = (p: Paper) => p.runs.reduce((s, r) => s + (r.usd ?? 0), 0);
export const usd = (n: number) => `$${n.toFixed(2)}`;
export const minutes = (s: number) => (s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);
/** The main build run: the first run that wrote the explainer. */
export const build = (p: Paper) => p.runs.find((r) => /build/i.test(r.what)) ?? p.runs[0];
