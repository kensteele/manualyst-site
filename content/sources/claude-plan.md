# Facts ledger: docs/claude-plan (and the requirements sentence)

App commit: b5000f3, main, read on 2026-12-12 (the code, `README.md`, `claude-md-refs/`). Web pages read on 2026-12-12.
The same facts are behind `REQUIREMENTS` in `src/config.ts`, the one sentence every page uses for price and requirements.

Short names: CLAUDE is the app's `lib/claude.mjs`; ROW-SKILLS, ROW-80 and ROW-LOOK are the app README's Status rows for
#95, #80 and "The explainer look"; PRICING is https://claude.com/pricing; ENV is https://code.claude.com/docs/en/env-vars;
AUTH is https://code.claude.com/docs/en/authentication.

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| Manualyst is free; no Manualyst subscription | JSON-LD offer price 0 (`src/lib/seo.ts`); the app's README and release notes name no price; the download needs no account (`src/config.ts` FREE_DOWNLOAD) | verified in repo | 2026-12-16 |
| Every answer is a `claude -p` run; whatever Claude Code is signed in with pays | CLAUDE `buildArgs`, `runEnv` (l. 698) | verified in repo | 2026-12-12 |
| The setup screen checks Claude Code and its sign-in, and names the kind of sign-in | app `setup/checks.mjs` l. 341-353 (`auth status --json`, `authMethod`) | verified in repo | 2026-12-12 |
| Claude Code is in Pro, Max and Ultra and in Team and Enterprise seats; not in the free plan | PRICING (the comparison table's "Claude Code" row: No, Yes, Yes, Yes) and AUTH ("Claude Pro, Max, or Ultra subscription"; Teams or Enterprise) | read on the page | 2026-12-12 |
| The app's measurements were made on a Claude subscription | app README (Status rows marked "Run for real": "the real Claude Code on the owner's subscription") | verified in repo | 2026-12-12 |
| In `-p` mode an ANTHROPIC_API_KEY is always used when present | ENV, ANTHROPIC_API_KEY; AUTH, "Authentication precedence" | read on the page | 2026-12-12 |
| The app removes no API key from a run's environment and passes none on a command line | CLAUDE `runEnv` l. 698-707 (drops only the Hugging Face token, the tunnel token, the embedding settings, and on a skill run the plugin-loading variables); l. 516-521 ("Credentials are never copied onto a command line") | up to 0.1.18 only; from 0.1.19 see "Who answers by default" below | 2026-12-12 |
| The Mac app does not read the shell; its server's environment is the app's own | app `desktop/lib/server.mjs` `childEnv` l. 42 (no login-shell read anywhere in `desktop/`) | up to 0.1.18 only; from 0.1.19 see below | 2026-12-12 |
| Every run but an owner's skill run loads Claude Code's user settings, so an `env` block or `apiKeyHelper` there reaches it | CLAUDE l. 203-209 (`--setting-sources user`) | verified in repo | 2026-12-12 |
| With such settings the owner's chats go without the app's skill, and "The app's skills" row says why | CLAUDE `SIGN_IN_KEYS`, `signInKeys`, `skillsOff` l. 516-551; app `setup/checks.mjs` `skillsCheck` (in `runChecks`) | verified in repo | 2026-12-12 |
| A Claude Console sign-in from `claude auth login` is a Claude Code credential | AUTH, "Claude Console authentication" | read on the page | 2026-12-12 |
| An API key has not been run live with the app | the app README has no live run on a key; its tests check the environment only | verified in repo | 2026-12-12 |
| No local-model setting for answers; ANTHROPIC_BASE_URL (and ANTHROPIC_AUTH_TOKEN) send Claude Code's requests to another server | CLAUDE (no such setting; `MANUALYST_` settings at l. 52-90); ENV (ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN) | verified in repo; read on the page | 2026-12-12 |
| Ollama, vLLM and LiteLLM offer an Anthropic-compatible server | https://docs.ollama.com/integrations/claude-code and https://ollama.com/blog/claude-code (Ollama 0.14.0 and later); https://docs.vllm.ai/en/latest/serving/integrations/claude_code/ ; ENV (LiteLLM named under CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY) | search results and ENV, 2026-12-12 | 2026-12-12 |
| `MANUALYST_MODELS` takes any model name; `MANUALYST_MODEL` is passed to `--model` | CLAUDE l. 57-62, `MODEL_RE` l. 1162, `allowedModels` | verified in repo | 2026-12-12 |
| The Mac app's composer starts on Opus 5.5 | app `desktop/lib/server.mjs` `APP_DEFAULT_PICKS` / `defaultPicks` | verified in repo | 2026-12-12 |
| A run with web lookup cannot reach a model on the Mac or the network | app `lib/webguard.mjs` l. 31-39 (`DIRECT_HOSTS` only Anthropic's), `proxyEnv` l. 255-257, `blockedAddress` refusals (l. 1-12): read from the code, not measured | verified in repo (code reading) | 2026-12-12 |
| No local model has been tried with Manualyst | the app README: every live run names an Anthropic model | verified in repo | 2026-12-12 |
| Whisper transcription and dictation, and the optional embeddings in Ollama or LM Studio, run on the Mac | app README rows for #74, #144, #145; `lib/embed.mjs` l. 9, 34-35 | verified in repo | 2026-12-12 |
| A question about a research paper: $0.19 and $0.20 | ROW-SKILLS (2026-12-02) | verified in repo | 2026-12-12 |
| The first question of a 31-page paper: 119 s, 12 turns, $1.21 | app README row "Research paper to an animated explainer (the MeterRouter trial)" | verified in repo | 2026-12-12 |
| Drafting a project: 9 to 15 s, $0.07 to $0.21; figures 7 to 21: 19 to 53 s, $0.16 to $0.45; 55 drawings 122 s, $1.26 | `src/content/papers/*.json` (the showcase build records) | verified in repo | 2026-12-12 |
| A 12-page manual: 3 figures and 12 pages, 37 s, $0.47 | `src/pages/whats-new.astro` (2026-11-29 entry) | verified in repo | 2026-12-12 |
| A graph page: about 7 s, $0.058 (Opus 5.5), $0.037 (Sonnet 5.5) | `src/pages/docs/document-graphs.md`, "What it costs" (from app `lib/enrich.mjs` rates) | verified in repo | 2026-12-12 |
| Quick Card 5.4 to 8.9 min, $2.52 to $3.68; Interactive Guide of a 616-page project 20.5 min, $9.65 | ROW-80 (2026-12-02 runs) | verified in repo | 2026-12-12 |
| Animated Explainers of a paper and a patent, Opus 5.5 at high effort: 997 s and 1,000 s, $5.61 and $6.33 | ROW-LOOK ($5.61 and $6.33); the two builds' run records of 2026-12-12 (durationMs 996605 and 999887, cost 5.6064 and 6.33, model claude-opus-5-5) | verified in repo; run records kept by the coordinator | 2026-12-12 |
| Showcase builds 29 to 40 min, $7.45 to $17.74 | `src/content/papers/*.json` | verified in repo | 2026-12-12 |
| The composer's note: 10 to 41 minutes, $2.20 to $17.74 | app README, "Artifacts: pages, charts and tools from an answer" | verified in repo | 2026-12-12 |
| What leaves the Mac; recall lookups; the web guard | the home page's answer "Where do my documents go?" and `docs/legal.md` (both pinned); app README "How it works" | verified in repo | 2026-12-12 |
| Manualyst's service sees downloads and update checks, from 0.1.16 with no account, and with Share link the account and the shared pages (encrypted) | `src/pages/privacy.astro`; `docs/share-link.md`; the app README's Status row "Downloads and updates without an account" | verified in repo | 2026-12-16 |
| Telemetry off except the owner's chat with an advisor | CLAUDE `TELEMETRY_OFF`, `telemetryEnv` l. 632-690; llms.txt | verified in repo | 2026-12-12 |
| No built-in tools; web search and fetch only with web lookup; read-only tools for one project; writes into the chat's folder; dontAsk; no memory or hooks; only the app's skills | app `CLAUDE.md` invariants (`lockedFlags`); CLAUDE l. 203-260; the blog post "Interactive artifacts with Claude Code" | verified in repo | 2026-12-12 |

## Claude is not required (26 December 2026)

Read in the app's code for 0.1.19, 4915fd45, on 2026-12-26. Short names: ANSWERING is the app's `setup/answering.mjs`.

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| A model in LM Studio or Ollama is enough to finish Setup and to ask questions | ANSWERING ("One way is enough, so somebody without Claude Code can finish Setup", `localWay`); the app README's Status row "Setup finishes without Claude Code" | verified in repo | 2026-12-26 |
| It takes no plan and no key, and nobody bills an answer | the model runs in a program of the person's own at 127.0.0.1 (`content/sources/lm-studio-ollama-rag.md`); Ollama's own servers are not offered (ANSWERING `lacks`) | verified in repo | 2026-12-26 |
| It needs enough memory, and was measured on fewer and easier questions | `content/sources/lm-studio-ollama-rag.md`: up to 14 questions on two short made-up documents | verified in repo | 2026-12-26 |
| Without Claude Code: no drafted name, profile and questions, no figure descriptions, translation, document graphs or speakers' names, no overview of a code repository, no Publish; in a chat no web, figures, code, graph, pages to write or attachments | ANSWERING `WITHOUT_CLAUDE` | verified in repo | 2026-12-26 |
| Without Claude Code a crawl takes the site's own order | ANSWERING, the comment on `WITHOUT_CLAUDE`; the app's `lib/sitepick.mjs` | verified in repo | 2026-12-26 |

## Your own key, without Claude Code (0.1.18)

Read at the app's frozen code, 242c4f5, on 2026-12-26.

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| A key for Anthropic, OpenAI or an OpenAI-compatible address, kept in the login keychain and sent only to its address | the app's README.md, "A key of your own" | verified in repo | 2026-12-26 |
| What goes to the service: the question, the chat, the project's name and instructions, the documents' titles, the pages read; the profile and the maintenance log to Anthropic, and to others only when switched on | the same section, "What goes there" | verified in repo | 2026-12-26 |
| Not yet tried on a live account; no measurement | the README.md Status row "A key of your own": stand-ins only, and one test question with a made-up key, which the service refused | stated as such | 2026-12-26 |
| Setup finishes without Claude Code | the README.md Status row "Setup finishes without Claude Code" | verified in repo | 2026-12-26 |

## Who answers by default, Never use it, and keys (0.1.19)

Read in the app's code for 0.1.19 on 2026-12-26, before the release was built. Read again at the release commit.

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| Setup asks Who answers: four ways, none picked, "Use this as my default" or "Later"; a new install waits for it, an update opens as before | app `setup/answering.mjs` `SAY`, `desktop/setup/index.html`, `desktop/lib/answerscreen.mjs` `choosing` | verified in repo | 2026-12-26 |
| The default counts where a project did not choose; the project's choice wins; it holds the effort, an advisor and web lookup for new projects; changed at the Mac | app `lib/browser.mjs` `whoAnswers`, `defaultsHtml`; `server/defaults.mjs` | verified in repo | 2026-12-26 |
| If the default cannot answer, nobody else is asked | app `lib/browser.mjs` `whoAnswers` (`blocked`), `defaultAway`; `server/chats.mjs` | verified in repo | 2026-12-26 |
| A pick at the Mac counts on the phone and for `manualyst ask`; a pick on the phone there only | app `lib/browser.mjs` `whoFromText`, `scripts/ask.mjs` | verified in repo | 2026-12-26 |
| Never use it: Claude Code is started for nothing, in any project | app `lib/claudestart.mjs` (the one place that starts it), `lib/claudeuse.mjs`, `lib/browser.mjs` `defaultsHtml` (the label) | verified in repo | 2026-12-26 |
| Off after the update where Setup of 0.1.18 ended with a local model and Claude Code was not installed or not signed in (0.1.18 left its mark only then); off when Setup ends with another way and Claude Code is not installed or not signed in; Settings, or Claude Code chosen or signed in to in Setup, turns it on | app `lib/claudeuse.mjs` `seed`, `SINCE_UPDATE`, `SINCE_SETUP`; `setup/answeredonce.mjs` `finishedWithout`; `setup/install.mjs` `choosingClaude` | verified in repo | 2026-12-26 |
| While it may be used, the drafts, figures, translation, speakers' names, graph and a crawl's page pick run whichever model answers | app `lib/derive.mjs`, `lib/enrich.mjs`, `lib/docgraph.mjs`, `lib/sitepick.mjs`: each asks only whether Claude Code may be used | verified in repo | 2026-12-26 |
| The drafts are made for a document of any size; the other four by themselves for a small one only | app `lib/derive.mjs` `changed`; `lib/enrich.mjs` `decideEnrich` | verified in repo | 2026-12-26 |
| An exported ANTHROPIC_API_KEY is not passed on to Claude Code | app `lib/answerer/envkey.mjs`; `setup/answering.mjs` `SAY.notHanded` | verified in repo, with made-up keys | 2026-12-26 |
| A key from the environment: only the variable's name is stored; the key goes to api.anthropic.com or api.openai.com only | app `setup/answering.mjs` `SAY.keyUse`; `lib/answerer/services.mjs` `useEnvKey` | verified in repo; not tried on a real account | 2026-12-26 |
