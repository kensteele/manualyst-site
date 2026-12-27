// llms.txt.ts: a short, plain summary of the site for language models (llmstxt.org), with the pages
// worth reading. Same facts as the pages; only approved blog posts are listed.
import type { APIRoute } from "astro";
import { publicPosts } from "../lib/drafts";
import { ACCOUNT, APP_RELEASED, APP_VERSION, DEFINITION, FREE_DOWNLOAD, REQUIREMENTS, SITE } from "../config";
import { CHECKED_ISO, HEADING } from "../lib/compare";
import { GUIDES } from "../lib/guides";
import { all as explainers, isPatent } from "../content/papers/papers";

export const GET: APIRoute = async () => {
  const u = (p: string) => new URL(p, SITE.url).toString();
  const posts = await publicPosts();
  const shown = explainers.map((p) => `- [${p.shortTitle}](${u(`/showcase/${p.slug}`)}): ${isPatent(p) ? `an explainer of the patent ${p.patent?.number}` : `an explainer of the paper "${p.title}" (arXiv ${p.arxiv})`}, made by Manualyst with ${p.model}`).join("\n");
  const body = `# Manualyst

> ${DEFINITION} Tapping a reference opens that page.

Facts:
- Price: free. ${REQUIREMENTS} Manualyst has no subscription of its own.
- Released: Manualyst ${APP_VERSION} for Mac (macOS 13 or later, Apple silicon and Intel), ${APP_RELEASED}, signed with an Apple Developer ID and notarized. ${FREE_DOWNLOAD} It checks for a newer version once a day, asking Manualyst's own service; from 0.1.16 the request needs no account and carries nothing about the user or the library. When the user chooses Download and Install it downloads the update, checks its size, checksum and signature, and installs it on restart or at the next quit (the signed copy in Applications, on a macOS account that may replace it; any other copy gets the download page). A copy at 0.1.11 to 0.1.15 checks only while signed in to a free Manualyst account (an email address and the 6-digit code sent to it), or is replaced by one download from the site. A copy at 0.1.10 or earlier asks GitHub and finds no newer version: download the current one once from the site and replace the app.
- Share link (from 0.1.11; tested against stand-ins before that release, the live service is new): a page the assistant made can be shared with a private link, viewed at manualyst.com/s/<id>. The page is encrypted on the user's Mac and the key never goes to the service (it is in the link, and kept on the sharer's Mac), so the service cannot read the page. A link lasts 1, 7 or 30 days, can be limited to the first view, and can be revoked. Sharing needs an approved Manualyst account; from 0.1.13 it does not depend on the project's Publish setting.
- Requires: ${REQUIREMENTS} An API key reaches Claude Code's runs in the Mac app only through Claude Code's own settings or sign-in (${u("/docs/claude-plan")}). The app runs on the user's Mac. ${ACCOUNT}
- A model in LM Studio or Ollama (from 0.1.18): it answers questions with read-only tools and cites the pages it read; a cited page it did not read is marked "not read". Only with Claude Code: web lookup, interactive pages and charts, figures, attachments, code, the document graph, and what runs after an import (suggested questions, the profile, figure descriptions, translation, speaker names). The question, the chat so far, the profile and the pages go to that program at 127.0.0.1; LM Studio may pass them to a computer linked with LM Link, and Ollama contacts the internet for its own updates. Measured on 25 December 2026 with up to 14 easy questions over two short made-up PDFs, on one Mac (M3 Max, 128 GB), right after every answer was read: Inkling 2 Mini 14 of 14, Qwen3.8 27B 14 of 14, gpt-oss 20B 14 of 14, Qwen4 35B A3B 12 of 14, qwen3:30b-a3b 10 of 14, Muse Glimmer 1.5 0 of 3; through the app's own server, on 26 December 2026, six of these questions once each, three on Inkling 2 Mini and three on gpt-oss 20B, all six right with the right page (${u("/guides/lm-studio-ollama-rag")}). Claude Code is the way the citations are measured on real documents.
- One way to answer is enough for Setup (from 0.1.18), and it need not be Claude: LM Studio or Ollama running with a model that supports tool use, Claude Code, or a service with a key. Claude's models are listed as the installed Claude Code names them; without a pick the app and manualyst ask start on Opus 5.5 at high effort. The app unloads a model it loaded into LM Studio when it quits or after 30 minutes without a question; Ollama frees its own after 30 minutes without a question.
- Your own API key without Claude Code (from 0.1.18; new, not yet tried by us on a live account): a key for Anthropic, OpenAI or another service with an OpenAI-compatible address, kept in the macOS keychain; the question, the chat so far, the project's name and instructions, the document titles and the pages go to that service, which bills the user; the profile and maintenance log go along to Anthropic, and to others only when switched on (${u("/docs/claude-plan#with-your-own-key-without-claude-code")}).
- Kinds of project: sets of documents, research papers, patents, recordings and legal papers; and appliances, electronics, tools, vehicles and other items with their manuals; each kind with its own rules (a paper's claims apart from its evidence; a patent's claims apart from its description, with the paragraph, claim or figure number; no legal opinion on patents or legal papers).
- Interactive pages: an empty chat has three buttons, Quick Card (one screen), Interactive Guide (sections to explore) and Animated Explainer (scenes with a recap), each an HTML page written from the project's documents with page references, opened in a sandboxed viewer, checked in headless Chrome, and checkable with Check sources. Measured: a Quick Card 5.4 to 8.9 minutes and $2.52 to $3.68 on Opus 5.5 (one on Fable 5.2, $5.19); an Animated Explainer 997 seconds to 40 minutes and $5.61 to $17.74 for its build, API-equivalent (${u("/docs/interactive-pages")}).
- Imports PDF, Word, HTML, Markdown and text files, or links to them. Setup installs Docling (better tables, figures, OCR of scans; needed for Word and HTML) after asking once; the user may decline. Docling needs an Apple silicon Mac; on an Intel Mac PDFs are read as text. From 0.1.17, on Apple silicon with macOS 14 or later, Setup installs the one Docling version that Manualyst was tested with.
- Images: a PNG, JPEG, WebP or HEIC file imports as a document of one page. With Docling the page's text is OCR of the whole picture; the picture is the page's figure, which Claude can describe. The stored figure is a copy: upright, PNG or JPEG, at most 4 MB and 8,000 pixels on a side, without the file's metadata (place, time, camera, thumbnail) except its color profile; the imported file is kept beside it on the Mac. HEIC needs ffmpeg 9 or later, or macOS's sips. GIF files and links to images are not imported.
- Recordings: audio and video files and YouTube links (audio only) are transcribed on the Mac with Whisper, up to 9 hours 45 minutes each (a YouTube video up to 4 hours), in 15-minute parts; speaker labels are optional, set up from the app's setup screen with a free Hugging Face account and one sign-in in Terminal; Apple silicon and macOS 14 or later. Caption files (.vtt, .srt) and timed text transcripts import as a recording's transcript without audio or Whisper, so they work on an Intel Mac too. Answers cite the moment (for example "12:47") and the viewer plays the recording from there. From 0.1.11 Manualyst can suggest who "Speaker 1" and "Speaker 2" are from what is said (a Claude run; a name is filled in by itself only when the transcript shows it plainly; without Claude Code this is left out), and a YouTube video's comments can be read into a searchable document of their own, one thread to a page, only when the user asks.
- Citations use the page labels printed in the document (for example "p. 251", "p. iv", "p. e878"), or "pdf-N" and "sec-N" for unnumbered pages and sections.
- Check sources looks up each value and quote in a chat answer, or in a page the assistant wrote, on the page it cites, without a model call. It is a heuristic and reports "not found on the cited page", never "wrong". From 0.1.17, after the check, a tap on a citation opens its page with the quoted words marked (quotes only, not values).
- Save as CSV (from 0.1.17): a button under a table in a reply saves it for a spreadsheet, with a last column, Sources, for the document and page a row cites. It saves a table of an answer, not every table of a PDF.
- Figures in PDFs are cut out with Docling and described by Claude for search (every figure of a document with fewer than 20, else those on pages with fewer than 40 words of text); pages in other languages are translated into English for search, and quotes stay in the original. Both are extras: without Claude Code, import, page search and answers still work. They run by themselves only if Claude Code is used (it is set up, and not set to Never use it in the app's Settings), and only for a small document (at most 40 pages and 120,000 characters, with at most 40 figures or pages to do); a larger one waits for the user's go, with an estimate.
- With any model the assistant reads documents through read-only tools for one project. With Claude, Claude Code's built-in tools are off, and it writes only requested pages into their own folder.
- Voice input: the microphone button in the question box records a question and the same Whisper turns it into text on the Mac (one clip, up to 5 minutes; Apple silicon and macOS 14 or later). The sound never leaves the computer and nothing is sent until the user sends the message.
- Web pages imported from a link or a saved HTML file are read as their main content, without the site's navigation, sidebars and footer.
- Websites (from 0.1.14): a site's address pasted in the Library or the New project dialog is crawled into the project, 25 pages unless the user chooses more; an address with a path imports that one page. Each page is cited with its address, and Crawl again brings the site up to date. The chat can propose more pages of the site, added only when the user presses Add these pages. A project made of crawled sites is a Website project: answers say a price or version is as of the crawl. The crawler, agent-browser, is offered in Setup and Checks (about 9 MB).
- A site on the user's own Mac or network (from 0.1.19), http too: crawled after a yes at the user's own risk, for one crawl, only at the Mac that runs Manualyst and not over the phone link. Nothing is loaded from the internet during it, so a site that builds its text with a script from there reads as empty. The document starts as Not for publishing.
- A site's robots.txt is followed. When it refuses a crawl, the user can go on for that one crawl, at their own risk (from 0.1.19); the page limit and the pause between pages stay, and the document says that robots.txt was not followed. Pages the chat proposes always follow it.
- A site that turns programs away (from 0.1.19): after a yes at the user's own risk, one further try with a browser that looks more like a person's, which needs Crawl4AI. It may not get further; it solves no captcha and signs in nowhere.
- Code (from 0.1.15): a public GitHub repository's link, or a folder of code on the Mac, is added to a project, and an answer with local tools on cites the file and its lines. Local tools are read-only and the app asks before it turns them on. Private repositories and other hosts are not supported.
- Folders (from 0.1.15): a folder of documents, or a zip of one, is imported at once, after a list of what will be imported and what is skipped and why.
- Phone link (from 0.1.15): off until the user turns it on; a key-protected link to the app on the user's own Mac through a Cloudflare quick tunnel, closed after 12 hours, on Turn off or when the app quits. It needs cloudflared. From 0.1.16 the link is shown once its address answers, which can take Cloudflare several minutes. It is not a phone app.
- Document graphs (optional): with graphify installed from Setup and Checks (Apple silicon and macOS 14 or later; by hand on an Intel Mac), Claude reads each page of a project's documents once, one run a page, and the app keeps a graph of what they name and how it relates, each relation with its page and a quote. Building asks first with the pages, cost and time, except for a small document (at most 40 pages and 120,000 characters) imported into a project whose graph switch is on, if Claude Code is used. The user's own chats can search the graph, and the Map of the documents draws it.
- Legal projects: the Legal kind keeps what a paper alleges apart from what a court ordered, says which date is which, and cites the page and the document's own locator. It gives no legal advice. No legal texts come with the app.
- Use in other apps (an advanced option): a ready configuration lets Claude Code, Claude Desktop or another MCP client on the same Mac search and read one project's documents through read-only tools, without the project's profile or maintenance log.
- Claude Code's telemetry: every run the app starts sets Claude Code's switches for no telemetry and no error reports, except the user's own chat with an advisor, which keeps telemetry on (the advisor needs it) and error reports off.
- From the source only (not in the app yet; a public source release is planned): as a preview, an agent skill for the manualyst command line. The manualyst command line itself (--json on every command) comes with the source, and the app's Setup and Checks can install it on a click.
- Not available: Windows (planned), phone apps, audio or video overviews, and links for other people to ask your library (Share link shares one page).

## Pages
- [Home](${u("/")}): what it does, in the real app
- [How it works](${u("/how-it-works")}): an AI document reader, step by step: import, describe and translate, search, ask, check; what leaves the computer
- [${HEADING}](${u("/compare/notebooklm")}): a sourced comparison, checked ${CHECKED_ISO}
- [Compare](${u("/compare")}): every comparison on the site, each from the other tool's own pages
- [Showcase](${u("/showcase")}): paper and patent explainers made with Manualyst, with each run's model, time and cost and its Check sources report, then clips of the real app
- [Download for Mac](${u("/download/mac")})
- [Install it on a Mac](${u("/docs/install-mac")}): download, first open, updates
- [Your Claude plan, an API key or a local model](${u("/docs/claude-plan")}): Claude is not required; what a model in LM Studio or Ollama, a Claude plan or an API key takes, measured usage, what leaves the Mac, what a run may do
- [Research papers](${u("/docs/research-papers")}): the Research kind and its explainers
- [Patents](${u("/docs/patents")}): the Patent kind and its explainers
- [What's new](${u("/whats-new")}): what each version added
- [Docs](${u("/docs")})
- [What Manualyst does, and its limits](${u("/docs/limits")}): short, dated answers on what it reads, what it costs, where documents are kept, citations and limits
- [Pricing](${u("/pricing.md")}): what Manualyst costs, as plain Markdown
- [Quick start from the terminal](${u("/docs/quick-start")}): running from the source
- [Phone access](${u("/docs/phone")}): a private link to the app on your own Mac, for your phone
- [Command line](${u("/docs/cli")}): the manualyst command, its JSON output and exit codes
- [Recordings](${u("/docs/recordings")}): audio, video and YouTube links as cited transcripts
- [Check sources](${u("/docs/check-sources")}): looking up the numbers and quotes of an AI answer on the pages it cites
- [Document graphs and the Map of the documents](${u("/docs/document-graphs")}): how a project's documents connect; building a graph and what it costs
- [Legal document review](${u("/docs/legal")}): the Legal kind, what it changes and what it does not do
- [Quick Card, Interactive Guide and Animated Explainer](${u("/docs/interactive-pages")}): what each makes, measured time and cost, the sandbox, the page check, Check sources, Share link and Print
- [Owner's manuals](${u("/docs/manuals")}): asking about a car, an appliance, electronics or a tool and getting the page printed in its manual; the item kinds, the profile, recalls, drawings and other languages
- [Use in other apps](${u("/docs/other-apps")}): a project's documents in Claude Code, Claude Desktop or another MCP client
- [Share link and the Manualyst account](${u("/docs/share-link")}): a private link to a page the assistant made; what the account is for
- [Docling](${u("/docs/docling")}): what it adds to PDFs, and installing it
- [Privacy](${u("/privacy")})
- [llms-full.txt](${u("/llms-full.txt")}): the docs and the comparison as one Markdown file

## Guides and comparisons
${GUIDES.map((g) => `- [${g.label}](${u(g.path)}): ${g.summary}`).join("\n")}

## Showcase explainers
${shown}
${posts.length ? `\n## Blog\n${posts.map((p) => `- [${p.data.title}](${u(`/blog/${p.id}`)}): ${p.data.description}`).join("\n")}\n` : ""}`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
