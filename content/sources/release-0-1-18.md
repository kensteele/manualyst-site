# Facts ledger: release-0-1-18

App commit: 242c4f5, the frozen code (since then one sentence under the model list was reworded, at 4ec3d67).
Read on: 2026-12-26. The post was written before the release was built.

Short names: NOTES is the app's `desktop/release-notes/v0.1.18.md`, ROW names a README.md Status row, both read at 77417c0, where the app's texts for 0.1.18 are. GUIDE is content/sources/lm-studio-ollama-rag.md.

The post has one number left open, N4: a real answer from LM Studio and one from Ollama in the signed app.

| Fact as written in the post, or in What's new | Source | Status |
| --- | --- | --- |
| A model in LM Studio or Ollama searches, reads pages and cites them; where it is picked; what it cannot do; one answer at a time; no token; memory | NOTES, New, first item, and Good to know; GUIDE | verified in repo |
| One return of a draft; "[p. 251, not read]"; not a link | app 242c4f5 lib/answerer/loop.mjs, lib/answerer/grounding.mjs; GUIDE | verified in repo |
| Five models asked 14 questions: 14, 14, 14, 12 and 10 right; Muse Glimmer 1.5 asked three, none right; six of the questions through the app's own server, on the finished code, all right | ROW "Models in LM Studio and Ollama measured"; ROW "Picking a model in LM Studio or Ollama in the web UI" | measured 2026-12-25 and 2026-12-26 |
| What goes to which program; LM Link; Ollama's updates | NOTES, "What goes where"; app 242c4f5 lib/answerer/words.mjs | verified in repo |
| Setup without Claude Code | NOTES, New, second item; ROW "Setup finishes without Claude Code" | verified in repo, hermetic |
| Your own API key: Anthropic, OpenAI, an OpenAI-compatible address; the keychain; what goes to the service | NOTES, New, third item; ROW "A key of your own for Anthropic, OpenAI or another address" | stand-ins only; no answer was ever made with a real key, and no number is given |
| The model list is read from the installed Claude Code; the answer names its model | ROW "The models Claude Code really has" | verified in repo; the list read for real on 2.1.358 |
| The start: Opus 5.5 at high effort; Opus 5.6 cited every needed page in 20 of 20 answers, with 137 values and quotes to check in its twenty answers, against 203 in Opus 5.5's of the comparison on 0.1.18 and 213 in its twenty of 2026-12-25 on 0.1.17: about a third fewer than either | ROW "Release 0.1.18, compared with 0.1.17"; app 242c4f5 lib/startpick.mjs | measured 2026-12-26, one answer a question |
| `manualyst ask` without a model and an effort starts there too; how to go back | NOTES, "In Terminal"; ROW "The models Claude Code really has" | verified in repo |
| Against 0.1.17: 965 of 965 pages of seven test documents; twenty questions once each, every needed page cited in 19 of 20 answers and in 20; no page that does not exist; the citation test on 0.1.18 alone, ten other questions twice, 20 of 20 | ROW "Release 0.1.18, compared with 0.1.17"; NOTES, last item of Good to know | measured on Claude Code 2.1.358, Opus 5.5, high effort, without the app's skills and without the web |
| The attachment and the other chat | NOTES, Fixes, first item; ROW "Another chat opened while a message is sent" | verified in repo |
| Part of a serial number in five commands | NOTES, Fixes, second item; ROW "Identifiers in shortened reports" | verified in repo |
| The known limits | NOTES, Known limits | verified in repo |
| Updating: no account from 0.1.16; at 0.1.11 to 0.1.15 sign in first; 0.1.10 or earlier is replaced by one download | NOTES, Download; content/sources/release-0-1-17.md | verified in repo |
