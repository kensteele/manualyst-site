// media.ts: which recordings exist in public/media, read at build time, so a page shows a clip only when
// its files are there (a missing poster would be a broken frame). Terminal recordings carry their pixel
// size and a caption here. Every file listed must be on the owner's approval list (README).
import { existsSync, readdirSync } from "node:fs";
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
  "cli-tour": { width: 1200, height: 640 },
  "cli-ask": { width: 1200, height: 640 },
  "cli-sources": { width: 1200, height: 640 },
  "cli-doctor": { width: 1200, height: 640 },
  "agent-skill": { width: 1200, height: 640 },
};
const termFiles = list("term");
const term = new Map(
  Object.entries(TERM).filter(([n]) => termFiles.includes(`${n}.mp4`) && termFiles.includes(`${n}-poster.webp`) && termFiles.includes(`${n}.webm`)),
);

export const media = { clips, stills, term };
