# Facts ledger: release-0-1-18

App commits: 1bad725 (a model in LM Studio or Ollama in Terminal) and bba2023 (the base of the page's part).
Read on: 2026-12-26. The post was written before the release was built; read every row again at the release commit.

**Owed before the post goes out:** N1 (of 20 in the citation test), N2 (twenty questions asked of 0.1.17 and 0.1.18), N3 (the model Manualyst starts on, with its result), N4 (a real answer from LM Studio and one from Ollama in the signed app, with citations and Check sources), and the day of the release. Also owed, for the post and for What's new alike: a second reading, at the release commit, of what was not in the app when they were written: the page's model list, the model names read from Claude Code and the model named under an answer, the attachment fix and the serial number fix.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| A model in LM Studio or Ollama searches, reads pages and cites them; what it cannot do; one answer at a time; no token | the ledger of /guides/lm-studio-ollama-rag, content/sources/lm-studio-ollama-rag.md | verified in repo at 1bad725 |
| Picked in the page's model list | the page's part of the app is not finished at bba2023 | to read again at the release commit |
| One return of a draft; "[p. 251, not read]"; not a link | app 1bad725 lib/answerer/loop.mjs, lib/answerer/grounding.mjs | verified in repo |
| Six models, up to 14 questions; 14, 14, 14, 12, 10 and none | the same ledger, "The table" | measured 2026-12-25 |
| What goes to which program; LM Link; Ollama's updates | app 1bad725 lib/answerer/words.mjs; the same ledger | verified in repo |
| Your own API key: Anthropic, OpenAI, an OpenAI-compatible address; the keychain; what goes to the service; not run with a real key, owed a second reading | not finished in the app at c9312c4 | to read again at the release commit; no number is given for it |
| The model list is read from the installed Claude Code; the model that answered stands under the answer | not finished in the app at bba2023 | to read again at the release commit |
| The attachment and the other chat | app issue #281 | to read again: the fix is not in the app at bba2023 |
| `manualyst chats check` and part of a serial number | app issue #283 | to read again: the fix is not in the app at bba2023 |
| Updating: no account from 0.1.16; at 0.1.11 to 0.1.15 sign in first; 0.1.10 or earlier is replaced by one download | content/sources/release-0-1-17.md | verified in repo |
