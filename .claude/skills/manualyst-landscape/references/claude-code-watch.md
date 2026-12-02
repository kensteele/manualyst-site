# Watching Claude Code

Every Manualyst answer, derive run, figure description, translation and publish is a `claude` run, so a
Claude Code release can change what the app does without a line of the app changing. Claude Code releases
every day or two. This file says what to read and what to look for. The app's `CLAUDE.md` (read it with
`gh api repos/kensteele/manualyst/contents/CLAUDE.md --jq .content | base64 -d`) is the full record; the
list below is the part a changelog entry can touch.

## Read

1. The installed version: `claude --version` (prints "X.Y.Z (Claude Code)"). Never any other `claude`
   command, never a model run, never `npm run probe`.
2. The official changelog: https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md
   (about 1.5 MB, too big for `gh api .../contents`, which returns it empty: fetch the raw URL with
   `curl -sSfL` into a scratch file and read only the sections `## X.Y.Z` newer than the version in the
   tracked row). Its release date is the date of the commit that added the heading:
   `gh api 'repos/anthropics/claude-code/commits?path=CHANGELOG.md&per_page=5'`.
3. When an entry is unclear, the CLI reference: https://code.claude.com/docs/en/cli-reference.
4. The models: the "Latest models" table of https://platform.claude.com/docs/en/models/overview against
   `DEFAULT_MODELS`. Models marked "limited availability" there (verified organizations only) are not
   offered to owners and are not new models for this purpose.

Grep each new section for the words below, then read the matching lines in full. Entries marked
`[VSCode]`, `[Claude Code on the web]` or `[Claude Tag]` rarely matter; skim them for model and settings
changes only.

## What Manualyst depends on

- **Flags the builders pass** (`USED_FLAGS` in the app's `scripts/probe-claude.mjs`): `-p`,
  `--output-format`, `--verbose`, `--include-partial-messages`, `--system-prompt-file`,
  `--append-system-prompt`, `--mcp-config`, `--strict-mcp-config`, `--tools`, `--allowedTools`,
  `--permission-mode` (`dontAsk`), `--setting-sources`, `--settings`, `--disable-slash-commands`,
  `--max-turns`, `--model`, `--resume`, `--input-format`, `--thinking-display`, `--resume-session-at`,
  `--fork-session`, `--session-id`, `--json-schema`, `--effort`, `--advisor`.
- **Hidden flags** (`HIDDEN_FLAGS`, not in `--help`): `--max-turns`, `--system-prompt-file`,
  `--resume-session-at`, `--thinking-display`, `--advisor`; and `--system-prompt-snapshot`, relied on (on
  by default): a resumed chat keeps its first system prompt until a compaction.
- **How lists are passed**: `--tools` and `--allowedTools` as one comma-joined value, `--tools ""` for no
  built-in tools.
- **MCP naming**: tools are `mcp__<server>__<tool>`; a server named `workspace` is silently dropped (the
  app uses `repos`); init's `mcp_servers` lists what connected.
- **Settings and environment**: `--setting-sources user` (the login), `--settings` with
  `disableAllHooks`, `permissions.deny` rules for WebFetch, a settings `env` block that outranks the
  process environment (the web guard's proxy), `CLAUDE_CODE_DISABLE_AUTO_MEMORY`,
  `CLAUDE_CODE_DISABLE_ADVISOR_TOOL`, `CLAUDE_CODE_EFFORT_LEVEL` (outranks `--effort`),
  `CLAUDE_CODE_ARTIFACT` (loads the Artifact tool for publish), `HTTPS_PROXY` and `NO_PROXY` handling.
- **Output**: `stream-json` events (init, assistant, result, `total_cost_usd`, partial messages, new line
  types), `--json-schema` structured output, refusal results (`stop_reason` "refusal").
- **Sessions**: resume, fork, `--resume-session-at`, auto-compact (it re-records the system prompt).
- **Tools**: WebFetch, the Artifact tool (publish), Read for publish, built-in tools staying off.
- **Models**: ids and names in `DEFAULT_MODELS` (app `lib/claude.mjs`), effort levels in `EFFORTS` (low,
  medium, high, xhigh, max), advisors in `ADVISORS` (opus, sonnet, fable). A new Anthropic model or effort
  level is always an issue.

## Decide

- **May break Manualyst** (a flag above renamed, removed, newly validated or changed in meaning; an env
  variable or settings precedence change; a new or changed stream-json event; MCP naming; session or
  compaction behavior): an issue labelled `landscape` and `bug`, titled "Claude Code X.Y.Z: <what changed>",
  first step "run `npm run probe` (free) and, if needed, `npm run probe -- --live`". Quote the changelog
  line exactly (paraphrase an em dash away), say which app files and CLAUDE.md items it touches, and what
  the probe or a test should show.
- **New model** (an id not in `DEFAULT_MODELS`): an issue labelled `landscape` and `enhancement`, titled
  "Claude Code X.Y.Z: new model <name>", asking to add it to `DEFAULT_MODELS` after the free probe.
- **Worth adopting** (a new flag, tool, effort level or output field the app could use): judge with the
  rubric like any other finding.
- **Fixed something the app works around**: a comment on the issue that tracks the workaround, if any.
- **Nothing that touches the app**: one line in the run log ("2.1.334: nothing that touches Manualyst").

The tracked row's "last notable change" names the newest version read, so the next run starts after it.
