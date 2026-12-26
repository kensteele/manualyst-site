# Tracked tools

The tools the landscape skill checks on every run, with their primary sources. Claude Code is first and is
checked every run (`claude-code-watch.md`). `test/static/landscape.test.mjs` parses this table on every
`npm test`.

## Fields

One row per tool. Cells never hold a "|"; separate several sources with " ; ".

- **tool**: the product's own name (a rename goes in "what it is": "formerly NotebookLM").
- **category**: one of claude-code, hosted, local, manuals, extraction, transcription, graph-rag, citation.
- **what it is**: one line, and how it relates to Manualyst.
- **sources**: primary pages only (official changelog, release API, help center, docs, the maker's page),
  each an https URL.
- **last checked**: the date of the run that last read the sources, YYYY-MM-DD.
- **last notable change**: starts with the change's date (YYYY-MM-DD) and says what changed, or "none seen"
  when the sources show nothing dated. For Claude Code it names the newest version read.

## Tools

| tool | category | what it is | sources | last checked | last notable change |
| --- | --- | --- | --- | --- | --- |
| Claude Code | claude-code | Anthropic's CLI; every Manualyst answer, derive, figure, translate and publish run is a `claude` run | https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md ; https://code.claude.com/docs/en/cli-reference ; https://platform.claude.com/docs/en/models/overview | 2026-12-03 | 2026-12-03: 2.1.335 read (installed here; the app probed it on 2026-12-03); Claude Code in an organization managed in the Enterprise Admin Console stops local MCP servers when "Allow local MCP servers" is off (app #122). 2.1.334 (2026-12-01): auto-compact near 400K for -p runs on most 1M models |
| Gemini Notebook | hosted | Google's notebook for research and study (formerly NotebookLM); the main comparison (epic #48, site /compare/notebooklm) | https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/ ; https://workspaceupdates.googleblog.com/2026/10/take-actions-on-your-notebooks-from-Gemini-Notebook-directly-in-the-Gemini-app.html ; https://developers.google.com/notebook/docs ; https://support.google.com/gemininotebook/answer/16215270 | 2026-12-03 | 2026-11-16: interactive sites from sources (Google blog, on the compare page). 2026-10-23: a Connected App in the Gemini app that creates notebooks, adds sources and queries them from a chat |
| ChatGPT Projects and Space | hosted | OpenAI's projects with files and instructions; Space holds pages, slides, images and uploaded files | https://help.openai.com/en/articles/6825453-chatgpt-release-notes ; https://help.openai.com/en/articles/10169521-projects-in-chatgpt | 2026-12-03 | 2026-11-20: ChatGPT Space rolls out to Plus and replaces Library as the home for pages, slides, images and uploaded files |
| OpenAI File Search | hosted | The API's hosted retrieval over uploaded files, with file citations | https://developers.openai.com/api/docs/guides/tools-file-search | 2026-12-03 | none seen |
| Claude Projects | hosted | Anthropic's projects in claude.ai; a new version in beta across chat, Cowork and Claude Code | https://support.claude.com/en/articles/9517075-what-are-projects | 2026-12-03 | 2026-12-01: page updated ("Updated yesterday", read 2026-12-02): the new version, where a project is one conversation with parallel cloud threads, is in beta on Pro, Max and Ultra; project knowledge with RAG up to 10x on paid plans |
| Gemini API File Search | hosted | Google's hosted RAG for developers; citations can carry a page number | https://aistudio.google.com/docs/file-search | 2026-12-03 | none seen (no date shown, read 2026-12-02): `file_citation` annotations with `page_number` for paginated documents |
| Perplexity Projects | hosted | Perplexity's persistent workspaces with files (formerly Spaces) | https://www.perplexity.ai/help-center/en/articles/10352961-what-are-spaces | 2026-12-03 | none seen (no date shown, read 2026-12-02): up to 10,000 files and 5 GB per Project, 100 MB a file |
| AnythingLLM | local | Desktop and Docker app for chatting with documents, local or cloud models | https://github.com/Mintplex-Labs/anything-llm/releases ; https://docs.anythingllm.com/changelog/v1.20.0 | 2026-12-03 | 2026-11-17: v1.20.0, a browser extension chat bar and a rebuilt PowerPoint tool; 2026-10-26: v1.19.0, a built-in local LLM in Docker |
| PrivateGPT | local | Private document Q&A API and UI (Zylon) | https://github.com/zylon-ai/private-gpt/releases | 2026-12-03 | 2026-06-18: v1.0.1 |
| Khoj | local | Self-hostable research assistant over notes and documents | https://github.com/khoj-ai/khoj/releases | 2026-12-03 | 2026-03-26: 2.0.0-beta.28 |
| Open WebUI | local | Self-hosted chat UI with document knowledge bases | https://github.com/open-webui/open-webui/releases ; https://openwebui.com/blog/v0-13-0-your-model-gets-a-computer | 2026-12-03 | 2026-11-25: v0.13.5; the v0.13 line gives the model a sandboxed computer (terminals, browser, git) |
| GPT4All | local | Nomic's desktop app with LocalDocs | https://github.com/nomic-ai/gpt4all/releases | 2026-12-03 | 2025-02-25: v3.10.0 (repository quiet since 2025-05) |
| Kotaemon | local | Open-source document QA UI with citations and a PDF viewer | https://github.com/Cinnamon/kotaemon/releases | 2026-12-03 | 2026-05-31: v0.12.0 |
| RAGFlow | local | Open-source RAG engine with deep document parsing | https://github.com/infiniflow/ragflow/releases | 2026-12-03 | 2026-11-06: v1.0.0, a Go rewrite and an Agentic Chat that judges whether the evidence is sufficient before answering |
| Collate | local | Mac PDF reader with chat (App Store name CollateAI); a downloadable local model or the owner's own OpenAI or Claude account; citations link to the source in the PDF with highlights | https://apps.apple.com/us/app/collateai/id6447429913 | 2026-12-03 | none seen (no full date shown, read 2026-12-03): version 1.10, listed as Aug 9 with no year; free; several local models, translated summaries, cloud through OpenAI or Claude |
| ManualIQ | manuals | Mac app (Apple silicon) for questions about technical manuals with page and section references; local through Ollama or cloud through Claude | https://www.producthunt.com/products/manual-iq | 2026-12-03 | none seen (page shows "Launched in 2026", no exact date, read 2026-12-02): diagrams inline, a one-time price, Windows in testing |
| Docling | extraction | IBM's document converter; Manualyst's default PDF extractor (setup installs one tested version) | https://github.com/docling-project/docling/releases | 2026-12-03 | 2026-12-02: v2.156.0 makes Granite Docling v2 500M the default VLM preset; 2026-11-30: v2.155.0 adds Granite Docling v2 presets (500M, 2B) with MLX on Apple silicon |
| Marker | extraction | Datalab's PDF to Markdown converter (Surya OCR) | https://github.com/datalab-to/marker/releases | 2026-12-03 | 2026-11-12: v2.2.0, four conversion modes, an in-process ONNX engine for CPU, an agent CLI (--stdout, --skill) |
| MinerU | extraction | OpenDataLab's document parser for LLM and RAG | https://github.com/opendatalab/MinerU/releases | 2026-12-03 | 2026-12-01: 4.3.0, per-page fallback to a layout model on hard pages, better tables, source and result scroll together in its WebUI |
| olmOCR | extraction | Allen AI's VLM-based PDF linearizer | https://github.com/allenai/olmocr/releases | 2026-12-03 | 2026-03-12: v0.4.27 |
| PaddleOCR | extraction | Baidu's OCR and document parsing toolkit | https://github.com/PaddlePaddle/PaddleOCR/releases | 2026-12-03 | 2026-12-03: v3.8.0, PaddleOCR-VL-1.8 the default document parsing pipeline, PP-DocLayoutV4 with reading order and cross-page tables; deployment images for NVIDIA GPUs |
| Unstructured | extraction | Document partitioning library for RAG | https://github.com/Unstructured-IO/unstructured/releases | 2026-12-03 | 2026-12-02: 0.27.39 |
| Whisper | transcription | OpenAI's speech recognition model and package | https://github.com/openai/whisper/releases | 2026-12-03 | 2025-06-26: v20250625 |
| mlx-whisper | transcription | Whisper on Apple's MLX; Manualyst's transcriber for recordings | https://pypi.org/project/mlx-whisper/ ; https://github.com/ml-explore/mlx-examples | 2026-12-03 | 2025-08-29: 0.4.3 on PyPI |
| faster-whisper | transcription | Whisper on CTranslate2 | https://github.com/SYSTRAN/faster-whisper/releases | 2026-12-03 | 2025-10-31: v1.2.1 |
| whisper.cpp | transcription | Whisper in C and C++ (ggml) | https://github.com/ggml-org/whisper.cpp/releases | 2026-12-03 | 2026-11-23: v1.9.6, maintenance |
| WhisperX | transcription | Whisper with word alignment and pyannote speaker labels | https://github.com/m-bain/whisperX/releases | 2026-12-03 | 2026-05-25: v3.8.6 |
| parakeet-mlx | transcription | NVIDIA's Parakeet speech models on MLX | https://pypi.org/project/parakeet-mlx/ | 2026-12-03 | 2026-11-28: 0.8.0; long audio in 120 s chunks with 15 s overlap by default, or local attention without chunks |
| pyannote.audio | transcription | Speaker diarization; Manualyst's speaker labels | https://github.com/pyannote/pyannote-audio/releases | 2026-12-03 | 2026-12-03: 4.2.0, maintenance (a relative speaker count error in its CLI). 2026-11-17: 4.1.0, Python 3.11 or newer, WeSpeaker features on MPS instead of the CPU |
| Graphify | graph-rag | Code and document knowledge graphs; Manualyst's optional code graphs (#61) | https://github.com/Graphify-Labs/graphify/releases | 2026-12-03 | 2026-12-02: v0.9.125 (the app was checked with 0.9.124); the repository moved from safishamsi/graphify to Graphify-Labs/graphify |
| Microsoft GraphRAG | graph-rag | Microsoft's graph-based RAG pipeline | https://github.com/microsoft/graphrag/releases | 2026-12-03 | 2026-10-08: v3.3.0, a SQLite performance fix |
| LightRAG | graph-rag | HKU's graph and vector RAG | https://github.com/HKUDS/LightRAG/releases | 2026-12-03 | 2026-11-23: v1.5.8, configuration storage; changing the embedding model on a workspace now refuses startup |
| citefact | citation | Checks a manuscript's citations, quotes (deterministic, with page mismatch) and claims (an LLM judge) against the cited sources | https://pypi.org/project/citefact/ | 2026-12-03 | 2026-09-15: 0.3.0 (first release 0.1.0 on 2026-08-17) |
| Claude Citations | citation | The Claude API's document citations: the cited text and, for a PDF, a page range | https://platform.claude.com/docs/en/build-with-claude/citations | 2026-12-03 | none seen (no date shown, read 2026-12-02): PDF citations carry 1-indexed PDF page numbers (end exclusive), not the printed page labels Manualyst cites |
| verifiable-rag | citation | Python library for document Q&A whose every sentence cites a source span (document, page, characters) and is checked against it by local NLI models | https://pypi.org/project/verifiable-rag/ ; https://github.com/firish/rag-rack | 2026-12-03 | 2026-05-31: 0.5.2; HHEM-2.1-open and MiniCheck verifiers, an optional LLM judge; its own RAGTruth result: AUROC 0.844 for the two NLI models against 0.846 for a Claude Sonnet 4.6 judge |
