# Facts ledger: lm-studio-ollama-rag

Read on: 2026-12-25 and 2026-12-26

The page /guides/lm-studio-ollama-rag, for Manualyst 0.1.18. Written before the release was built, from the app at 1bad725 and bba2023. Short names: TRIAL is our own measurement of 25 December 2026, described on the page; its answers are kept with the app's records.

**Owed before the deploy:** a real answer from LM Studio and one from Ollama in the signed 0.1.18 app, each with its citations and Check sources; the page's names for the model list, the loading line and Stop, read again in the released app; that Setup accepts one of these programs without Claude Code; and whether the app opens a page when the model leaves out which document it means.

## Outside facts

| Fact as written on the page | Source | Status |
| --- | --- | --- |
| LM Studio's chat with documents takes .docx, .pdf and .txt; a short document goes to the model whole | https://lmstudio.ai/docs/app/basics/rag | read 2026-12-25 |
| Models with native tool use have a hammer badge | https://lmstudio.ai/docs/developer/openai-compat/tools | read 2026-12-25 |
| Ollama's library can be filtered for tools | https://ollama.com/search?c=tools | opened 2026-12-25 |
| Ollama's default context is 4,096 tokens; the Mac app downloads its updates by itself; cloud models run on Ollama's servers | https://docs.ollama.com/faq | read 2026-12-25 |
| LM Studio: Apple silicon, macOS 14.0 or newer; Intel Macs are not supported | https://lmstudio.ai/docs/app/system-requirements | read 2026-12-25 |
| Ollama: macOS 14 or newer; x86 with the CPU only | https://docs.ollama.com/macos | read 2026-12-25 |
| The downloads | https://lmstudio.ai/download and https://ollama.com/download/mac | opened 2026-12-25 |
| The server: the Developer tab's switch, or `lms server start` | https://lmstudio.ai/docs/developer/core/server | read 2026-12-25 |
| The Discover tab | https://lmstudio.ai/docs/app/basics/download-model | read 2026-12-25 |
| LM Link: models on other devices, used "as if they were local", over an encrypted connection | https://lmstudio.ai/docs/lmlink | read 2026-12-25 |
| LM Studio looks for updates when it is opened | https://lmstudio.ai/docs/app/offline | read 2026-12-25 |

## Manualyst's side

| Fact as written on the page | Source | Status |
| --- | --- | --- |
| The seven read-only tools; no figures, web, pages, attachments, code or document graph | app 1bad725 lib/answerer/tools.mjs `OFFERED`, lib/answerer/prompt.mjs | verified in repo |
| A model without tool use is listed with the reason and cannot be picked; larger than three quarters of the memory likewise; under 16,384 tokens not shown | app 1bad725 lib/answerer/local.mjs `judge`, `MEMORY_SHARE`, `MIN_CONTEXT` | verified in repo |
| 16 GB: three quarters is 12.9 GB as file sizes are counted; the smallest model of the table is 13.8 GB | arithmetic | checked |
| 32,768 tokens asked for; a loaded model with less than 16,384 is refused | app 1bad725 lib/answerer/local.mjs `DEFAULT_CONTEXT`, lib/answerer/errors.mjs `too_little_room` | verified in repo |
| No token can be sent to LM Studio | app 1bad725 lib/answerer/errors.mjs `bad_key` | verified in repo |
| Loads of 1 to 47 seconds | TRIAL: 1.3 s (gpt-oss) to 47 s (Qwen4) | measured |
| `manualyst provider list`, `manualyst ask --provider ... --model ...` | app 1bad725 scripts/provider.mjs, scripts/asklocal.mjs | verified in repo |
| Only a model that Manualyst loaded is taken out of LM Studio | app 1bad725 lib/answerer/lmstudio.mjs, lib/answerer/local.mjs `unloadOwn` | verified in repo; not tried for real with a model the owner loaded |
| One return of a draft that cites unread pages; what stays unread is marked "[p. 251, not read]" | app 1bad725 lib/answerer/loop.mjs, lib/answerer/grounding.mjs | verified in repo; seen in real answers |
| One answer at a time | app 1bad725 lib/answerer/locallock.mjs | verified in repo |
| What goes to the program, at 127.0.0.1; the LM Link sentence | app 1bad725 lib/answerer/words.mjs `whoLine`, `LM_LINK` | verified in repo |
| Models that Ollama runs on its servers are not offered | app 1bad725 lib/answerer/local.mjs `hiddenRemote` | verified in repo |
| Ollama looked for an update every hour | TRIAL: its own log and the connections seen that day | measured on one Mac |
| The background steps after an import stay with Claude Code | the app's import steps call Claude Code alone at bba2023 | verified in repo |

## The table

One pass of 14 questions, one try each, no question changed after a model was asked; a key written before; two made-up PDFs (84 and 8 pages). MacBook Pro, M3 Max, 128 GB, macOS 26.7; LM Studio 0.4.31, Ollama 0.40.24; context 32,768; each model's own reasoning setting.

| Fact | Source | Status |
| --- | --- | --- |
| Each row's format, size, counts and seconds | TRIAL, the first pass | measured 2026-12-25 |
| Four of six cited unread pages in a draft: Inkling 2, Qwen3.8 6, Qwen4 7, qwen3 13 of 14; gpt-oss none; Muse did not answer | TRIAL | measured |
| Muse: three questions on each of three addresses of LM Studio, all refused with a template error | TRIAL | measured |
| Qwen4's two: the right date with the page named in words, and the right unit with no page opened; 14 of 14 in one more pass, where the test program filled the document in; 12 of 15 over five questions asked three times each, the first pass included | TRIAL, every answer read | measured |
| qwen3: two values it said were not in the documents; one seal type wrong from an unread page | TRIAL, every answer read | measured |
| gpt-oss: two answers with a sentence that the page does not hold | TRIAL, every answer read | measured |
| Inkling: 15 of 15, by reading, over the same five questions asked three times each, the first pass included; its one miss of the strict count was a label misread by the app's own reader | TRIAL | measured |
| A seventh model, too large to run beside the others that day, was not asked | TRIAL | left out of the table |
