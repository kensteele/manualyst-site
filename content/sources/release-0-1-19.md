# Facts ledger: release-0-1-19

App commit: fd8ebf4 for the code; the step to Crawl4AI 0.9.7 is on the branch crawl4ai-097 (d1d50d7), not joined yet.
Read on: 2026-12-26, and once more that day against NOTES at 19d21caa and the code at c5da8072. The post was written before the release was built.

Short names: NOTES is the app's `desktop/release-notes/v0.1.19.md` on the branch words-0.1.19. ROW names a README.md Status row at fd8ebf4.

The numbers of the comparison with 0.1.18 are missing: <N1> to <N6>. A second reading at the release commit is missing too.

| Fact as written in the post, or in What's new | Source | Status |
| --- | --- | --- |
| Who answers: Setup's question, the default, a project's choice, Never use it, off after the update, a key from the environment, an exported key that Claude Code no longer gets | content/sources/claude-plan.md, "Who answers by default, Never use it, and keys (0.1.19)" | verified in repo; stand-ins and made-up keys only |
| A key that only the shell sets: Setup can ask zsh or bash, and the app is to be quit and opened again when the key is chosen while it is open | NOTES, "More on who answers"; app c5da8072 setup/answering.mjs `shellChoose`, `shellQuit`, desktop/lib/shellcommand.mjs (nobody is asked where the app holds a key or a sign-in itself, so "can") | verified in repo; not tried in the app opened from the Finder |
| Turned on again, Claude Code does not catch up by itself | NOTES, "More on who answers" | from the note |
| Going back to 0.1.18: no defaults, no Never use it, a key from the environment is asked for again, an open page of 0.1.19 is to be loaded again | NOTES, "Known limits" | from the note; read in the code there, not tried |
| A page that was open before the update is to be loaded again; else it may refuse a question, and the words it then shows | NOTES, "After the update"; app c5da8072 server/chats.mjs `OLD_PAGE`: only where a default or a project's choice is stored, so "may" | verified in repo |
| `manualyst ask` without `--advisor`: the project's choice or the default, else the Claude Code settings | app `scripts/ask.mjs` | verified in repo |
| Claude may read a local site's pages right after the crawl | app `lib/siterun.mjs` `LOCAL_RISK` | verified in repo |
| A crawl's progress in the settings and the top bar, its list with Cancel; Start the crawl starts at once and goes on after Save or Close; files and links wait for Save; the graph waits for the pages; a large document is offered in the top bar, with its cost; a failed crawl stays until it is dismissed | ROW "Site crawl: progress in the settings and the top bar, and a graph that waits for the documents (0.1.19)" | verified in repo; tried in a browser on a made-up library |
| robots.txt refuses or cannot be read: Crawl anyway..., Crawl at my own risk, for one crawl; what the question says; the document's record; the chat's proposals always follow it; Keep the smaller crawl... | ROW "Site crawl: a site that refuses, at the owner's own risk (0.1.19)"; app fd8ebf4 lib/browser.mjs `crawlAskView` | verified in repo; tried on made-up sites only |
| A site on the owner's own Mac or network: http too, one address, one crawl, only at the Mac, nothing from the internet meanwhile, an empty page is explained, Not for publishing, no Tailscale address, no certificate that does not check, `--allow-local` | app branch crawl-local at 8051419, not joined yet: README.md row "Site crawl: a site on your own computer or network (0.1.19)", docs/architecture/site-crawl.md, lib/browser.mjs `crawlAskView` | verified in repo; tried on made-up sites on one Mac |
| The advisor: a box without a tick; "Default" is off now, one picked by name stays on; Opus, Sonnet or Fable; each project remembers; `ask --advisor off` | ROW "The advisor is off until its box is ticked (0.1.19)" | verified in repo; what Claude Code does with the switch was not checked in a live run |
| A site that turns programs away: one further try after a yes, may not get further, no captcha, no sign-in, needs Crawl4AI, the page limit and the pause stay, also part of a crawl that does not follow robots.txt; pages saved as HTML files; `--ignore-block`; made-up sites passed, the one public test page that refuses did not | app branch crawl-blocked at daf5dbc, not joined yet and being changed after its review: README.md row "Site crawl: a site that turns programs away, at the owner's own risk (0.1.19)" | verified in repo; tried on made-up sites |
| "Invalid code point": Share link, Publish and Check sources; a page can be refused that was shared before | ROW "A page's character codes in Check sources, Share link and Publish (0.1.19)" | verified in repo |
| The thinking text stays where it was scrolled, and follows once it is scrolled to its bottom | app fd8ebf4 public/index.html, test/streamthread.test.mjs | verified in repo; tried in Chrome |
| Save no longer leaves out a document that arrived while the settings were open | app fd8ebf4 test/crawlprogress.test.mjs | verified in repo |
| Crawl4AI: optional, updated in Setup and Checks and not by an app update; 0.9.7 closes security holes; about 186 MB; by hand on an Intel Mac, on macOS 13 and for a copy named in a setting; the words of frames as text | app d1d50d7 setup/checks.mjs `crawl4aiCheck`, README.md row "Site crawl: setup and the doctor" | verified in repo |
| Against 0.1.18: pages, twenty questions, the citation test | <N1> to <N6> | not measured yet |
| Updating: no account from 0.1.16; at 0.1.11 to 0.1.15 sign in first; 0.1.10 or earlier is replaced by one download | content/sources/release-0-1-18.md | verified in repo |
