// media.ts: which recordings exist in public/media, read at build time, so a page shows a clip only when
// its files are there (a missing poster would be a broken frame). Terminal recordings carry their pixel
// size and a caption here. Every file listed must be on the owner's approval list (README).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const pub = join(process.cwd(), "public", "media");
const list = (d: string) => (existsSync(join(pub, d)) ? readdirSync(join(pub, d)) : []);

const clipFiles = list("clips");
const clips = new Set(
  clipFiles
    .filter((f) => f.endsWith("-light.mp4"))
    .map((f) => f.replace(/-light\.mp4$/, ""))
    .filter((n) => ["light", "dark"].every((t) => clipFiles.includes(`${n}-${t}.mp4`) && clipFiles.includes(`${n}-${t}.webm`) && clipFiles.includes(`${n}-${t}-poster.webp`))),
);

const stillFiles = list("stills");
const stills = new Set(stillFiles.filter((f) => f.endsWith("-light.webp")).map((f) => f.replace(/-light\.webp$/, "")).filter((n) => stillFiles.includes(`${n}-dark.webp`)));

const TERM: Record<string, { width: number; height: number; caption?: string }> = {
  "cli-tour": { width: 1200, height: 640, caption: "manualyst project list, then search: a drawing found by its figure description, and a page read in its translation." },
  "cli-ask": { width: 1200, height: 560, caption: "A real manualyst ask on the laptop manual, low effort, no web: 3 turns, 4.9 s. The line with its estimated cost is hidden." },
  "cli-sources": { width: 1200, height: 660, caption: "manualyst outputs sources on the guide the assistant wrote for the laptop." },
  "agent-skill": { width: 1200, height: 680, caption: "A real claude -p run with the manualyst skill (its streamed output formatted for the recording): it runs manualyst commands and answers with pages." },
};
const termFiles = list("term");
const term = new Map(
  Object.entries(TERM).filter(([n]) => termFiles.includes(`${n}.mp4`) && termFiles.includes(`${n}-poster.webp`)),
);

export const media = { clips, stills, term };

// A media URL with a short hash of the file's bytes, so a re-recorded clip or still is never served from a
// browser or CDN cache of the old one (vercel.json caches /media for a day).
const hashes = new Map<string, string>();
export function mediaUrl(path: string): string {
  let h = hashes.get(path);
  if (h === undefined) {
    const file = join(process.cwd(), "public", path);
    h = existsSync(file) ? createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 10) : "";
    hashes.set(path, h);
  }
  return h ? `${path}?v=${h}` : path;
}
