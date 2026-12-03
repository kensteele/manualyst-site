# Landscape runs

One entry per run, newest last, headed `## YYYY-MM-DD` (a second run on the same day adds " (2)").
`test/static/landscape.test.mjs` checks the headings. Each entry has these lines:

- **Window**: what the run looked at (since each row's last check, or a stated start date).
- **Claude Code**: installed version, versions read, and what touches Manualyst (or "nothing").
- **Queries**: the WebSearch queries, in order.
- **Tools checked**: each tool with its new change, or "no change".
- **Issues filed**: URLs and titles, with the rolling 7-day count after this run.
- **Comments**: URLs.
- **Blog ideas**: calendar rows added, or ideas listed when the calendar is missing.
- **Skipped**: findings judged "nothing" or under the bar, one line each with the reason.

## 2026-12-02

First run, the day the skill was written. No earlier check, so the window was each tool's latest release or
dated page, with changes since 2026-11-30 (the compare page's check and the last full probe) read closely.

- **Window**: Claude Code after 2.1.332 (2.1.333 and 2.1.334); every other tool's newest dated change.
- **Claude Code**: installed 2.1.334. 2.1.334 (2026-12-01): auto-compact near 400K for `-p` runs on most
  1M models, rolling out (issue below). 2.1.333 (2026-11-30): `--tools` and `--allowedTools` stop the
  launch on some lists given as several values; the app passes each as one comma-joined value, and the
  probe passed 23 of 23 on 2.1.333, so nothing to do; stream-json gained `keep_alive` lines for SDK
  sessions (the live probe on 2.1.333 read the stream fine). No new model: the models overview's latest
  table is Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5, as `DEFAULT_MODELS` (Mythos models are limited
  availability).
- **Queries**: "Gemini Notebook new features December 2026"; "ChatGPT projects files update November 2026
  release notes"; "Claude Projects knowledge files new feature November 2026"; "Perplexity Spaces files
  update 2026"; "AnythingLLM v1.20 release notes"; "Open WebUI v0.13 citations document highlight
  release"; "AI assistant for product owner's manuals app 2026 chat with manual page citation"; "citation
  verification tool LLM answers check quotes against source 2026"; "MinerU 4.3 release equations formula
  recognition"; "Docling 2.15x release new features formula enrichment VLM 2026"; "whisper long audio
  chunking Apple silicon 2026 parakeet mlx transcription diarization local"; "LightRAG GraphRAG 2026 new
  release citations local"; "\"ManualIQ\" Mac local document Q&A page citations Ollama".
- **Tools checked**: all 33 rows seeded with their newest dated change (see tracked-tools.md). New to the
  list: ManualIQ, citefact, parakeet-mlx, Claude Citations, Gemini API File Search, OpenAI File Search.
  Moved: Graphify is now Graphify-Labs/graphify (v0.9.125; the app was checked with 0.9.124). Renamed:
  Perplexity Spaces are Projects.
- **Issues filed** (rolling 7 days: 2 of 7):
  - https://github.com/kensteele/manualyst/issues/96 Claude Code 2.1.334: auto-compact now near 400K
    tokens in -p runs, so long chats may compact (landscape, bug).
  - https://github.com/kensteele/manualyst/issues/97 Check sources checks values and quotes only: add an
    opt-in check that the cited page supports each cited sentence (landscape, enhancement; citefact,
    RAGFlow 1.0). Rubric 2, 2, 2, 2.
- **Comments**:
  - https://github.com/kensteele/manualyst/issues/87#issuecomment-7358887847 (parakeet-mlx chunk
    defaults, pyannote 4.1 on MPS).
  - https://github.com/kensteele/manualyst/issues/70#issuecomment-7358888259 (Docling's Granite Docling
    v2 presets with MLX, now the default VLM preset).
  - https://github.com/kensteele/manualyst/issues/48#issuecomment-7358888784 (ManualIQ, Claude Projects'
    new version, Gemini Notebook as a Connected App, how other citation APIs number pages).
- **Blog ideas** (content/calendar.md is not on this branch, so listed here):
  - Printed page or PDF page: how the Claude API's citations (1-indexed PDF pages) and Gemini API File
    Search (`page_number`) number pages, and why Manualyst cites the printed label. Sources: the two docs
    pages (no date shown, read 2026-12-02), the site's /compare page. Check what Gemini's `page_number`
    counts before writing.
  - Checking an assistant's citations: Manualyst's Check sources and citefact's quote and claim checks
    side by side, fair to both (citefact also judges claims with a model; Manualyst reads printed labels
    and figures). Sources: citefact on PyPI (0.3.0, 2026-09-15), the app README's Check sources rows.
  - Two Mac apps for manuals: Manualyst and ManualIQ, once the maker has a page of its own to cite
    (today only its Product Hunt page).
- **Skipped**:
  - Marker 2.2.0 (in-process ONNX engine, agent CLI): an alternative extractor, but Docling is in place
    and covers the same ground; nothing that Manualyst's owners lack.
  - MinerU 4.3.0 (per-page fallback to a layout model, better tables): same; its scroll-linked view of
    source and result is close to #63's idea, not new evidence for it.
  - Open WebUI v0.13 (a sandboxed computer for the model) and RAGFlow's Go rewrite: code execution and
    a server deployment are outside Manualyst's design.
  - AnythingLLM v1.19 and v1.20 (a built-in local LLM in Docker, a browser extension, a PowerPoint tool):
    nothing for manuals and documents.
  - Gemini Notebook's mobile audio recorder (a 2026-09-18 Workspace Updates post seen in search results, not read): recordings already import; a phone recorder needs
    the app on the phone (#12, #40).
  - ChatGPT Space (2026-11-20): a file home, not a document assistant change.
  - LightRAG 1.5.8, GraphRAG 3.3.0, whisper.cpp 1.9.6, Unstructured 0.27.39: maintenance.
  - Leads not yet on the list (no primary page read): Collate (an offline PDF workspace for the Mac),
    VibeVoice-ASR in mlx-audio (diarized transcripts up to 60 minutes).

## 2026-12-03

- **Window**: each row's last check (2026-12-02) to today; Claude Code after 2.1.334.
- **Claude Code**: installed 2.1.335, the version the app last probed (claude-md-refs/claude-runs.md: free tier 13 of 13 and `--live --yes` 26 of 26 on 2026-12-03), so no gap. 2.1.335 (changelog entry added 2026-12-03): Claude Code in an organization managed in the Enterprise Admin Console stops local MCP servers when "Allow local MCP servers" is off; the app's servers are local and an absent `manuals` server gets no notice in lib/chatrun.mjs (issue below). The managed MCP docs name 2.1.335 for it, while the admin console reference still says the switch is not applied in the terminal. The rest touches nothing in the app: plugins fetched during a headless first start may load late (the app passes a local `--plugin-dir`, and the probe passed on 2.1.335); the `-p` SIGTERM transcript fix; Read's PDF page images for hooks; Artifact tool fixes; the clearer "Autocompact is thrashing" error (#96 is about when compaction starts, not this message). No new model: the latest table is still Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5, as `DEFAULT_MODELS` (Mythos 5.2 is limited availability).
- **Queries**: "Gemini Notebook new feature December 2026"; "local document assistant Mac app PDF citations release December 2026"; "answer citation verification open source release November 2026 RAG grounded quotes page"; "Claude Code \"Allow local MCP servers\" Enterprise Admin Console"; "product manual Q&A assistant app chat with owner's manual new release 2026"; "PDF extraction release December 2026 Docling Marker MinerU new version tables layout"; "local transcription diarization Apple silicon MLX release December 2026"; "GraphRAG LightRAG knowledge graph RAG new release December 2026".
- **Tools checked**: PaddleOCR v3.8.0 (2026-12-03: PaddleOCR-VL-1.8 default, PP-DocLayoutV4, NVIDIA deployment images); pyannote.audio 4.2.0 (2026-12-03, maintenance). No change: Gemini Notebook (its sources help page, no date shown, and the Workspace Updates front page read: the 2026-11-27 recap's Flashcards study item only), ChatGPT (2026-12-01 and 2026-12-02 notes: Dots, mobile, 1Password, Salesforce, movies, gift cards), Claude Projects ("Updated this week", no new dated change), OpenAI File Search, Gemini API File Search, Perplexity Projects, Claude Citations, ManualIQ, AnythingLLM, PrivateGPT, Khoj, Open WebUI, GPT4All, Kotaemon, RAGFlow, Docling, Marker, MinerU, olmOCR, Unstructured, Whisper, mlx-whisper, faster-whisper, whisper.cpp, WhisperX, parakeet-mlx, Graphify, Microsoft GraphRAG, LightRAG, citefact. New to the list: Collate (last run's lead; App Store listing read), verifiable-rag (PyPI read).
- **Issues filed** (rolling 7 days: 3 of 7):
  - https://github.com/kensteele/manualyst/issues/122 Claude Code 2.1.335: an organization can now stop local MCP servers, and a run whose manuals server is missing from init answers with no notice (landscape, bug). Rubric 2, 3, 3, 3.
- **Comments**:
  - https://github.com/kensteele/manualyst/issues/97#issuecomment-7388252292 (verifiable-rag: a local NLI check of each cited sentence, its own result close to a Sonnet 4.6 judge).
- **Blog ideas**: content/calendar.md's `citations-across-assistants` row (comparison, 2027-01-27) updated with this run's dated facts: Claude Citations (1-indexed PDF pages, end exclusive), Gemini API File Search (`page_number`, may be present, not said whether PDF index or printed label), OpenAI File Search (file, filename and index, no page), Collate (links into the PDF with highlights, no page numbers mentioned), verifiable-rag (page and character span, NLI check). Last run's other ideas stay here: printed page or PDF page now sits in that row; checking citations (citefact, verifiable-rag) and two Mac apps for manuals (ManualIQ, once it has a page of its own) are not rows yet.
- **Skipped**:
  - PaddleOCR 3.8.0: an alternative extractor whose serving images target NVIDIA GPUs; Docling is in place on the Mac.
  - pyannote.audio 4.2.0: maintenance.
  - Gemini Notebook's Flashcards study enhancements (named in the 2026-11-27 Workspace recap, post not read): study tools, nothing for manuals.
  - Collate: no dated change in the window (1.10, "Aug 9"); on the list for the next run, no #48 comment without a dated change.
  - Leads not read: TextMates, Zotero RAG Assistant, PDF Search (Mac App Store and GitHub results only); Xgest (Ask Your Manuals) and ManualAI, manual chat apps on the App Store (listings dated July 2026 in the results, outside the window); whispermlx, mlx-whisperx and mlx-qwen3-asr (MLX transcription with pyannote, no dates in the results); VibeVoice-ASR in mlx-audio (carried over). The extraction and graph RAG searches found nothing newer than the release pages already read.
