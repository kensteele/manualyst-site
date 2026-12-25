# Facts ledger: upload-limits

Read on: 2026-12-14; UPLOAD, PROJECTS, FILES and the tools reference again on 2026-12-25, when the limits of project files had changed

Why this page: /claude/upload-limits targets "claude file upload limit" and "claude upload limit" (from 2026-12-25;
before, "does claude have upload limit", which Google's numbers do not bear out), with "how many files can i upload to
claude", "can claude read excel files", "can claude open zip files" and "claude pdf limit".

Every Anthropic row is copied from the facts sheet `anthropic-claude.md` (read on 2026-12-14 from Anthropic's own
pages, quotes checked against the saved copies); "Sheet 3" means its section 3, and so on. SITE is this site's own
pages. Short names for URLs:
- UPLOAD: https://support.claude.com/en/articles/8241126-upload-files-to-claude
- FILES: https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude
- PDFAPI: https://platform.claude.com/docs/en/build-with-claude/pdf-support
- VISION: https://platform.claude.com/docs/en/build-with-claude/vision
- PROJECTS: https://support.claude.com/en/articles/9517075-what-are-projects
- USAGE: https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
- PRICING: https://claude.com/pricing

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| Up to 20 files per chat | Sheet 3, UPLOAD: "Number of files: Up to 20 files per chat" | verified on the page |
| Images up to 8000x8000 pixels | Sheet 3, UPLOAD: "Image dimensions: Up to 8000x8000 pixels" | verified on the page |
| Conflict, size: 500MB per file, 30MB or lower for an Enterprise organization that checks uploads | Sheet 3, UPLOAD: "File size: 500MB per file. If your Enterprise organization checks file uploads, your limit may be 30MB or lower." | verified on the page; conflict with the next row, both given on the page |
| Conflict, size: 30MB per file for uploads and downloads | Sheet 3, FILES: "The maximum file size is 30MB per file for both uploads and downloads. Files you send to or save from connected apps have different limits." | verified on the page; conflict with the row above; the sheet notes that the page does not say how the two fit together, which the page repeats |
| Files attached to send to a connected app: 400MB each, 30MB on the Free plan | https://support.claude.com/en/articles/18534325-send-files-to-connected-apps-and-save-files-from-them : "Files you attach can be up to 400 MB each. On the Free plan, files you attach can be up to 30 MB each." | verified on the page, 2026-12-25; it covers that use only |
| PDFs over 30MB with code execution and file creation on | Sheet 1, FILES: "For PDFs larger than 30MB, Claude can process them through its computing environment without loading them into the context window." | verified on the page |
| Images: 20 for each turn on claude.ai | Sheet 3, VISION: "Up to 600 for each API request (100 for models with a 200k-token context window) and 20 for each turn on claude.ai." | verified on the page |
| File size counts toward usage | Sheet 5, PRICING: "How fast you reach a limit depends on the model you use, how long your chats are, and how large your files are." | verified on the page |
| Paid plans have a session limit that resets every five hours and a weekly limit | Sheet 5, USAGE: "Paid plans have two types of usage limits: a session limit that resets every five hours, and weekly limits that reset once every week." | verified on the page |
| No fixed message count | Sheet 5, PRICING: "How much you can do depends on the length and complexity of your conversations, the model you choose, and the features you use, so there's no fixed message count." | verified on the page |
| At a limit you can wait for it to reset or move to a higher plan (a Questions answer) | Sheet 5, PRICING: "When you reach a limit, you can wait for it to reset, move to a higher plan, or, on paid plans, turn on usage credits to keep working at standard API rates." (paraphrased) | verified on the page |
| PDFs: 1,000 pages | Sheet 1, UPLOAD: "Number of pages: PDFs are limited to 1000 pages" | verified on the page |
| Text and visual elements up to 100 pages; text only from 101 to 1,000 | Sheet 1, UPLOAD: "Claude analyzes both text and visual elements (like images, charts, and graphics) in PDFs of 100 pages or fewer." and "For PDFs from 101 to 1000 pages, Claude processes text only and doesn't analyze visual elements." | verified on the page |
| A longer PDF is refused with an "Uploaded file is too large" error | Sheet 1, UPLOAD: "You can't upload PDFs over 1000 pages. If you try, you'll see an "Uploaded file is too large" error." | verified on the page |
| Advice to divide large documents | Sheet 1, UPLOAD: "If you're working with larger files, consider dividing them into smaller sections to stay within limits." | verified on the page |
| API: 600 pages a request, 100 when the context window is under 1M tokens; 128 MB a request | Sheet 2, PDFAPI: "Maximum pages per request / 600 (100 when the request's context window is under 1M tokens)" and "Maximum request size / 128 MB on the first-party Claude API (varies by platform; see request size limits)" (table rows, joined; paraphrased on the page) | verified on the page |
| Project files: 30MB per file | Sheet 3, UPLOAD: "File size: 30MB per file" (under "Project files") | verified on the page |
| Classic project files: up to 2,000 stored files, 10GB in all, and a content limit; pasted text and converted files don't count | UPLOAD, "Project files": "Number of files: Up to 2000 files stored in their original format, such as PDFs and images. Pasted text, files converted to text, and files synced from Google Drive or GitHub don't count."; "Total file size: Up to 10GB of stored files per project"; "Each project also has a content limit, shown in its capacity bar, which you may reach first." | verified on the page, 2026-12-25; on 2026-12-14 the same line read "Unlimited, but total content must fit within Claude's context window" |
| These are classic projects' limits; the new version, in beta, has others | UPLOAD: "These limits apply to classic projects. The new version of projects has different limits."; PROJECTS, "The new version of projects (beta)" | verified on the page, 2026-12-25 |
| ZIP, audio and video are not in the list of types | UPLOAD, "Supported file types" (the whole list) | an absence, read on 2026-12-25 |
| Claude Code's Read refuses a file it treats as binary, "such as .xlsx, .parquet, .heic, or .zip"; a skill, a shell command or a script may read it | https://code.claude.com/docs/en/tools-reference , "Read tool behavior" | verified on the page, 2026-12-25 |
| What Manualyst imports, and that Excel and EPUB files are not among it | App README, "The library: manuals, assistants, profiles" and "Import a folder of documents, or a zip of them" (04a2081); SITE src/pages/docs/index.md, "Words used here" | verified in repo |
| Project files are text extraction only, except multimodal PDFs | Sheet 3, UPLOAD: "Content type: Text extraction only (except for multimodal PDFs)" | verified on the page |
| Paid plans: RAG expands project knowledge by up to 10x | Sheet 3, PROJECTS: "When your project knowledge approaches context limits, Claude seamlessly enables RAG mode to expand capacity by up to 10x while maintaining response quality."; that it is for paid plans: Sheet 3, https://support.claude.com/en/articles/11473015-retrieval-augmented-generation-rag-for-projects : "RAG for projects is available on paid plans (Pro, Max, Ultra, Team, and Enterprise)." | verified on the page |
| Free accounts have projects, five at most | Sheet 3, PROJECTS: "Projects are available to all users, including those with free Claude accounts. Free users can create a maximum of five projects." | verified on the page |
| Document types and the XLSX note | Sheet 3, UPLOAD: "PDF DOCX CSV TXT HTML ODT RTF EPUB JSON XLSX*" (a list, joined) with "Note: You must enable code execution and file creation in your account to upload XLSX files." | verified on the page |
| Image formats | Sheet 3, UPLOAD: "JPEG PNG GIF WebP" (a list, joined) | verified on the page |
| Other documents: text only, embedded images not read | Sheet 1, UPLOAD: "Claude extracts text only from these files. If they contain embedded images, Claude won't be able to read or interpret them." | verified on the page |
| Manualyst imports documents into a library folder on the Mac and keeps the search index there | SITE src/pages/index.astro FAQ "Where do my documents go?"; src/pages/docs/limits.md, "What does Manualyst do?" | verified in repo |
| For each question Claude Code searches the project and reads pages through read-only tools, and cites the printed page | SITE src/pages/how-it-works.astro, "Ask"; src/config.ts `APP_IS` | verified in repo |
| A project can hold one manual or hundreds of documents, ranked together | SITE src/pages/how-it-works.astro, "Search" | verified in repo |
| The documentation gives no number of documents per project | SITE src/pages/docs/limits.md, "What are the limits?" (row "Documents per project") and "Is there a limit on the number of documents?" | verified in repo (an absence the docs state) |
| A recording up to 9 hours 45 minutes, a file up to 2,048 MB; a YouTube video up to 4 hours | SITE src/pages/docs/recordings.md, "Importing a recording" and "Limits for now" | verified in repo |
| A web page imported from a link may be up to 25 MB | SITE src/pages/docs/docling.md, "Web pages" | verified in repo |
| A crawled website: 25 pages unless you choose more | SITE src/pages/docs/index.md, "Words used here"; src/pages/docs/limits.md | verified in repo |
| A photo or screenshot over 40 MB or 100 megapixels is refused | SITE src/pages/docs/docling.md, "Photos and screenshots" | verified in repo |
| The question, the profile and the pages read go to Claude; on a plan each answer counts against its usage limits | SITE src/pages/index.astro FAQ "Where do my documents go?" and "Does it cost anything?" | verified in repo |
| The requirements sentence, word for word | SITE src/config.ts `REQUIREMENTS` | verified in repo |
