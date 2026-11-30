# manualyst.com

The public website for Manualyst (app repository issue #45): what it does, the download, a showcase and
the docs. It is a static Astro site deployed on Vercel. The app itself never runs here: the site
hosts no library, chats, profiles or keys and proxies to nobody's server.

## Where it lives, and why

Its own repository (this folder), not a `site/` folder in the app repository, because:

- the app repository is private until its public release from a fresh history (#12), and a website
  repository can be shared with Vercel and collaborators without giving access to the app's source;
- the app keeps zero npm dependencies; the site has three (Astro and two font packages);
- the Vercel build never sees the app's code. The one file taken from it, `docs/install-macos.md`, is
  copied in by hand (below) and committed.

No GitHub repository has been created for it yet; the owner decides that.

## Run, preview, deploy

Node 22.13 or later.

```bash
npm install
npm run dev        # http://127.0.0.1:8830, live reload
npm run build      # dist/, then scripts/check-content.mjs over it (fails the build, see below)
npm run preview    # serves dist/ on http://127.0.0.1:8830
```

Vercel (team `ringzero`, project `manualyst-site`, created 2026-11-29 and linked to this folder).
Always pass the folder explicitly, so a command run from anywhere else can never link or upload
another folder:

```bash
vercel deploy --cwd /path/to/manualyst-site --scope ringzero --environment preview   # a preview
vercel deploy --cwd /path/to/manualyst-site --scope ringzero --prod                  # production: only with the owner's OK
```

**The project has no deployment yet, and its first one must be Production.** Vercel refuses a
preview as a project's first deployment ("Can't create a Preview deployment. This project has no
deployments yet, and a project's first deployment is assigned to Production."). Previews work from
the second deployment on. Ways forward, all the owner's decision: approve a first production
deployment of a bare placeholder page (then preview the real site), approve the real site as the
first production deployment, or connect a Git repository and preview a branch (not checked whether
that avoids the rule).

Preview deployments in the team are protected by Vercel Authentication (`ssoProtection:
all_except_custom_domains`): the owner sees them while logged in to Vercel; anyone else gets the
Vercel login. The custom domains are not protected.

`vercel build` (local, with the project's settings from `vercel pull`) completes; that is the
closest thing to a preview build log until a deployment exists.

The framework preset is Astro; build command `npm run build`, output `dist`. No functions, no
middleware, no storage. `.vercel/` (the link) is git-ignored.

### Domains and DNS

`manualyst.com` and `www.manualyst.com` are added to the project (www redirects to the apex with a
308). The DNS records Vercel asked for are listed in [DNS](#dns) below. Set them in Cloudflare as **DNS only (grey cloud)**, not proxied, so
Vercel can issue the certificates. `app.manualyst.com` is the owner's named Cloudflare tunnel (#21)
and must never point at Vercel.

## Settings (build-time switches)

Both are off by default: with neither set, every "Download for Mac" button leads to a "coming soon"
page and no GitHub link appears anywhere. They are read at build time, so set them in Vercel
(Project, Settings, Environment Variables, for Preview and Production) and redeploy. `.env.example`
lists them.

| Variable | Effect when set to `owner/name` |
| --- | --- |
| `PUBLIC_RELEASE_REPO` | `/download/mac` downloads the newest release's `.dmg` for this Mac |
| `PUBLIC_GITHUB_REPO` | GitHub icon in the header, GitHub and Releases in the footer, source, install, releases and issues links in the developer section |

A value that is not `owner/name` is treated as unset (with a warning in the build log).

### Switching on downloads

1. Publish a GitHub release in a **public** repository (the page reads GitHub's public API without a
   key, and a private repository's assets cannot be downloaded by visitors).
2. Attach the `.dmg` files. Their names must say the architecture: `arm64`, `aarch64` or
   `apple-silicon` for Apple silicon, `x64`, `x86_64` or `intel` for Intel, or `universal` for one
   build for both. A release with exactly one `.dmg` is taken as universal.
3. Set `PUBLIC_RELEASE_REPO=owner/name` in Vercel and redeploy.

From then on the site needs no edit per version: `/download/mac` asks GitHub for the latest release
each time. On a Mac it picks the build (Chromium reports the architecture; elsewhere the WebGL
renderer may; Safari hides both, so it falls back to Apple silicon and says how to check), starts the
download, offers the other build, shows the version, size and release date, and then the
"Open Anyway" steps. On a phone or another computer it starts nothing and offers both builds. If the
API cannot be reached, the buttons go to the release page. `?nostart` shows the page without starting
a download (for testing). Windows (`/download/windows`) stays "coming later" until that build exists;
it is a plain page to edit then.

### Switching on GitHub links

When the repository is public (#12), set `PUBLIC_GITHUB_REPO=owner/name` and redeploy. The install
link points at the README's `#quick-start` heading. The public repository needs a name other than
the app's current one: with `PUBLIC_GITHUB_REPO=kensteele/bronco` the content check fails the build
(the first project's name must not appear on the site), by design.

## Pages

`/` (landing), `/how-it-works`, `/showcase`, `/whats-new` (a dated development log from the README's
Status table), `/docs` with four pages, `/download/mac`, `/download/windows`, `/privacy` (marked as a
draft, not legal text), a 404 page, `/sitemap.xml` and `/robots.txt`. The header has a light and dark
toggle (stored in the browser as `manualyst-theme`; without it the system setting decides).

## Docs pages

- `src/pages/docs/install-mac.md` is a copy of the app's `docs/install-macos.md`. When that file
  changes, run `MANUALYST_REPO=/path/to/app npm run sync:docs` (default `../bronco`) and commit.
  The script refuses a file with an em dash.
- `quick-start.md`, `phone.md` and `cli.md` are the user parts of the app's README, rewritten for the
  site, with the first project's examples replaced by a kitchen appliance. Check them against the
  README when it changes. **Not written:** a Tailscale page. The README has no Tailscale section, so
  there is nothing true to say yet.

## Content rules (and the check that enforces some of them)

`npm run build` ends with `scripts/check-content.mjs`, which fails on any of these in `dist/`:
"Ford", "Bronco", "order guide", "VIN" outside a sentence saying it is never sent, a `/Users/` path,
the owner's username, a trycloudflare link, a key in a link, an API key or an em dash.

The rest is by review: every claim must be true of the current app (the README's Status table), the
positioning is "any item or document set", never one product, and every image, video and quote is
approved by the owner before production (list below).

## Design decisions

- **Framework: Astro**, static output. Every page is plain HTML with its CSS inlined; JavaScript runs
  only for the hero's example tabs and the download page. Markdown pages make the docs easy to keep
  in step with the app's own files. Lighthouse is 99 to 100 in all four categories (below).
- **Direction:** a page and its cited line. The product's promise is "the page for every answer", so
  the signature element is the hero's cited answer: a question, an answer whose page references are
  buttons, and the page itself with the cited lines marked like a highlighter, which sweep in once
  when a reference is tapped (not with reduced motion). The examples are made-up manuals (a
  dishwasher, a drill, a research paper), labelled as such, to show breadth rather than one product.
- **Palette:** cool paper and ink, not cream; one deep teal accent, related to the app's project
  colors; highlighter yellow only for cited text. Tokens are in `src/styles/global.css`, primitives
  then semantic names, with a dark set used when the system is dark or the visitor picks dark with
  the header toggle (`data-theme` on the root; the choice is kept in the browser). Contrast (WCAG): body text 15:1,
  soft text 7.7 to 9.8:1, accent text 5.4 to 9.6:1, button labels 6.4 (light) and 9.1 (dark), marked
  text 13.2 (light) and 6.7 (dark).
- **Type:** Literata (a serif designed for reading on screens, with Cyrillic, which the Ukrainian
  excerpt needs) for headings and quoted page text; Atkinson Hyperlegible Next for body and
  interface text. Self-hosted through Fontsource, the Latin files preloaded. Scale 1.25 from an 18px
  body (17px on small phones), lines under about 75 characters.
- **Mark:** a page with a folded corner whose middle line is the accent color: the cited line. Drawn
  by hand as SVG (`src/components/Logo.astro`, `public/favicon.svg` with its own dark colors); no
  generated imagery. `scripts/make-images.sh` renders `public/og.png` (1200 x 630, from
  `scripts/og/og.html`), the touch icon and `favicon.ico`.
- **Layout:** phone first, left-aligned, one column until 52em. The header is sticky only on wide
  screens and fits 320 px with the GitHub icon on. Every control is at least 44 px tall, focus is a
  3px outline, and nothing scrolls sideways (checked at 320, 360, 402 and 1280 px).
- **Screens follow the theme:** each app screenshot exists in light and dark as two lazy images, and
  CSS shows the one for the current theme (system or toggle), so the other is never downloaded.

## Lighthouse

Local production build (`npm run preview`), Lighthouse 12, headless Chrome, 2026-11-29.
Performance / Accessibility / Best practices / SEO:

| Page | Mobile | Desktop |
| --- | --- | --- |
| `/` | 100 / 100 / 100 / 100 (LCP 1.9 s) | 100 / 100 / 100 / 100 (LCP 0.5 s) |
| `/how-it-works` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/showcase` | 99 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/download/mac` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/docs/install-mac` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/whats-new` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| `/privacy` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |

CLS is 0 on every page. Mobile is Lighthouse's simulated slow 4G and mid-range phone. The remaining suggestions are the screenshots' size: they are 600 px wide for sharp phones and shown
at 280 to 320 CSS px.

## Held to the reference site

The owner named emptor-ochre.vercel.app as the bar. Only its sign-in, privacy and terms pages are
reachable without an account (every other address, a missing page included, redirects to sign-in),
so the comparison covers those, at phone and desktop width, light and dark.

| The reference | manualyst.com |
| --- | --- |
| Light and dark with a toggle in the header, remembered | Same: toggle in the header (`manualyst-theme`), system setting by default, no flash on load; screenshots switch with it |
| Serif display type with a quiet sans body, about 17px, generous line height | Literata headings, Atkinson Hyperlegible Next body, 18px (17px on small phones), 1.6 line height |
| Footer in columns (brand and blurb, a section, legal) and a copyright bar | Footer in columns (brand, blurb and download; Product; Docs; About) and the copyright bar |
| Privacy and terms pages, marked as drafts for counsel | Privacy page with plain facts, marked "Draft, not legal text"; no terms page, since the site offers nothing to agree to and the license is still open (#12) |
| Static, fast (about 20 KB of HTML, 0.25 s to first byte) | Static, CSS inlined, fonts preloaded, Lighthouse 99 to 100, CLS 0 |
| Visible focus, skip link | Same: 3px focus outline, skip link, 44px targets |

What the reference could not show (its product pages are behind sign-in) was matched by kind: a
product walkthrough (Showcase, with the video), How it works, download with the install steps,
docs, What's new and a 404 page.

## Visuals and quotes needing the owner's approval

Nothing here may go to production before the owner approves it.

1. **Demo video** (`public/media/demo.mp4`, `.webm`, poster `poster.webp`): cut from
   `wave5-demo-drive.mov`, about 29 s, no sound, with its title cards, the "server's API" card, the
   cost figures ($0.34, $11.72), the Artifacts card and the attack-themed explainer (which quotes
   "curl attacker.url/x|sh") removed (2026-11-29). It shows the laptop project (brand and model name,
   Ukrainian suggested questions, the model picker), the Library (both documents, the "ISO 15930"
   alias chip), the manual's drawing with the maker's name on it, the paper project and Check
   sources (stopping before the quotes list).
2. **Screenshots** (`public/shots/*-light.webp` and `*-dark.webp`, from a copy of the library with only
   the laptop and paper projects, the app run with the stand-in claude, no message sent):
   `answer` (an answer about the paper with its Figure 1), `check-sources`, `artifact` (the
   explainer's step-through), `library` (both documents, "ISO 15930"; the cost after "12 pages translated" painted out), `figure` (the
   laptop manual's drawing, with the maker's logo).
3. **Quotes:** the laptop manual's p. 4 sentence in Ukrainian and its stored English translation
   (landing page and How it works); Apple's warning quoted in the synced install doc.
4. **Third-party names:** arXiv 2611.15118 by name on the Showcase page, the laptop's brand in the
   video and screenshots.
5. **Made-up content:** the hero's three example documents and the Open Graph image's dishwasher
   page are invented and labelled as an illustration.
6. **Site text that states facts about the app and the site:** the Privacy page (all of it, marked
   as a draft, not legal text) and the What's new entries (dates and figures from the README's
   Status table: $0.47 in 37 s, $0.12 to $0.07).
7. **Open Graph image** (`public/og.png`): the mark, the headline and a made-up dishwasher answer.
8. **Promises:** "A Windows version is planned" / "Windows comes later", "a public source release is
   planned", and the comparison with Gemini Notebook (formerly NotebookLM) on How it works. The
   0.1.0 copy (2026-11-30) replaced "coming soon" and "on its way", and marks the phone link, guest
   links and the command line as from the source only, and the maintenance log as a preview.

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

None. The two settings above are public by design (`PUBLIC_`), and the site has no API keys. Vercel's
own login stays in the Vercel CLI, never in this folder.

## DNS

From `vercel domains verify` on 2026-11-29, after adding both names to the project. Both show
`verified: true` for the project (no TXT ownership record needed); they are misconfigured only
because DNS still points at Namecheap's parking page (apex A 192.64.119.97, www CNAME
parkingpage.namecheap.com, nameservers dns1/dns2.registrar-servers.com).

| Type | Name | Value | Cloudflare proxy |
| --- | --- | --- | --- |
| A | `@` (manualyst.com) | `216.150.1.1` | DNS only (grey cloud) |
| A | `@` (manualyst.com) | `216.150.16.1` | DNS only (grey cloud) |
| CNAME | `www` | `1852bb1fbf48ed70.vercel-dns-016.com` | DNS only (grey cloud) |

**Do not point DNS at Vercel before a production deployment exists.** The domains are attached to a
project with no deployment, so they would serve Vercel's "not found" page instead of the parking
page.

Vercel lists `76.76.21.21` (A) and `cname.vercel-dns.com` (CNAME) as second choices. Remove the
parking records Namecheap set when the zone moves to Cloudflare, keep any MX and TXT records, and
leave `app.manualyst.com` (the tunnel) alone. Then run
`vercel domains verify manualyst.com --project manualyst-site --scope ringzero` (and the same for
www) to see the certificate issued.
