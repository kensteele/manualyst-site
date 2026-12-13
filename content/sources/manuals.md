# Facts ledger: docs/manuals

App commit: 528bfb3, main (0.1.13 released 2026-12-12), read on 2026-12-12. Short names: KINDS is the app's
`prompts/kinds/<kind>.md`; ITEM is `prompts/family/item.md`; UI is the app's `public/index.html`; README is the app's
README.md; DERIVE is `prompts/derive.md`.

| Fact as written | Source | Status | Read |
| --- | --- | --- | --- |
| Item kinds Vehicle, Appliance, Electronics, Tool, Something else, under "One item and its manuals" | UI l. 1089 (the kind picker) | verified in repo | 2026-12-12 |
| Claude chooses the kind when it is left to the app | app `lib/derive.mjs` l. 24-25, 86-95 (the "auto" prompt covers item and documents kinds) | verified in repo | 2026-12-12 |
| A PDF or a link to one; several documents in a project | README "The library" (import kinds; "With several manuals, citations and page refs name the manual: [Warranty p. 12]") | verified in repo | 2026-12-12 |
| Suggested questions "What does this error code mean?" (appliance), "How do I reset the tire pressure warning?" (vehicle) | UI `KIND_UI` l. 1249-1253 | verified in repo | 2026-12-12 |
| Page ids: the PDF's page labels, else numbers printed on the page, else pdf-N; roman numerals | README "The library" l. 434-435; site home page ("Roman numerals and journal pages like e878 work too") | verified in repo | 2026-12-12 |
| Says so where the manual says nothing | app `prompts/base.md` l. 37 ("If the {{docs}} do not cover something, say that they do not"); site home page feature 01 | verified in repo | 2026-12-12 |
| Owner's checks first; quote messages, buttons and menu paths as printed; no invented repair steps, wiring, part numbers or specifications | ITEM `family_section` and `answer_quote`; KINDS appliance, electronics, tool, vehicle ("Put the owner's own checks first") | verified in repo | 2026-12-12 |
| Vehicle: whether to keep driving for brakes, steering, airbags, tires, fuel, overheating, a red warning lamp; driveway checks; NHTSA and the maker's owner and service pages | KINDS vehicle.md | verified in repo | 2026-12-12 |
| Appliance: gas, shock, leaks, fire first; power, water, filters, seals, child lock; error codes in a table; CPSC and the maker's support pages | KINDS appliance.md | verified in repo | 2026-12-12 |
| Electronics: power, cables, inputs, restart, settings, factory reset last saying what it erases; maker's support pages and firmware notes, CPSC for safety recalls | KINDS electronics.md | verified in repo | 2026-12-12 |
| Tool: safety warnings first; specifications such as torque and speeds quoted exactly; CPSC, maker's support and parts pages | KINDS tool.md | verified in repo | 2026-12-12 |
| A photo can be attached; described as the assistant's own observation, matched to the manual, says when unclear | README Status "Saved chats" (a photo attachment); ITEM `attachments` | verified in repo | 2026-12-12 |
| Profile drafted from the documents, or with web lookup from the maker's spec sheet or brochure for that year and trim; source named on each line; "unknown" where no source says; never from memory | DERIVE l. 69-70; README Status "Suggested questions and a draft profile" | verified in repo | 2026-12-12 |
| Every answer takes the profile into account and says when it cannot tell which variant applies | ITEM `work_steps` 4 | verified in repo | 2026-12-12 |
| Maintenance and recalls in an item project's menu | UI l. 5452 (`upkeep`, not for documents kinds) | verified in repo | 2026-12-12 |
| Recalls: NHTSA by make, model, year for a vehicle; CPSC by the maker for the other item kinds; never a VIN or serial number; whether a vehicle recall applies depends on the vehicle identification number | README "Maintenance and recalls (item projects)" l. 760-780; README Status "Recalls" (real public APIs, 2026-11-27) | verified in repo | 2026-12-12 |
| Maintenance log (a preview): date, a usage reading (miles, hours), what was done, cost; the assistant reads log and recalls | README Status "Maintenance log" (Hermetic only, hence "a preview"; the site's docs/cli.md also says "in preview"), "Maintenance history for the assistant"; ITEM `family_section` | verified in repo | 2026-12-12 |
| Docling by default; figures cut out, kept with their page; tables as rows | README Status "Figures", "Figure descriptions" rows; site docs/docling.md | verified in repo | 2026-12-12 |
| Claude describes every figure of a document with fewer than 20, else those on pages with little text (under 40 words); search reads the descriptions | app `lib/enrich.mjs` l. 8-11 (FEW_FIGURES 20, SPARSE_WORDS 40) | verified in repo | 2026-12-12 |
| The assistant can look at any figure while it answers | README Status "MCP server" (`view_manual_figure` among the eight tools) | verified in repo | 2026-12-12 |
| Pages not in English translated after import; quotes stay in the original, marked machine translation; a large document waits for the go | README Status "Figure descriptions and translation after an import"; site home page FAQ and feature 04 | verified in repo | 2026-12-12 |
| Interactive pages and Check sources | site docs/interactive-pages.md, docs/check-sources.md | verified in repo | 2026-12-12 |
| What leaves the Mac | site docs/claude-plan.md "What leaves your Mac" (its own ledger) | verified in repo | 2026-12-12 |
| The profile goes to Claude with every question (so a serial number or vehicle identification number typed into it goes too); describing figures or translating pages sends those figures and pages | app `lib/claude.mjs` l. 919-932 (`contextBlock`: the whole profile, unmasked, in `<profile>` in every chat's system prompt; `lib/library.mjs` `profile()` reads it as stored); `lib/enrich.mjs` l. 1-5 (figure and translate runs). Corrected after the independent review of 2026-12-12, which found "your profile stay[s] in your library" set against what goes to Claude | verified in repo | 2026-12-12 |
| Figure descriptions and translations run by themselves only for a document of at most 40 pages and 120,000 characters with at most 40 figures or pages to do; a larger one waits for the owner's go, with an estimate | app `lib/enrich.mjs` l. 25-30 (SMALL_PAGES 40, SMALL_CHARS 120,000, AUTO_UNITS 40) | verified in repo | 2026-12-12 |
| A scanned manual: with Docling, OCR when most pages have no text layer, on the Mac | app README "Better extraction with Docling" l. 805 ("OCR switched on when most pages have no text layer (a scanned manual)"); README Status "Scanned patents" l. 183 | verified in repo | 2026-12-12 |
| If the manual says to have it serviced, it says so | ITEM `family_section` | verified in repo | 2026-12-12 |
