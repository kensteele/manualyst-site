# Facts ledger: building-on-docling

The post was written and approved before this ledger existed (2026-11-30); its numbers come from the app's README
Status rows of that date. This ledger covers the update of 2026-12-12 (the content review for AI search) only.

App commit: 528bfb3 (main; 0.1.13 released 2026-12-12)
Read on: 2026-12-12

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Since 0.1.9 a photo or screenshot imports as one page, `pdf-1`, its text read by Docling's OCR | README.md "The library" (an image file is one page, `pdf-1`, with Docling's OCR as its text); desktop/release-notes/v0.1.9.md, What's new | verified in repo |
| A small document's figures are described by itself; a larger one shows the estimate first and waits for the go | app lib/enrich.mjs l. 25-30 (automatic only up to 40 pages, 120,000 characters and 40 units; "Anything larger is asked first") | verified in repo |
| Word and HTML need Docling, and so does reading the text in a photo | README.md "The library" (Word and HTML need Docling; Docling's OCR, when installed, as an image's text) | verified in repo |
| OCR measured on two scanned US patents of 91 and 85 pages (30 November 2026): every passage checked read in order with full-page OCR; Docling read the 91 pages in 69 seconds; no scanned owner's manual measured yet | README.md Status "Scanned patents: full-page OCR and PDF page numbers (#81)" | verified in repo |
| Owner's manuals page | site src/pages/docs/manuals.md | verified in repo |
