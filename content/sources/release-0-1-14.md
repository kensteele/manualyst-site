# Facts ledger: release-0-1-14

App commit: 404e684, on the app's branch release-0.1.14, the commit the release was built from, tagged v0.1.14. The post was written at 198329a, the app's main on 2026-12-14; between the two only the version, the notes and two test files changed (`git diff --stat 198329a 404e684`), and the notes at 404e684 are the ones the post was written from, word for word.
Read on: 2026-12-14, the release's notes `desktop/release-notes/v0.1.14.md` and `README.md` at 404e684 (its README is the one at 198329a). The post was written before the release was built, so it has no section on the build; the release was built, notarized and uploaded the same day.

The app's files come through Manualyst's own service to a signed-in account: there is no public release record to cite, and the post links the site's download page.

Status "verified in repo" means the README row at 404e684 says it; where a line names NOTES alone, it rests on the release's notes at 404e684.

Short names below: NOTES is `desktop/release-notes/v0.1.14.md`; ROW-CRAWL, ROW-DIALOG, ROW-AGAIN, ROW-SETUP, ROW-CHAT, ROW-ICON, ROW-KIND, ROW-LIGHT and ROW-LOOK are the README.md Status rows "Site crawl imports", "Site crawl: the New project dialog", "Site crawl: the document", "Site crawl: setup and the doctor", "Site crawl: the chat proposes more pages", "Site crawl: the site's logo or icon as the project's photo", "Site crawl: the Website kind", "Light and dark mode" and "The explainer look".

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Paste a site's address in the Library or the New project dialog and its pages are read into the project, ready for the chat and the document graph | NOTES, New, "Chat with a website"; ROW-CRAWL | verified in repo |
| A bare address crawls the site, 25 pages unless you choose more | NOTES, same item; ROW-DIALOG | verified in repo |
| When the site has a sitemap, Claude picks the pages most worth reading | NOTES, same item | in the release's notes |
| An address with a path imports that one page | NOTES, same item; ROW-DIALOG | verified in repo |
| Each page is cited with its address | NOTES, same item; ROW-AGAIN (each page's Source line) | verified in repo |
| Crawl again brings a site up to date | NOTES, same item; ROW-AGAIN | verified in repo |
| When the site is rate limiting, Crawl again refuses rather than shrink the document | ROW-AGAIN ("A crawl again that would make the document much smaller (stopped early at its time or size limit with fewer pages than it holds, or under half the pages it holds: a site that rate limits or is half down) is refused, saying both counts and why, and the document stays as it was") | verified in repo |
| agent-browser is offered in Setup and Checks, about 9 MB | NOTES, the line after New; ROW-SETUP | verified in repo |
| agent-browser is not part of the app's own download | ROW-SETUP (the Setup screen's Download agent-browser button; `setup fix agent-browser` installs it) | verified in repo |
| crawl4ai is an optional fallback | ROW-CRAWL ("crawl4ai is the fallback"); ROW-SETUP ("Optional, and one crawler is enough") | verified in repo |
| Asked for something the crawled pages do not cover, the chat can look at the site's sitemap and propose pages; nothing is added until Add these pages is pressed | NOTES, New, "The chat can suggest more pages"; ROW-CHAT | verified in repo |
| A project made of crawled sites is a website project; answers say a price or version is as of the crawl and keep the site's own claims apart from what it documents | NOTES, New, "A Website kind"; ROW-KIND | verified in repo |
| The Quick Card, Interactive Guide and Animated Explainer are made for a site | NOTES, same item; ROW-KIND | verified in repo |
| The site's logo is the project's picture when the site offers a PNG, JPEG or WebP icon; an SVG-only site keeps the letter picture | NOTES, New and Known limits; ROW-ICON ("PNG, JPEG or WebP only", "an SVG icon is never taken or rasterized") | verified in repo |
| System, Light or Dark for the app | NOTES, New, "Light or dark"; ROW-LIGHT | verified in repo |
| Interactive pages: warm paper, a serif face and one visual idea per page | NOTES, New, "A new look for interactive pages"; ROW-LOOK | verified in repo |
| In the Share link dialog, Copy link now reads Copied, and the confirmation is no longer hidden behind the dialog | NOTES, Fixes | in the release's notes |
| 0.1.11 and later offer this update itself, signed in; 0.1.10 and earlier cannot find it | NOTES, Download; the 0.1.11 notes | in the release's notes |
| Windows and Linux come later | NOTES, Known limits | in the release's notes |
| The release is out on December 14, 2026 | the coordinator's brief for this post; not built when the post was written. Correct the date if the release slips | to confirm at release |
