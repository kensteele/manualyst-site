# Facts ledger: read-pdfs

Read on: 2026-12-14; every quote matched against the live pages again on 2026-12-25

Why this page: /claude/read-pdfs targets "can claude read pdfs" (its title leads with it from 2026-12-25), with
"claude pdf skill", "can claude code read pdfs", "claude code pdf", "claude code read pdf" and "claude pdf".

Every Anthropic row is copied from the facts sheet `anthropic-claude.md` (read on 2026-12-14 from Anthropic's own
pages, quotes checked against the saved copies); "Sheet 1" means its section 1, and so on. SITE is this site's own
pages. Short names for URLs:
- UPLOAD: https://support.claude.com/en/articles/8241126-upload-files-to-claude
- PDFAPI: https://platform.claude.com/docs/en/build-with-claude/pdf-support
- SKILLS-OV: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- SKILL-FILE: https://github.com/anthropics/skills/blob/main/skills/pdf/SKILL.md
- SKILLS-REPO: https://github.com/anthropics/skills
- WHAT-SKILLS: https://support.claude.com/en/articles/12512176-what-are-skills
- TOOLS: https://code.claude.com/docs/en/tools-reference

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| claude.ai reads text and visual elements of a PDF of 100 pages or fewer | Sheet 1, UPLOAD: "Claude analyzes both text and visual elements (like images, charts, and graphics) in PDFs of 100 pages or fewer." | verified on the page |
| Text only from 101 to 1,000 pages | Sheet 1, UPLOAD: "For PDFs from 101 to 1000 pages, Claude processes text only and doesn't analyze visual elements." | verified on the page |
| 1,000 pages a PDF | Sheet 1, UPLOAD: "Number of pages: PDFs are limited to 1000 pages" | verified on the page |
| Past 1,000 pages the upload is refused with an error | Sheet 1, UPLOAD: "You can't upload PDFs over 1000 pages. If you try, you'll see an "Uploaded file is too large" error." | verified on the page |
| PDF is the first document type listed | Sheet 1, UPLOAD: "Claude can work with the following document types: PDF DOCX CSV TXT HTML ODT RTF EPUB JSON XLSX*" (a list, joined; paraphrased on the page) | verified on the page |
| Advice to divide large documents | Sheet 1, UPLOAD: "If you're working with larger files, consider dividing them into smaller sections to stay within limits." | verified on the page |
| claude.ai goes by the viewer's page numbers, not the printed ones | Sheet 1, UPLOAD: "When referring to specific pages, use the PDF page numbers as shown in your PDF viewer, not the page numbers printed on the document itself." | verified on the page |
| The API converts each page into an image and extracts its text | Sheet 2, PDFAPI: "The system converts each page of the document into an image." and "The system extracts the text from each page and provides it alongside that page's image." | verified on the page |
| The API answers about text, pictures, charts and tables | Sheet 2, PDFAPI: "You can ask Claude about any text, pictures, charts, and tables in PDFs you provide." | verified on the page |
| API: 600 pages a request, 100 when the context window is under 1M tokens | Sheet 2, PDFAPI: "Maximum pages per request / 600 (100 when the request's context window is under 1M tokens)" (a table row, joined; paraphrased on the page) | verified on the page |
| API: 128 MB a request on Anthropic's own API | Sheet 2, PDFAPI: "Maximum request size / 128 MB on the first-party Claude API (varies by platform; see request size limits)" (a table row, joined; paraphrased) | verified on the page |
| API: a standard PDF with no password or encryption | Sheet 2, PDFAPI: "Format / Standard PDF (no passwords/encryption)" (a table row, joined; paraphrased) | verified on the page |
| Text typically costs 1,500 to 3,000 tokens a page | Sheet 2, PDFAPI: "Text token costs: Each page typically uses 1,500 to 3,000 tokens depending on content density." (the page prints the range with a dash; written with "to" here and on the page) | verified on the page |
| Dense PDFs can fill the context window before the page limit | Sheet 2, PDFAPI: "Dense PDFs (many small-font pages, complex tables, or heavy graphics) can fill the context window before reaching the page limit." | verified on the page |
| What a skill is | Sheet 4, WHAT-SKILLS: "Skills are folders of instructions, scripts, and resources that Claude loads dynamically to improve performance on specialized tasks." | verified on the page |
| What the pdf skill's own file says it is for | Sheet 4, SKILL-FILE: "Use this skill whenever the user wants to do anything with PDF files. This includes reading or extracting text/tables from PDFs, combining or merging multiple PDFs into one, splitting PDFs apart, rotating pages, adding watermarks, creating new PDFs, filling PDF forms, encrypting/decrypting PDFs, extracting images, and OCR on scanned PDFs to make them searchable." | verified on the page |
| The skill works with code (the lede's "with code"; "instructions and scripts") | Sheet 4, SKILL-FILE: "This guide covers essential PDF processing operations using Python libraries and command-line tools." | verified on the page |
| The pdf skill is open source, Apache 2.0 | Sheet 4, SKILLS-REPO: "We've also included the document creation & editing skills that power Claude's document capabilities under the hood in the skills/docx, skills/pdf, skills/pptx, and skills/xlsx subfolders. These are also open source (Apache 2.0)" | verified on the page |
| Conflict, scope: the platform docs name only generating | Sheet 4, SKILLS-OV: "PDF (pdf): Generate formatted PDF documents and reports" | verified on the page; conflict with the skill file's description, both given on the page |
| Conflict, plans: the Help Center names Free and needs code execution | Sheet 4, WHAT-SKILLS: "Skills are available for users on Free, Pro, Max, Ultra, Team, and Enterprise plans. This feature requires code execution to be enabled." | verified on the page; conflict with the next row, both given |
| Conflict, plans: the repository says paid plans | Sheet 4, SKILLS-REPO: "These example skills are all already available to paid plans in Claude.ai." | verified on the page; conflict with the row above, both given |
| The repository's warning | Sheet 4, SKILLS-REPO: "While some of these capabilities may be available in Claude, the implementations and behaviors you receive from Claude may differ from what is shown in these skills." | verified on the page |
| Claude uses Anthropic's skills automatically | Sheet 4, WHAT-SKILLS: "Anthropic skills are available to all users and Claude invokes them automatically when relevant." | verified on the page |
| Claude Code's Read tool reads PDFs: short ones whole, longer than 10 pages in ranges of up to 20 pages | Sheet 7, TOOLS: "PDFs: Claude reads short .pdf files whole. For PDFs longer than 10 pages, it reads in ranges with a pages parameter, such as "1-5", up to 20 pages at a time." | verified on the page |
| Page ranges need poppler; the Mac command `brew install poppler` | Sheet 7, TOOLS: "Page-range reads render pages with pdftoppm from poppler-utils, so install it with brew install poppler on macOS or apt-get install poppler-utils on Debian and Ubuntu." and "Without it, a page-range read fails with pdftoppm is not installed."; the sheet's "Exact install commands" | verified on the page |
| Conflict, Claude Code: the platform docs say the pdf skill is not available | Sheet 4, SKILLS-OV: "The pre-built document Skills (PowerPoint, Excel, Word, PDF) are not available in Claude Code" | verified on the page; conflict with the next row, both given |
| Conflict, Claude Code: the repository installs the document skills as a plugin | Sheet 4, SKILLS-REPO: "/plugin marketplace add anthropics/skills" then "/plugin install document-skills@anthropic-agent-skills"; the sheet's "Exact install commands" | verified on the page; conflict with the row above; the sheet notes that both can be read as true and that no Anthropic page says so in one place, which the page repeats |
| Manualyst is a free Mac app; you import PDFs into a library on your Mac | SITE src/config.ts `APP_IS`; src/pages/index.astro FAQ "Where do my documents go?" | verified in repo |
| Each question starts Claude Code with its built-in tools off, and read-only tools to search, read a page and look at a figure; it reads pages before it answers and cites them | SITE src/pages/how-it-works.astro, "Ask"; src/pages/docs/claude-plan.md, "What a run may do" | verified in repo |
| In Manualyst, Claude Code does not open files itself | SITE src/pages/docs/claude-plan.md, "Can Claude Code read PDFs?" ("it never opens or edits a file on your Mac itself") | verified in repo |
| "p. 251", "p. iv": the label printed in the document; a tap opens the page; a page with no printed number is cited by its place in the file | SITE src/pages/docs/manuals.md, the opening and "Which page does "p. 31" mean?" | verified in repo |
| With Docling, on an Apple silicon Mac, tables come out as rows and figures are cut out; scanned pages are read with OCR on macOS 14 or later, and on macOS 13 or an Intel Mac a scanned PDF can fail to import | SITE src/pages/docs/docling.md, the opening, "Which Docling" and "Scanned pages" | verified in repo |
| A Mac app that uses Claude Code to answer from imported documents; PDFs, Word files, web pages and recordings; read-only tools; the setup screen checks Claude Code and its sign-in; not required, since a model in LM Studio or Ollama can answer (from 0.1.18) | SITE src/config.ts `APP_IS` and `REQUIREMENTS`; src/pages/index.astro FAQ "What do I need to run Manualyst?" and "Which documents can I import?"; src/pages/how-it-works.astro, "Ask" | verified in repo |
| Answers on a Pro, Max or Ultra plan need no API key and count toward the plan's limits | SITE src/config.ts `REQUIREMENTS`; src/pages/docs/claude-plan.md, "Can I use Claude Code with a Pro subscription instead of an API key?" | verified in repo |
| Claude describes the figures so search finds them, and those figures go to Claude | SITE src/pages/docs/manuals.md, "Drawings, tables and other languages" and "What leaves your Mac" ("describing figures or translating pages sends those figures and pages") | verified in repo |
| The lede: the pdf skill works on PDF files with code, and Anthropic's pages describe its scope differently | Sheet 4, SKILL-FILE ("using Python libraries and command-line tools") and the scope conflict rows below | verified on the page; conflict stated |
| Check sources looks up each number and quote of an answer on the page it cites | SITE src/pages/docs/check-sources.md; src/pages/index.astro FAQ "Which AI is best at reading PDFs?" | verified in repo |
| The question, the project's profile and the pages the assistant reads go to Claude under your own account | SITE src/pages/index.astro FAQ "Where do my documents go?" | verified in repo |
| The requirements sentence, word for word | SITE src/config.ts `REQUIREMENTS` | verified in repo |
| Table row: with Claude, Manualyst's answers fall under your Claude plan's usage limits | SITE src/pages/docs/claude-plan.md, "Which Claude plans work" ("an answer counts against that plan's usage limits") | verified in repo |
