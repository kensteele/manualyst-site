---
layout: ../../layouts/Guide.astro
title: "Install Claude Code on a Mac (optional for Manualyst)"
metaTitle: "Install Claude Code on a Mac, step by step"
description: "How to install Claude Code on a Mac: the native installer, Homebrew or npm, then sign in and check it works. Needs macOS 13.0 or later and a paid Claude plan."
section: "Claude"
published: "2026-12-14"
updated: "2026-12-26"
checked: "14 December 2026"
---

To install Claude Code on a Mac, run Anthropic's native installer in Terminal, then start `claude` and sign in
through your browser. It needs macOS 13.0 or later and a paid Claude plan or a Claude Console account. Homebrew
and npm work too. Manualyst does not require it, since a model in LM Studio or Ollama can answer too; if
you want Claude to answer there, its setup screen can do the download and the sign-in for you.

The commands and requirements are from Anthropic's own
[setup page](https://code.claude.com/docs/en/setup), read on 14 December 2026. Copy commands from there if
this page and Anthropic's ever differ.

## What do I need before I install Claude Code?

A recent Mac and an account that includes Claude Code. The setup page lists:

- **macOS:** "macOS 13.0+".
- **Hardware:** "4 GB+ RAM, x64 or ARM64 processor", so both Intel and Apple silicon Macs.
- **Network:** "internet connection required."
- **An account:** "Claude Code requires a Pro, Max, Ultra, Team, Enterprise, or Console account. The free
  claude.ai plan does not include Claude Code access." [Is Claude Code free?](/claude/plan-and-limits) has the
  prices.

## How do I install Claude Code on a Mac?

With the native installer, the method Anthropic marks as recommended.

1. Open Terminal.
2. Run the install command:

   ```bash
   curl -fsSL https://claude.ai/install.sh | bash
   ```

   It is quiet while it works: "The install command shows no progress while it downloads Claude Code."
3. When it finishes, open a new Terminal window and check the version:

   ```bash
   claude --version
   ```

4. Start Claude Code, which asks you to sign in the first time:

   ```bash
   claude
   ```

A native install keeps itself current: "Native installations automatically update in the background to keep
you on the latest version."

## How do I install Claude Code with Homebrew?

With one cask:

```bash
brew install --cask claude-code
```

The setup page explains the choice of two: "Homebrew offers two casks. claude-code tracks the stable release
channel, which is typically about a week behind and skips releases with major regressions. claude-code@latest
tracks the latest channel and receives new versions as soon as they ship."

Homebrew does not update Claude Code for you: "Homebrew installations do not auto-update." Upgrade by hand,
with the line for the cask you installed:

```bash
brew upgrade claude-code
```

```bash
brew upgrade claude-code@latest
```

## Can I install Claude Code with npm?

Yes, though Anthropic's pages differ on whether you should. The setup page lists npm as another option: "You
can also install Claude Code as a global npm package. The npm package requires Node.js 18 or later." Its
command is:

```bash
npm install -g @anthropic-ai/claude-code@latest
```

Claude Code's [GitHub README](https://github.com/anthropics/claude-code) says: "Installation via npm is
deprecated. Use one of the recommended methods below." It gives the command without the version tag:

```bash
npm install -g @anthropic-ai/claude-code
```

The setup page does not use the word deprecated. It recommends the native installer, so use npm only if you
have a reason to. If you do, the setup page warns: "Do NOT use sudo npm install -g as this can lead to
permission issues and security risks."

| Method | Anthropic's wording | Updates | Worth knowing |
| --- | --- | --- | --- |
| Native installer | Recommended | By itself, in the background | Shows no progress while it downloads |
| Homebrew | Two casks, stable and latest | By hand, with the upgrade command | The stable cask is typically about a week behind |
| npm | Another option (setup page); deprecated (GitHub README) | See Anthropic's setup page | Needs Node.js 18 or later; never with sudo |

## How do I sign in to Claude Code?

Run `claude` and follow the browser. The setup page says: "After installing, log in by running claude and
following the browser prompts." Anthropic's
[authentication page](https://code.claude.com/docs/en/authentication) names the accounts: a Claude Pro, Max or
Ultra subscription signs in with its claude.ai account, a Team or Enterprise member with the account the admin
invited, and a Claude Console user with Console credentials.

Three more things from Anthropic's pages:

- **Switching accounts**, from Anthropic's [quickstart](https://code.claude.com/docs/en/quickstart): "To switch accounts later or re-authenticate, type /login inside the running
  session."
- **Where the sign-in is kept:** "On macOS, credentials are stored in the encrypted macOS Keychain."
- **An API key changes the bill.** With an `ANTHROPIC_API_KEY` environment variable set, Claude Code uses the
  key "instead of your Claude subscription", and you pay API charges, says Anthropic's
  [article on Claude Code with a plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan).

## How do I check that Claude Code works?

Ask it for its version, then run its own check. The setup page says a working installation prints a version
number followed by "(Claude Code)":

```bash
claude --version
```

"For a more detailed check of your installation and configuration, run claude doctor":

```bash
claude doctor
```

## How does Manualyst check for Claude Code?

On its setup screen, the first time it opens and whenever you ask. Manualyst is a free Mac app that answers
questions about the documents you import and cites the page number printed in the document. Claude Code is one of its ways to answer and is not required:
a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) is enough. If you choose Claude, Manualyst starts Claude Code for every
answer, so it checks for it first.

1. **Install Manualyst** %APP_VERSION% from [the download page](/download/mac); it needs macOS 13 or later,
   Apple silicon or Intel ([Installing Manualyst on a Mac](/docs/install-mac)).
2. **Open it.** The setup screen checks this Mac: the PDF text tools, and a way to answer. For Claude, that is Claude Code and
   whether you are signed in, and the screen names the kind of sign-in it found. Without Claude, a model in LM Studio or Ollama is enough.
3. **Fix what is missing.** Each item that is not ready says what is wrong, and a **Fix** button does it where
   Manualyst can: downloading Claude Code, or signing in through your browser with **Sign in to Claude**.
4. **Start asking.** When everything it needs is ready, the app goes on to its window. The screen is always at
   Manualyst menu > **Setup and Checks...**.

Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.
[Your Claude plan, an API key or a local model](/docs/claude-plan) says what each setup takes.

## Questions

### Does Claude Code need Node.js?

The npm package does: Anthropic's setup page says it requires Node.js 18 or later. The page adds that the
package "installs the same native binary as the standalone installer" and that the installed `claude` binary
does not itself invoke Node. The method Anthropic recommends is the native installer, one command in Terminal
that then updates itself in the background.

### Which macOS version does Claude Code need?

macOS 13.0 or later, according to Anthropic's setup page, with at least 4 GB of RAM and an x64 or ARM64
processor, so Intel and Apple silicon Macs both qualify. It also needs an internet connection and a shell such
as Zsh. Manualyst asks for the same macOS 13 or later, on Apple silicon or Intel.

### Can I install Claude Code without a paid plan?

Not on Claude's free plan. Anthropic's setup page says Claude Code
requires a Pro, Max, Ultra, Team, Enterprise or Console account, and that the free claude.ai plan does not
include Claude Code access. A Console account is the route without a subscription: it signs in with its
Console credentials, where a subscriber signs in with a claude.ai account.

### How do I update Claude Code on a Mac?

It depends on how you installed it. A native install updates itself in the background, Anthropic's setup page
says. A Homebrew install does not auto-update: run the brew upgrade line for the cask you installed,
`claude-code` or `claude-code@latest`, to get the latest features and security fixes. Either way, the version
command shows what you have.

### Is there a way to use Claude Code without the terminal?

Yes. Anthropic's setup page says: "Prefer a graphical interface? The Desktop app lets you use Claude Code
without the terminal." For questions about your own documents, Manualyst is another way: if you choose Claude there, it runs Claude
Code for you behind a Mac app, with read-only tools over the documents you import, and its setup screen handles the install and
sign-in. It works without Claude too, with a model in LM Studio or Ollama.
