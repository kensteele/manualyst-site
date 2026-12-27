# Facts ledger: install-claude-code-mac

Read on: 2026-12-14

Why this page: /claude/install-claude-code-mac targets "install claude code" (Google 27,100 a month, KD 29), with "how to
install claude code on mac", "claude code installation guide", "install claude code mac" and "how to install claude
code".

Every Anthropic row is copied from the facts sheet `anthropic-claude.md` (read on 2026-12-14 from Anthropic's own
pages, quotes checked against the saved copies); "Sheet 6" means its section 6, and "Commands" its list "Exact install
commands". SITE is this site's own pages. Short names for URLs:
- SETUP: https://code.claude.com/docs/en/setup
- QUICK: https://code.claude.com/docs/en/quickstart
- AUTH: https://code.claude.com/docs/en/authentication
- README: https://github.com/anthropics/claude-code
- CC-PLAN: https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| macOS 13.0 or later | Sheet 6, SETUP: "macOS 13.0+" | verified on the page |
| 4 GB of RAM, x64 or ARM64 | Sheet 6, SETUP: "Hardware: 4 GB+ RAM, x64 or ARM64 processor" | verified on the page |
| Internet connection; a shell such as Zsh | Sheet 6, SETUP: "Network: internet connection required." and "Shell: Bash, Zsh, PowerShell, or CMD." | verified on the page |
| The accounts that include Claude Code; not the free plan | Sheet 5, SETUP: "Claude Code requires a Pro, Max, Ultra, Team, Enterprise, or Console account. The free claude.ai plan does not include Claude Code access." | verified on the page |
| The native installer is the recommended method | Sheet 6, SETUP: tab title "Native Install (Recommended)", "macOS, Linux, WSL:" | verified on the page |
| The native install command | Commands, SETUP, tab "Native Install (Recommended)" (the first command of the sheet's list, copied as it stands) | verified on the page |
| The installer shows no progress; check with the version command in a new terminal window | Sheet 6, SETUP: "The install command shows no progress while it downloads Claude Code. When the installer finishes, open a new terminal window and run claude --version." | verified on the page |
| Start it with `claude`; it asks for the sign-in the first time | Sheet 6, SETUP: "After installation completes, open a terminal in the project you want to work in and start Claude Code:" followed by the command claude; QUICK: "Claude Code prompts you to log in on first use." | verified on the page |
| A native install updates itself | Sheet 6, SETUP: "Native installations automatically update in the background to keep you on the latest version." | verified on the page |
| Homebrew: `brew install --cask claude-code` | Commands, SETUP, tab "Homebrew" | verified on the page |
| Homebrew's two casks | Sheet 6, SETUP: "Homebrew offers two casks. claude-code tracks the stable release channel, which is typically about a week behind and skips releases with major regressions. claude-code@latest tracks the latest channel and receives new versions as soon as they ship." | verified on the page |
| Homebrew does not auto-update; the two upgrade commands | Sheet 6, SETUP: "Homebrew installations do not auto-update. Run brew upgrade claude-code or brew upgrade claude-code@latest, depending on which cask you installed, to get the latest features and security fixes."; Commands | verified on the page |
| npm is another option and needs Node.js 18 or later; the command with `@latest` | Sheet 6, SETUP: "You can also install Claude Code as a global npm package. The npm package requires Node.js 18 or later."; Commands, SETUP "Install with npm" | verified on the page; conflict with the next row, both given on the page |
| Conflict, npm: the GitHub README calls it deprecated; its command has no `@latest` | Sheet 6, README: "Installation via npm is deprecated. Use one of the recommended methods below." and the heading "NPM (Deprecated):"; Commands, README | verified on the page; conflict in tone with the row above: the sheet notes that the setup docs do not use the word deprecated, which the page repeats |
| No sudo with npm | Sheet 6, SETUP: "Do NOT use sudo npm install -g as this can lead to permission issues and security risks." | verified on the page |
| npm installs the same native binary, which does not run Node | Sheet 6, SETUP: "The npm package installs the same native binary as the standalone installer." and "The installed claude binary does not itself invoke Node." | verified on the page |
| Sign in by running `claude` and following the browser | Sheet 6, SETUP: "After installing, log in by running claude and following the browser prompts." | verified on the page |
| The accounts that can sign in | Sheet 6, AUTH: "Claude Pro, Max, or Ultra subscription: log in with your claude.ai account." and "Claude for Teams or Enterprise: log in with the claude.ai account your team admin invited you to." and "Claude Console: log in with your Console credentials." (paraphrased on the page) | verified on the page |
| Switching accounts with /login | Sheet 6, QUICK: "To switch accounts later or re-authenticate, type /login inside the running session." | verified on the page |
| Credentials are kept in the macOS Keychain | Sheet 6, AUTH: "On macOS, credentials are stored in the encrypted macOS Keychain." | verified on the page |
| An API key in the environment is used instead of the subscription, with API charges | Sheet 5, CC-PLAN: "If you have an ANTHROPIC_API_KEY environment variable set on your system, Claude Code will use this API key for authentication instead of your Claude subscription (Pro, Max, Ultra, Team, or Enterprise plans), resulting in API usage charges rather than using your subscription's included usage." (part quoted) | verified on the page |
| A working installation prints a version number followed by "(Claude Code)"; `claude doctor` for a fuller check | Sheet 6, SETUP: "A working installation prints a version number such as 2.1.211 (Claude Code)." and "For a more detailed check of your installation and configuration, run claude doctor"; Commands | verified on the page |
| The Desktop app as a way without the terminal | Sheet 6, SETUP: "Prefer a graphical interface? The Desktop app lets you use Claude Code without the terminal." | verified on the page |
| A Console account signs in with Console credentials (a Questions answer) | Sheet 6, AUTH: "Claude Console: log in with your Console credentials." | verified on the page |
| Manualyst is a free Mac app that answers about imported documents and cites the printed page | SITE src/config.ts `APP_IS` | verified in repo |
| Claude Code is one of Manualyst's ways to answer and not required; if you choose Claude, Manualyst starts Claude Code for every answer | SITE src/pages/docs/claude-plan.md, the opening | verified in repo |
| Manualyst needs macOS 13 or later, Apple silicon or Intel | SITE src/pages/docs/install-mac.md, the opening | verified in repo |
| The setup screen checks the PDF text tools and a way to answer (for Claude: Claude Code and the Claude sign-in; without it a model in LM Studio or Ollama is enough) when the app first opens; a Fix button downloads Claude Code or signs in through the browser; then the app goes on to its window; the screen is at Manualyst menu > Setup and Checks... | SITE src/pages/docs/install-mac.md, "The first time Manualyst opens" | verified in repo |
| The screen names the kind of sign-in it found; Sign in to Claude opens the browser | SITE src/pages/docs/claude-plan.md, the opening and "Which Claude plans work" | verified in repo |
| Manualyst runs Claude Code with read-only tools over the imported documents | SITE src/pages/how-it-works.astro, "Ask" | verified in repo |
| The requirements sentence, word for word | SITE src/config.ts `REQUIREMENTS` | verified in repo |
