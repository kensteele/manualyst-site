# Facts ledger: interactive-artifacts-claude-code

The post was written and approved before this ledger existed (2026-11-30); its numbers come from the app's README
Status rows of that date. This ledger covers the update of 2026-12-12 (the content review for AI search) only.

App commit: 528bfb3 (main; 0.1.13 released 2026-12-12)
Read on: 2026-12-12

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| An empty chat has three buttons, Quick Card, Interactive Guide and Animated Explainer | README.md Status "Patent kind, and the Quick Card, Interactive Guide and Animated Explainer buttons (#80)"; site docs/interactive-pages.md | verified in repo |
| Since 0.1.5 the owner's chats also get the Skill tool, for the app's own skills only; a guest's run does not | app lib/claude.mjs l. 39-42 (`skills: true` for the owner's chat and `ask` runs, never a guest's) and l. 1109 (`--tools` lists Skill only with skills); desktop/release-notes/v0.1.5.md | verified in repo |
| The viewer's sandbox: `allow-scripts allow-forms allow-modals allow-popups allow-downloads`, the same in the page's Content Security Policy (corrects "`sandbox=\"allow-scripts\"`", which the code never had: it has been this list since 2026-11-22) | app lib/viewpage.mjs l. 13 (VIEW_SANDBOX); public/index.html (the viewer's frame); app commit 8ab5582 | verified in repo |
| Since 0.1.11 Share link: a private link, encrypted on the Mac before upload, expiring after 1, 7 or 30 days | desktop/release-notes/v0.1.11.md, What's new | verified in repo |
| The line at the top, 26 December 2026: from 0.1.18 on a model in LM Studio or Ollama can answer questions; interactive pages are still written through Claude Code | `content/sources/claude-plan.md`, "Claude is not required" | verified in repo |
