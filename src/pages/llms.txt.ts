// llms.txt.ts: a short, plain summary of the site for language models (llmstxt.org), with the pages
// worth reading. Same facts as the pages; only approved blog posts are listed.
import type { APIRoute } from "astro";
import { publicPosts } from "../lib/drafts";
import { APP_RELEASED, APP_VERSION, SITE } from "../config";

export const GET: APIRoute = async () => {
  const u = (p: string) => new URL(p, SITE.url).toString();
  const posts = await publicPosts();
  const body = `# Manualyst

> Manualyst is a Mac app that answers questions from the manuals and documents you import. Every answer cites the page number printed in the document, and tapping a reference opens that page. It runs on your Mac with Claude Code signed in with your own paid Claude subscription.

Facts:
- Released: Manualyst ${APP_VERSION} for Mac (macOS 12 or later, Apple silicon and Intel), ${APP_RELEASED}, signed with an Apple Developer ID and notarized. It checks for a newer version once a day; when the user chooses Download and Install it downloads the update, checks its size, checksum and signature, and installs it on restart or at the next quit (the signed copy in Applications, on an account that may replace it; any other copy gets the release page). Updating from 0.1.1 is one manual download.
- Requires Claude Code signed in with the user's own paid Claude subscription. The app runs on the user's Mac; an optional Manualyst account exists only for private links and downloads.
- Imports PDF, Word, HTML, Markdown and text files, or links to them. Setup installs Docling (better tables, figures; needed for Word and HTML) after asking once; the user may decline.
- Images: a PNG, JPEG, WebP or HEIC file imports as a document of one page. With Docling the page's text is OCR of the whole picture; the picture is the page's figure, which Claude can describe. The stored figure is a copy: upright, PNG or JPEG, at most 4 MB and 8,000 pixels on a side, without the file's metadata (place, time, camera, thumbnail) except its color profile; the imported file is kept beside it on the Mac. HEIC needs ffmpeg 9 or later, or macOS's sips. GIF files and links to images are not imported.
- Recordings: audio and video files and YouTube links (audio only) are transcribed on the Mac with Whisper, up to 9 hours 45 minutes each (a YouTube video up to 4 hours), in 15-minute parts; speaker labels are optional, set up from the app's setup screen with a free Hugging Face account and one sign-in in Terminal; Apple silicon and macOS 14 or later. Caption files (.vtt, .srt) and timed text transcripts import as a recording's transcript without audio or Whisper, so they work on an Intel Mac too. Answers cite the moment (for example "12:47") and the viewer plays the recording from there.
- Citations use the page labels printed in the document (for example "p. 251", "p. iv", "p. e878"), or "pdf-N" and "sec-N" for unnumbered pages and sections.
- Check sources looks up each value and quote in a chat answer, or in a page the assistant wrote, on the page it cites, without a model call. It is a heuristic and reports "not found on the cited page", never "wrong".
- Figures in PDFs are described by Claude and searchable; pages in other languages are translated into English for search, and quotes stay in the original.
- The assistant's Claude Code built-in tools are off: it reads documents through read-only tools for one project and writes only requested pages into their own folder.
- Voice input: the microphone button in the question box records a question and the same Whisper turns it into text on the Mac (one clip, up to 5 minutes; Apple silicon and macOS 14 or later). The sound never leaves the computer and nothing is sent until the user sends the message.
- Web pages imported from a link or a saved HTML file are read as their main content, without the site's navigation, sidebars and footer.
- Claude Code's telemetry: every run the app starts sets Claude Code's switches for no telemetry and no error reports, except the user's own chat with an advisor, which keeps telemetry on (the advisor needs it) and error reports off.
- From the source only (not in the app yet; a public source release is planned): phone access through a private link; and, as a preview, an agent skill for the manualyst command line. The manualyst command line itself (--json on every command) comes with the source, and the app's Setup and Checks can install it on a click.
- Not available: Windows (planned), phone apps, audio or video overviews, a free tier.

## Pages
- [Home](${u("/")}): what it does, in the real app
- [How it works](${u("/how-it-works")}): import, describe and translate, search, ask, check; what leaves the computer
- [Manualyst vs Gemini Notebook (NotebookLM)](${u("/compare/notebooklm")}): a sourced comparison, checked 2026-11-30
- [Showcase](${u("/showcase")}): clips and screens of the real app
- [Download for Mac](${u("/download/mac")})
- [Install it on a Mac](${u("/docs/install-mac")}): download, first open, updates
- [Docs](${u("/docs")})
- [Recordings](${u("/docs/recordings")}): audio, video and YouTube links as cited transcripts
- [Check sources](${u("/docs/check-sources")}): checking an answer against its pages
- [Docling](${u("/docs/docling")}): what it adds to PDFs, and installing it
- [Privacy](${u("/privacy")})
${posts.length ? `\n## Blog\n${posts.map((p) => `- [${p.data.title}](${u(`/blog/${p.id}`)}): ${p.data.description}`).join("\n")}\n` : ""}`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
