# manualyst-api: the Worker behind api.manualyst.com

One Cloudflare Worker for Manualyst's private artifact links: sign-in with an emailed code (through
Supabase Auth), accounts with an approval list, and encrypted shares stored in R2. It serves JSON,
ciphertext and release files only, never HTML. The key of a share lives only in the link's fragment, so
this service never sees a key or a page. The same Worker is how Manualyst itself is downloaded: it hands
out ten-minute links to the release files in a second, private bucket, to a signed-in account (#192) and,
by routes of their own, to anyone without one.

The contract it implements is kensteele/manualyst#190 (the approved comment) and the shared fixture
`test/fixtures/share-contract-v1.json`, the same bytes in the app and in the site's viewer tests. A test
pins its sha256; change it only through the coordinator. Downloads have a fixture of their own,
`test/fixtures/download-contract-v1.json` (#192), byte-identical in the app and the site and pinned the
same way; the share fixture was not edited for them. Downloads without an account have
`test/fixtures/download-contract-v2.json`, kept the same way: it adds to the first, which no change here
may edit, because installed copies from 0.1.11 to 0.1.15 update by it. It also says what a client does with an
answer it does not know (its `choices`), and names one field the Worker does not send yet, `minMacos`
(`notSentToday`): copies of 0.1.16 cannot be taught either later.

It lives in the site's repository but is not part of the site: Vercel never uploads `workers/`
(`.vercelignore`), and it is deployed by hand with wrangler. Nothing in the tests or in CI reaches
Cloudflare, Supabase or Turnstile.

## Status

| What | State |
| --- | --- |
| Sign-in: `POST /v1/auth/code`, `/verify`, `/refresh`, `/logout` | Built, tested against stand-ins. Needs the live checks below. |
| Accounts: `GET` and `DELETE /v1/account`, statuses, `SHARE_MODE`, quotas with per-account overrides | Built, tested. |
| Shares: create, read, revoke, list; expiry; one-view shares; the hourly sweep | Built, tested on local D1 and R2 (Miniflare). |
| Reports: `POST /v1/reports` | Built, tested. Mailing the owner is later. |
| Admin script: accounts, approve, suspend, unsuspend, ban, unban, delete, quota, reports, takedown, downloads, stats, activity | Built, tested with `--local`; never run with `--remote` yet. |
| The sign-in code email (#200): `emails/code.html`, the logo, `npm run email:push` with `--check` and `--dry-run` | Built, tested against a stand-in for Supabase's API. Not pushed yet: the live templates are still the four-line ones. Live checks 21 and 22. BIMI, the DMARC policy and a mark certificate are left for later (Emails, below). |
| Account notices (#201): one email through Resend when `approve`, `suspend`, `unsuspend`, `ban` or `delete` really changes an account; a reply goes to `support@manualyst.com` unless `NOTICE_REPLY_TO` says otherwise | Built, tested against a stand-in for Resend. Never sent for real. Live check 23. |
| Downloads (#192): `GET /v1/releases/latest`, `/v1/releases/:version/feed/:arch` (signed in, any status but banned) and `/v1/dl/:version/:file` (a ten-minute signed link, streamed from the private bucket, with ranges); one count per link; migration `0003` | Built, tested on local D1 and R2 (Miniflare) against `download-contract-v1.json`. Not live: the bucket `manualyst-releases`, the secret `DOWNLOAD_SIGNING_KEY` and migration `0003` are the coordinator's to create and apply ("Setting up downloads", below). Live checks 24 to 33. |
| Downloads and updates without an account: `GET /v1/public/releases/latest`, `GET` and `HEAD /v1/public/download/:arch`, `GET /v1/public/releases/:version/feed/:arch`, and `/v1/dl` for the links they make; 60 links an hour per network address, under a keyed hash that changes daily; counted apart from an account's downloads; migration `0005` | Built, not yet live-checked: from 0.1.16 the update check and Download and Install ask the service's public routes with no token; 0.1.11 to 0.1.15 keep the signed-in routes. Here: tested on local D1 and R2 (Miniflare) against `download-contract-v2.json`, and the signed-in routes' tests pass unedited. Not live: migration `0005`, the secrets `PUBLIC_DOWNLOAD_SIGNING_KEY` and `IP_LIMIT_KEY`, and the deploy are the coordinator's, in that order ("Setting up downloads without an account", below). Live checks 47 and 48. |
| Release script (#192): `npm run release -- publish`, `verify`, `latest`, `list` | Built, tested against a stand-in for wrangler and with `--local`; never run with `--remote`. `list` shows only the latest release (wrangler cannot list a bucket). Live checks 32 and 33. |
| The owner's stats (#203): a row per successful sign-in (account, time, client) and each download's client; both kept 12 months; `npm run admin -- stats` and `activity <email>`; `GET /v1/admin/stats` and `/v1/admin/activity?email=` for the addresses in `ADMIN_EMAILS`; migration `0004` | Built, tested on local D1 (Miniflare) and through wrangler's local D1. Not live: migration `0004` and the real `ADMIN_EMAILS` are the coordinator's to apply and set ("Setting up the stats", below). Live checks 34 to 38. |
| The accounts list on the owner's page (#208): `GET /v1/admin/accounts`, and `POST /v1/admin/accounts/:id/approve`, `/suspend` and `/unsuspend` for an admin whose emailed code is at most ten minutes old; the admin script's rules, SQL and notice; no migration. After its security review: a token with a phone changes nothing, the admin script says a change was made only when its own statement made it, and a changed address never undoes a pause or a ban (#213) | Built, tested on local D1 (Miniflare) against stand-ins for Supabase and Resend. Not live: the secret `RESEND_API_KEY` is the coordinator's to set ("Setting up the accounts list", below). Live checks 39 to 46. |
| Deployed | No. Nothing has been created in Cloudflare or Supabase. |

## Layout

| Path | What |
| --- | --- |
| `wrangler.jsonc` | The Worker's name, custom domain, bindings, vars and Cron Trigger. No secrets. |
| `src/index.mjs` | Routing, the Origin check, CORS, the common headers, errors. |
| `src/jwt.mjs` | The access token check: ES256 against the cached JWKS, with WebCrypto (no JWT library). |
| `src/supabase.mjs`, `src/turnstile.mjs`, `src/notice-mail.mjs` | The only calls out: Supabase Auth's REST endpoints, Turnstile siteverify, and the one request to Resend for an account notice (the admin script makes the same one). |
| `src/accounts.mjs`, `src/shares.mjs`, `src/sweep.mjs`, `src/limits.mjs` | Accounts and quotas, shares, the hourly sweep, the D1 limit counters (and the keyed hash of a network address). |
| `src/releases.mjs` | Downloads: the two signed-in release routes (#192), the three without an account, the file for either kind of signed link, the checks on what the releases bucket holds, the count. |
| `src/stats.mjs` | The owner's stats (#203): what a sign-in and a download keep, which client each came from, downloads with an account and without, the 12-month sweep, and the two reads the admin routes and the admin script share. |
| `src/admin.mjs` | Who is an admin, and the two admin routes that answer the stats. |
| `src/admin-accounts.mjs` | The accounts list and the three admin routes that change an account (#208). |
| `src/status.mjs` | Approve, suspend, unsuspend: which status each starts from, and its SQL. The admin routes and the admin script both use it. |
| `src/throwaway.mjs`, `src/throwaway-domains.mjs` | The disposable-domain check and its generated list. |
| `src/log.mjs` | The only file that logs. |
| `migrations/` | D1's schema. |
| `scripts/admin.mjs`, `scripts/admin-core.mjs` | The owner's admin commands. |
| `scripts/release.mjs`, `scripts/release-core.mjs` | The owner's release commands: upload a release to the private bucket, verify it, roll back. |
| `emails/code.html` | The sign-in code email as Supabase sends it: one file for both of its sign-in templates. |
| `emails/notices.mjs` | The account notices: their words, their HTML (the shell of `code.html`) and their plain text. The script reads `code.html` from the disk; the Worker has it in its bundle. |
| `scripts/email-push.mjs` | Puts `emails/code.html` into the Supabase project, or checks that it is there. |
| `data/` | The pinned disposable-domain list, its upstream commit and licence. |
| `test/` | Tests in workerd (Miniflare); `test/node/` runs in Node. |

## Commands

```bash
npm ci                  # the three exact dev dependencies: wrangler, vitest, Cloudflare's vitest plugin
npm test                # every test, hermetic (about 15 s)
npm run check:bundle    # wrangler deploy --dry-run: bundles as a deploy would, uploads nothing, needs no login
npm run dev             # wrangler dev, local D1 and R2 (needs a .dev.vars, below)
npm run admin -- help   # the admin script
npm run release -- help # the release script (Releases, below)
npm run email:push -- --dry-run   # the sign-in email: what a push would send (Emails, below)
```

Node 22.13 or later.

## Settings

Vars, in `wrangler.jsonc` (public, changed by editing the file and deploying):

| Var | Value | Meaning |
| --- | --- | --- |
| `SHARE_MODE` | `approved-only` (the start) or `open` | Who may share: approved accounts only, or any confirmed address. Opening up is the owner's decision. |
| `APP_CODE_REQUESTS` | `on` (default) or `off` | `on`: the app and the command line may ask for a sign-in code without a Turnstile token, under the limits. `off`: every code request needs a token, which sends them to the browser step on manualyst.com/signin. |
| `TURNSTILE_HOSTNAMES` | `manualyst.com,www.manualyst.com` | The host names a Turnstile token may come from. |
| `ADMIN_EMAILS` | `owner@example.com` (a placeholder: nobody) | Who may call the admin routes (#203, #208): addresses, comma separated. The real address goes in `wrangler.deploy.jsonc`. Unset, empty or not an address: nobody is an admin. |
| `SUPABASE_URL` | `https://<project>.supabase.co` | The Supabase project, filled in at setup. The token's `iss` and the JWKS come from it. |
| `SUPABASE_PUBLISHABLE_KEY` | `<supabase publishable key>` | Public by design; filled in at setup. |

Secrets, never in the repository, set with `wrangler secret put` (it asks for the value; nothing goes on
the command line):

| Secret | Used for |
| --- | --- |
| `SUPABASE_SECRET_KEY` | Asking Supabase to send a code (this key is what passes Supabase's own CAPTCHA check), and deleting a user. |
| `TURNSTILE_SECRET` | Turnstile siteverify. |
| `DOWNLOAD_SIGNING_KEY` | The HMAC key of the signed download links (#192): 32 random bytes as base64url, 43 characters, made at setup and piped to `wrangler secret put`, so it is never on a command line, in a file or on the screen ("Setting up downloads"). Without it the two signed-in release routes and their links answer 500. Changing it ends every outstanding link of an account at once (none lives longer than 10 minutes anyway). |
| `PUBLIC_DOWNLOAD_SIGNING_KEY` | The HMAC key of the links made without an account, in the same form and made the same way ("Setting up downloads without an account"). Without it the public routes answer 500; `/v1/public/releases/latest` makes no link, reads neither of these two secrets and still answers. Changing it ends every such link at once. |
| `IP_LIMIT_KEY` | The key of the hash a network address is counted under when a link is made without an account, in the same form. Without it the public routes answer 500 in the same way, never a link that was not counted; a link already made still opens. Changing it starts every count again. |
| `RESEND_API_KEY` | The notice that approving, pausing or resuming an account on the owner's page sends (#208). Missing, or not something a header can carry: those three routes answer 503 `mail_not_set` and change nothing; everything else works. The notice's Reply-To is always `support@manualyst.com` here. |

The two scripts that send or set email read their own settings from the environment of the terminal
that runs them. None is a Worker var, none is ever an argument, and each secret is cut out of anything the
scripts print (the Worker's own `RESEND_API_KEY`, above, is set apart from the terminal's):

| Variable | Read by | Meaning |
| --- | --- | --- |
| `RESEND_API_KEY` | `npm run admin` | Resend's API key, for the account notices. Missing: a command that would send a notice stops before changing anything (a ban goes through and says the notice was not sent). |
| `NOTICE_REPLY_TO` | `npm run admin` | Optional. Unset: a notice's Reply-To is `support@manualyst.com`, the support mailbox. Set to an address: that address instead. Set and empty (`NOTICE_REPLY_TO= npm run admin -- ...`): no Reply-To, and the notice says replies are not read. Anything else is refused before a change. |
| `SUPABASE_ACCESS_TOKEN` | `npm run email:push` | A Supabase access token (the dashboard's Account, Access Tokens), for `--check` and a push. `--dry-run` needs none. |

For `npm run dev` only, a `.dev.vars` file (ignored by git) holds stand-in values for the two secrets
(`SUPABASE_SECRET_KEY="dev-stand-in"` and the same for `TURNSTILE_SECRET`), and the local database needs
its tables once: `npx wrangler d1 migrations apply manualyst-api --local`. Checked on 2026-12-10: the
dev server answers gone, forbidden for `Origin: null` and unauthorized as the tests expect. Sign-in
cannot work locally (the Supabase URL is a placeholder), and the Cron Trigger does not fire by itself.

## What it enforces

- **Origins.** `Access-Control-Allow-Origin` is exactly `https://manualyst.com` or
  `https://www.manualyst.com`, and only for those. Any other `Origin`, `null` included (what a sandboxed
  shared page sends), is refused with 403 `forbidden` before anything else. The app sends no `Origin`.
- **Every answer** carries `Cache-Control: no-store`, `Referrer-Policy: no-referrer`,
  `X-Robots-Tag: noindex, nofollow, noarchive` and `X-Content-Type-Options: nosniff`, errors and
  preflights included.
- **Tokens.** ES256 only; the key by `kid` from the project's JWKS (cached 10 minutes; an unknown `kid`
  refetches it at most once a minute); `iss`, `aud`, `role`, `exp` (30 s leeway), `iat`, a lifetime
  (`exp` minus `iat`) of no more than an hour, not anonymous,
  `sub` and `email` present, and the address confirmed. Confirmed means the token's `amr` holds `otp`
  (`CONFIRMING_METHODS` in `src/jwt.mjs`, the one place that decides it). `user_metadata.email_verified`
  is not trusted: a signed-in person can rewrite their own `user_metadata` at Supabase.
- **The account's status is read from D1 on every request**, so a suspension or a ban holds at once.
- **Limits** are exact counters in D1 (`src/limits.mjs`), keyed by a SHA-256 of what is counted, never
  the address or the IP itself. Per hour: 3 codes per address and 10 per IP; 10 wrong codes per
  address (only a code Supabase refused counts in the end; the slot is taken before Supabase is asked,
  so a parallel burst cannot pass the cap. Ten wrong codes from anyone do still lock that address's
  sign-in for the hour: that is the price of capping guesses at all) and 20
  code checks per IP; 60 refreshes per IP; 5 reports per IP. Per minute: 10 uploads per account.
  "Per IP" means the address for IPv4 and its /64 for IPv6, where one customer holds the whole /64.
  The 60 links an hour made without an account are per IP too, under a keyed hash in place of the plain
  one ("Downloads without an account", below).
- **A ban or a suspension outlives the account.** The SHA-256 of the address is kept with its status
  (never the address): an account made for it later starts banned or suspended, so deleting the
  account and signing up again lifts nothing, and no code is sent to a banned address. A ban is never
  weakened to a suspension. The admin script's `unban` and `unsuspend` forget the hash.
- **A changed address never undoes a pause or a ban (#213).** When a token names another address than the
  account's row, one statement stores the address and, only if that address is held, its status, and the
  request goes on with the row as it then is. A pause, a ban or an approval that lands while the request
  runs stays, and holds for that same request.
- **A deleted account stays deleted.** Its id is kept for two hours, and no access token is accepted
  whose lifetime is over an hour, so a token issued before the delete cannot make the row again.
  Deleting revokes the shares first, then the Supabase user, then the row (revoking again, for a
  share made meanwhile), then the bytes: wherever it fails, the hourly sweep finishes. A share whose
  account is gone answers gone.
- **A cross-site read is refused.** `GET /v1/shares/:id` with `Sec-Fetch-Site: cross-site` answers 403:
  a sandboxed shared page cannot read the API's answers, but its no-cors fetch would otherwise still be
  served and use up a one-view share. The viewer is same-site and the app sends no such header.
- **Quotas**, each with a per-account override: 3 MiB a share, 100 shares a UTC day, 500 MB of live
  shares, and "never" only with `canKeep`. The quota check and the insert are one SQL statement.
- **One-view shares** are marked read by `UPDATE ... WHERE burned_at IS NULL ... RETURNING`, so of two
  parallel reads one gets the page; the bytes are deleted after the answer.
- **Gone.** Missing, expired, revoked, read once and a banned or deleted account's share all answer the same
  `404 {"error":"gone"}`.
- **Expiry.** The Cron Trigger (`0 * * * *`) deletes the bytes of every share that no longer opens. The
  bucket's 31-day lifecycle rule on `exp/` is a backstop; "never" shares live under `keep/`.
- **Throwaway addresses** are refused when a code is asked for, and again when an account row is first
  made.
- **Downloads with an account (#192).** Any account with a confirmed email: pending, approved and suspended
  ones all get `/v1/releases/latest` and a feed, and only a banned one is refused (403 `banned`,
  "This account cannot download Manualyst."). The two share one limit, 60 calls an hour per account.
  A file's link is
  `https://api.manualyst.com/v1/dl/<version>/<file>?e=<unix seconds>&a=<account key>&s=<sig>`, where
  `sig` is base64url of HMAC-SHA256 over `<version>/<file>/<e>/<a>` with the 32 bytes
  `DOWNLOAD_SIGNING_KEY` decodes to, `e` is ten minutes ahead and `a` is the account's opaque
  `download_key`, never its email. `/v1/dl` takes no Bearer (an updater and a browser's navigation
  carry none) and checks in this order: the shapes (the file must be one of the release's four, with
  the path's version; exactly `e`, `a`, `s` in that order), the signature (WebCrypto's `verify`, and
  only the spelling that was minted), the time (passes while now is at or before `e`, no leeway,
  checked when the request starts, so a long transfer finishes), and only then D1 (no such account,
  or a banned one) and R2. Every refusal a link can cause is the same 403 `forbidden`; a well-signed
  link for a file the bucket does not hold is 404 `gone`. A test takes D1 and R2 away and still gets
  403 for a bad link.
- **Downloads without an account.** Three routes read no `Authorization` and know no account:

  | Route | Answer | Limit |
  | --- | --- | --- |
  | `GET /v1/public/releases/latest` | 200 with `{version, date, notes, files: [{name, size, sha256}]}`, and no link | None |
  | `GET` or `HEAD /v1/public/download/:arch` (`arm64`, `x64`) | 302 to the newest release's .dmg for that chip, as a signed link | 60 an hour per network address |
  | `GET /v1/public/releases/:version/feed/:arch` | 200 with the stored feed, its zip's address replaced by a signed link; 404 `gone` for a version newer than `latest.json`'s | The same 60, one count for both |

  - **Their links** are `/v1/dl/<version>/<file>?e=<unix seconds>&n=<link id>&s=<sig>`: ten minutes too, `n`
    is 16 random bytes made for that link alone, and `sig` is over `public/<version>/<file>/<e>/<n>` under
    `PUBLIC_DOWNLOAD_SIGNING_KEY`. `/v1/dl` tells the kinds apart by `a` or `n`, makes the same checks in the
    same order, refuses with the same 403, and looks up no account for an `n`. A link of one kind never
    passes as the other, even should both secrets hold one value.
  - **Asking for the newest release is not limited**, and reads no D1 and no secret: every copy from 0.1.16 on is
    to ask once a day, many of them from one office's address, and the service keeps nothing of it.
  - **Making a link is limited**, a `HEAD` and a 404 included, before anything of the bucket is read; an arch or
    a version of the wrong shape is 400 first and uses none of the count. A request with no address from
    Cloudflare is limited as one address, never let through.
  - **The feed stops at the newest release.** A version newer than the one `latest.json` names is 404 `gone`,
    whether or not the bucket holds it, so a release that is still being uploaded, or one that was withdrawn, is
    not open to whoever guesses its number. With no `latest.json` every feed is 404 here. The signed-in feed
    has no such rule ("Releases", below).
  - **What the limit keeps** is an HMAC of the address (or its /64) under a key made from `IP_LIMIT_KEY` and the
    UTC date, so nobody without the secret can try addresses against a stored value, and one day's values match
    nothing of the next. The price: a count starts again at 00:00 UTC. The rows go with the other counters,
    within about two hours. The older limits keep their plain hash.
  - **A ban does not stop a download here**: there is no account to ban. It still ends sharing, sign-in codes and
    the signed-in routes.
  - **These are names that installed copies depend on.** From the day 0.1.16 is published its copies have no
    other way to update, so the routes, their answers and the links' shape stay.
- **The file is streamed** from the bucket binding, never buffered, as an attachment with
  `Content-Length`, `ETag` and `Accept-Ranges: bytes`. One range is served as 206 with `Content-Range`;
  a range that cannot be served (past the end, several at once) gets the whole file as 200. R2 does not
  read `If-Range` (measured in Miniflare), so the Worker does: a resume that names another ETag gets
  the whole file. For the other conditions (`If-None-Match`, `If-Match` and the two dates) R2 withholds the bytes
  and the Worker says which answer it is, 304 or 412, with no body and no count. `HEAD` answers a
  file's headers alone, under the same checks.
- **What the releases bucket holds is checked on every read.** `latest.json` names a version,
  `releases/<version>/release.json` describes its files (names of the release's own pattern, 64-hex
  sha256, a positive size, notes of at most 1500 characters), and a stored feed must name exactly its
  zip's canonical address, once. Anything else is 500 `server_error` with our own log line; no
  `latest.json` is 404 `gone`. A feed is answered as the stored text with that one address replaced
  by the signed one, every other byte as the app's build wrote it.
- **One download is one signed link fetched at least once.** The count is a row in `downloads` with
  the link's expiry, unique per (account, version, file, expiry), written after the answer: a retry, a
  resume or ranges in parallel count once, asking for links counts nothing, and the rows go with the
  account when it is deleted. A link made without an account is counted in `public_downloads`: the version,
  the file, the time, the link's expiry and its random id (unique together, but for the time), and the
  client. The row holds no account, no address and no hash of one, so the numbers never say how many people they
  are. Beside it the limit keeps a keyed hash of the caller's address for about two hours, and for that long the
  times of the two could be matched; its key changes every day, and only the service's secret could turn it into
  an address.
  Update checks are not counted at all. A count that fails is logged and the file is served.

- **The owner's stats (#203).** Each successful `/v1/auth/verify` writes one row: the account, the
  time and the client. The client is `site` when the request carries the site's Origin (a browser
  cannot forge it, so it wins over the body), `app` when the body says `"client": "app"`, and `other`
  for anything else; an unknown value never refuses a sign-in. A refresh, a wrong code and a banned
  account write none. A download's row keeps its client too, read from the link's first request:
  `site` when the browser marks it same-site or its referrer is the site's origin (the download page
  sent the tab), `app` for a `.zip` fetched with no `Sec-Fetch-Site` header (the updater and its feed),
  `other` otherwise. Neither row has a column for an IP address or a user agent, and neither is read
  from the request for it. Both are written after the answer; a count that fails is logged
  (`signin.count`, `download.count`) and the sign-in or the file is unaffected.
- **Twelve months.** The hourly sweep deletes sign-in and download rows of both kinds that are 365 days old
  (`KEEP_SECONDS` in `src/stats.mjs`), and the sign-in rows of an account that is banned or gone. It
  is work of its own in the Cron Trigger (its own `waitUntil`, logged as `sweep.stats` when it fails):
  the shares' expiry never waits on it, and a throw from R2 or D1 in the shares' sweep cannot keep old
  rows. Each of the three tables is swept on its own, so a fault in one does not keep the others' old rows. An
  account's delete removes its rows of both kinds, and the admin script's `ban` removes its sign-in rows.
- **The admin routes.** `GET /v1/admin/stats` and `GET /v1/admin/activity?email=` answer the same data
  as the admin script's `stats` and `activity` (one module reads both). In the stats `downloads` are the
  accounts' own, as before, and `publicDownloads` beside them are those without an account; one address's
  activity has only its own. An admin is a signed-in
  caller whose token's confirmed address is in `ADMIN_EMAILS` **and** whose account row is
  `approved`, read from D1 on the request. Everyone else gets 403 `forbidden`, the same answer as any
  other refusal, before the query is read, so a non-admin never learns whether a request was well
  formed. All the admin routes share a limit of 120 calls an hour per admin account, counted only for an
  admin. Like every answer they are `no-store`, with CORS for the site's origins alone.
- **The accounts list (#208).** `GET /v1/admin/accounts` answers
  `{ accounts: [{ id, email, status, createdAt, lastSignin, downloads, liveLinks, change }], more }`: the
  accounts waiting for approval first, then the newest, at most 200 (`more` says that there are others,
  which the admin script shows). `lastSignin` is null when none is kept; `downloads` counts the 12 months
  kept; `change` is the one change the account can have, or null. It is one SQL statement whatever the number.
- **Changing an account (#208).** `POST /v1/admin/accounts/<id>/approve`, `/suspend` and `/unsuspend`,
  with no body, are the only admin routes that change anything.
  - **The rules and the SQL are the admin script's**, in `src/status.mjs` for both: `approve` starts from
    pending, `suspend` from approved and `unsuspend` from suspended, and nothing else. A banned account has
    none of them. A suspension holds the address, and lifting it lets go.
  - **A fresh code.** The newest `otp` entry of the token's `amr` must be at most ten minutes old
    (`freshCode` in `src/jwt.mjs`), or the answer is 403 `code_too_old`, with nothing changed. Supabase stamps
    that entry at the sign-in and a refresh copies it, so a session kept alive in a browser, or taken
    from one, can read these routes and change nothing without a new code from the mailbox. An entry with no
    time, with a time that is not a whole number, or with one more than 30 seconds later than the Worker's
    clock (the leeway `iat` has) is not fresh.
    (From Supabase Auth's source: a checked code writes the `otp` entry's time through `IssueRefreshToken`;
    `RefreshTokenGrant` only reads the stored entries. Live check 39 is the proof.)
  - **A token with a phone is never fresh.** Every kind of code Supabase checks is stamped `otp`, a phone's
    too, so whoever holds a copied session could add a phone of their own and get a new entry without the
    mailbox. Turning phone sign-in off does not close that way: by Supabase's source the switch is read when a
    sign-in code is asked for and at a password sign-in, not when a signed-in user adds a phone. What closes
    it is this check, and that the project can send no text message (Setting up the accounts list, below). A
    phone on the owner's own user would stop every change from the page until it is taken off at Supabase;
    the admin script still works.
  - **How long the codes last.** With 3 codes an hour per address, one sign-in and two new codes give about
    30 minutes of changes in an hour, and anyone who knows the owner's address can use the three up. The
    admin script needs no code.
  - **A copied access token works until it expires**, at most an hour, also after a sign-out: the Worker
    checks its signature and the account's row, not the session at Supabase. So a copy still reads the list
    and the stats after the owner has signed out, and changes an account while its code is at most ten
    minutes old. Accepted for approve, pause and resume; look at it again before ban and delete come to the page.
  - **Conditional.** Each statement asks for the id, the address and the status the change was decided
    on, in one transaction. When a second tab, the script or the person got there first, nothing is changed
    or sent and the answer is `changed: false` with the account as it is now. So is a repeat.
  - **The owner's own account** and every address in `ADMIN_EMAILS` cannot be paused: 403
    `protected_account`.
  - **The notice** is the script's (Account notices, below), built before the change and sent after it. The
    answer's `notice` is `sent`; `failed` when the mail service refused it or could not be reached;
    `unknown` when it did not answer within 30 seconds. The change stands in each case, and a failed one
    is a log line (`admin.notice`) with the HTTP status, never the address. Closing the page does not stop it.
    When D1 makes the change and its answer is lost, the Worker answers 500 and sends nothing: the page then
    says that the change may be made and its email not sent, and names the admin script's `notice` command.
  - **The answer** is `{ changed, notice, account }`. The other refusals are 400 `bad_request` (an id or a
    word that is none, or a query), 404 `gone` (no such account) and 429 `rate_limited`. The codes
    `code_too_old`, `protected_account` and `mail_not_set` are in a table of their own (`ADMIN_ERRORS` in
    `src/errors.mjs`): the contract's is pinned to the shared fixture.
  - **Nothing new is kept**: no table, no column, and no log line for a change that worked.

## Logs

`src/log.mjs` is the only file that logs (a test checks it). A line is one JSON object built from a fixed
list of fields: an event name, a share id cut to its first 6 characters, a size, a count. No token, email,
body or IP can be passed to it, and an error is logged by where it happened and its class, never its
message. Workers Logs' automatic invocation logs record each request's URL, and a share's URL holds its
id and a download's URL its signature, so `observability.logs.invocation_logs` is `false` in
`wrangler.jsonc`; traces record the same URLs and are off too. A served release file is one line with
its version and its name: never the account's key, the link's id, the signature or the link. Making a link
logs nothing, and no line holds an address or its hash.

That is what the Worker writes. Cloudflare adds the request's method and URL to each line, and masks what looks
like an id or a token in the URL by a rule of thumb (21 characters or more with two capitals, two small letters and
two digits), so a share's id or a download link's `n` is sometimes there whole. `GET /v1/admin/activity?email=` has an
address in its URL, which a line gets when that request fails. Lines are kept for seven days. Privacy says so.

## The admin script

```bash
npm run admin -- accounts pending          # the approval list
npm run admin -- approve person@example.com
npm run admin -- suspend person@example.com
npm run admin -- unsuspend person@example.com
npm run admin -- ban person@example.com --yes       # its shares are deleted at once; the address stays banned
npm run admin -- unban person@example.com           # forget the ban; its account goes back to pending
npm run admin -- delete person@example.com --yes    # the account, its shares, its Supabase user
npm run admin -- quota person@example.com --shares-per-day 500 --can-keep yes
npm run admin -- reports
npm run admin -- takedown <share id> --yes
npm run admin -- downloads                          # the counts per version, with an account and without, and per account
npm run admin -- downloads person@example.com       # one address's downloads, by file
npm run admin -- stats                              # the totals (#203): accounts, the last 30 days, per version
npm run admin -- activity person@example.com        # one address's sign-ins and downloads, with times
npm run admin -- notice banned person@example.com --yes   # send one notice by hand; changes no account
```

- It reaches D1 and R2 through the project's own wrangler (`d1 execute --remote`,
  `r2 object delete --remote`), started with an argv array, never a shell. Wrangler reads
  `CLOUDFLARE_API_TOKEN` from the environment by itself; the script never puts it on a command line and
  cuts it out of anything it prints.
- `approve` works on an account that exists: the person signs in once, then the owner approves. The
  owner's own address is approved the same way, first.
- `ban`, `delete` and `takedown` do nothing without `--yes` (exit 3).
- `approve`, `suspend`, `unsuspend`, `ban` and `delete` email the person a notice when the status
  really changes, so they need `RESEND_API_KEY` in the environment, or `--no-email` (Account notices,
  below).
- `suspend` is for an approved account only (`unsuspend` puts it back to approved, so suspending a
  pending one would approve it by the back door: approve it first, then suspend). `suspend` and `ban`
  hold the address too, so they survive the account being deleted; `unsuspend` and `unban` lift that,
  also when no account is left. `unban` puts a banned account back to pending, says so plainly when the
  address was not banned, and never changes an account with another status. `approve` refuses a
  suspended account and points to `unsuspend`: that is the one way out of a suspension, because it also
  forgets the suspension held for the address (an `approve` would leave it to come back after a delete).
- `approve`, `suspend` and `unsuspend` follow the rules of the owner's page and run the same SQL
  (`src/status.mjs`, #208), which changes an account only while it still has the status the command read.
  That change itself answers with the row it changed (`RETURNING id`), and nothing is read afterwards:
  - a row: the command made the change, says so and sends the notice;
  - no row: the page made the same change or another one first, or the account is gone. It says that nothing
    was changed here, exits 1 and sends no notice, so nobody gets a second one;
  - no answer, or one that cannot be read: the change may have been made. It says so, sends no notice, exits
    4, and names what to do: look with `accounts`, then run it again or send the notice with `notice`.

  wrangler 4.173.1 prints the same form locally and with `--remote`, read in its source: a list with one
  `{ results, success, meta }` per statement. With `--remote` it passes on D1's own answer (live check 44).
- `approve` of an approved account runs nothing, says that nothing was changed, and names the `notice`
  command in case one is still owed.
- `ban` and `unban` are for the address: they act on every account that holds it, work for an address
  with no account yet, and take no `--id`.
- If two accounts hold one address, `approve`, `suspend`, `unsuspend`, `delete` and `quota` list them
  and take `--id <account id>`.
- A share id or an address that starts with `--` is still taken as the id or the address, and `--` ends
  the options.
- `quota --max-share-bytes` cannot pass 3 MiB; the Worker holds every account to that cap as well.
- `delete` also deletes the Supabase user, so it needs `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the
  environment. Without them it stops before changing anything. The account's download counts go with
  it, as they do when a person deletes their own account.
- `downloads` only reads. One download is one signed link that was fetched at least once, so a number
  here is people's downloads, not requests. A deleted account's downloads are no longer counted. A version's
  line says how many more there were without an account, and so does the last line; with an address, only
  that account's downloads are there.
- `stats` and `activity <email>` (#203) only read, with `--local` or `--remote` like the rest. `stats`
  prints the accounts by status, one line per UTC day for the last 30 days (sign-ups, sign-ins,
  downloads with an account and without; newest first), those 30 days summed with their clients, and
  downloads per version, with an account and without, over every row still kept. `activity`
  prints each sign-in and download of the accounts that hold the address, newest first, at most 500 of
  each, with its time and client. A sign-up is an account row's
  creation, so a deleted account is in no number. They print addresses, as `accounts` does: the
  output is for the owner's terminal, and nothing of it goes to a log. `delete` removes the
  account's sign-in rows with its download counts; `ban` removes its sign-in rows. Neither is stopped
  when those rows cannot be removed (the table is missing before migration `0004`): the command says
  so in one line, goes on to the address's other accounts and to the notice, and the hourly sweep
  removes the rows.
- `--config wrangler.deploy.jsonc` names the owner's wrangler file with the real database id (Setup,
  below); the committed `wrangler.jsonc` holds a placeholder there.
- `--local` (with `--persist-to <dir>`) works on wrangler's local state instead: for the tests, and for
  trying a command.
- `wrangler d1 execute` takes no bound parameters, so every value is held to a narrow shape (an address,
  a 22-character id, a whole number) and then quoted. Tests run hostile values through it.

### Account notices (#201)

`approve`, `suspend`, `unsuspend`, `ban` and `delete` email the person one notice when the account's
status really changes, through Resend's HTTP API (`POST https://api.resend.com/emails`), from
`Manualyst <no-reply@mail.manualyst.com>`, the sender the sign-in codes already come from. Approving,
pausing and resuming on the owner's page sends the same three notices through the same code
(`emails/notices.mjs`, `src/notice-mail.mjs`; #208), with the Worker's own key.

```bash
npm run admin -- approve person@example.com --config wrangler.deploy.jsonc   # RESEND_API_KEY in the environment
npm run admin -- approve person@example.com --no-email                       # the change, and no notice
```

| Command | Notice | Subject |
| --- | --- | --- |
| `approve` (from pending) | What the account may now do (private links, "In Manualyst 0.1.11 or later, choose Share link beside Publish", so it holds for an app released before Share link; and that the same account downloads Manualyst at manualyst.com/download/mac, which a signed-in account may do pending or approved) and where to see it | Your Manualyst account is approved |
| `suspend` | Sharing is paused; existing links stay; sign-in still works | Your Manualyst account is paused |
| `unsuspend` (an account goes back to approved) | It can share again | Your Manualyst account can share again |
| `ban` (an account that was not banned already) | Banned, said plainly: its pages are deleted, no code is sent to the address again | Your Manualyst account is banned |
| `delete` | Deleted, said plainly: the account, its pages, its sign-in record | Your Manualyst account was deleted |

- **Never on a repeat.** `approve` of an approved account, `ban` of a banned one, a ban of an address
  with no account and an `unsuspend` that only lifts a suspension held for an address send nothing.
  `unban`, `quota`, `takedown` and the lists never send. A person who deletes their own account on the
  site gets no notice: that is the Worker's delete, not this script's.
- **`--no-email`** makes the change and sends nothing. **`--local`** sends nothing either, unless
  `--email` asks for it (to try a notice against a test key). Without `--yes`, `ban` and `delete` only
  say what they would do (exit 3) and send nothing: that is the script's dry run.
- **The key is checked first.** Without `RESEND_API_KEY` (or with a `NOTICE_REPLY_TO` that is not an
  address), `approve`, `suspend`, `unsuspend` and `delete` stop with "Nothing was changed", so a
  forgotten key cannot quietly skip the notice. `ban` never waits on mail settings: it bans, deletes
  the shares and then says the notice was not sent.
- **The notice is the command's last step**, after the change and after the line that says what was
  done. For a ban that is after the shares are deleted: taking pages down is the urgent part and must
  not wait on a mail service, and the notice says the pages have been deleted, which is only then true.
  The notice is built before the change (with the key check), so a broken template also stops with
  nothing changed.
- **A failed send never undoes the change.** It is exit 4 with a line saying that the change stands,
  that the person was not told, that running the command again will not send the notice (a rerun
  is a repeat), and the `notice` command that does. A send cut off by its 30-second limit says the
  person "may not have been told": the request may have been taken. Exit 4 and not a warning with
  exit 0: the owner, or a script around the command, has to see that something asked for did not
  happen. Only Resend's HTTP status is printed, never its words.
- **`notice <approved|suspended|unsuspended|banned|deleted> <email> --yes` sends one notice by hand.**
  The same template, no status change, no table read (a deleted account has no row); it needs `--yes`
  and the key, and sends whatever `--local` says. It is for every case where a notice is owed and the
  command will not send it again:
  - after an exit 4 (the line names the exact command), also the one that could not say whether the change
    was made: look at the account first;
  - after a `ban` that failed partway (the status was set, a share's bytes were not deleted): the
    rerun finishes the deletes, finds the account banned already, and prints "no notice was sent: ...
    use `npm run admin -- notice banned <email> --yes` if one is owed";
  - after a `delete` that failed once the row was gone: the rerun finds no account, changes nothing
    and says the same for `notice deleted`.
- **Nothing of the account is in a notice's body**: the words are fixed (`emails/notices.mjs`), the
  address is only the recipient. Each notice has an HTML body (the code email's shell) and a plain-text
  body written from the same sentences. The request has a 30-second limit.
- **A reply reaches a person.** A notice's Reply-To is `support@manualyst.com`, the support mailbox,
  unless `NOTICE_REPLY_TO` in the environment says otherwise: an address there is used in its place,
  and an empty value (`NOTICE_REPLY_TO= npm run admin -- ban ...`) sends no Reply-To at all, in which
  case both bodies say that replies are not read. Empty is the way to say none, not a flag, so the
  variable stays the one place a Reply-To is chosen. A value that is not an address stops the command
  with nothing changed (a ban goes through and says the notice was not sent). The sender stays
  `no-reply@mail.manualyst.com`.

## Emails

Two kinds of email reach a person, both from `Manualyst <no-reply@mail.manualyst.com>` through Resend:
the sign-in code, which Supabase Auth sends through its custom SMTP setting, and the account notices,
which the admin script sends (above). They share one look, kept in `emails/`.

**The template.** `emails/code.html` is a whole document: a table layout with inline styles for Gmail,
Outlook and Apple Mail, a `color-scheme` meta and a dark `@media` block (every painted cell names its
background as an attribute and as a style, with its own text colour, so no client leaves white text on
a clear cell), the logo as the one image, the code in a large monospace face, one line on why it came,
the 10-minute line, and a footer with the site and the privacy page. No script, no remote font, no
tracking pixel, no link with a query string. Supabase runs the file as a Go template, so
`{{ .Token }}` is the only `{{` in it; a test holds that. The marker comments (`content`, `replies`)
are where `emails/notices.mjs` puts a notice's own words into the same shell.

Supabase sends its magic-link template to an address it knows and its confirmation template to a new
one, so both hold this one file, and both subjects are `{{ .Token }} is your Manualyst sign-in code`
(the code stays in the subject: the owner's call). The plain-text part of the code email is made by
Supabase from the HTML; its custom SMTP path takes no hand-written one and no Reply-To, so the code
email says that replies are not read.

**The logo.** `public/email/logo.png` in the site (served as `https://manualyst.com/email/logo.png`):
the mark in its light colours on an opaque white tile, 96 x 96, shown at 48 x 48. A PNG because Gmail
shows no SVG, and opaque so the dark ink never sits on a dark background. Made from the site's
`public/favicon.svg` with ImageMagick, from the repository's root:

```bash
sed 's/@media[^}]*}[^}]*}[^}]*}}//' public/favicon.svg > "$TMPDIR/manualyst-mark.svg"   # the light colours only
magick -background white -density 600 "$TMPDIR/manualyst-mark.svg" -resize 72x72 -gravity center -extent 96x96 \
  -alpha remove -alpha off -strip -define png:exclude-chunks=date,time public/email/logo.png
```

Tests hold that every image a template names is a file under `public/`, a PNG of that size with no
transparency.

**Pushing it: the site first, then the template.** An email names the logo by its address on the
site, so a template pushed before the site is deployed sends every code with a broken image. The order:

1. Deploy the site with `public/email/logo.png`.
2. `npm run email:push -- --dry-run`: it must say `served  https://manualyst.com/email/logo.png`.
3. `npm run email:push -- --yes`, then `--check`.

The owner's or the coordinator's commands, never CI's:

```bash
npm run email:push -- --dry-run     # the request it would make, and whether the site serves the logo; needs no token
npm run email:push -- --check       # reads the live templates; exit 1 when they are not the file
npm run email:push -- --yes         # PATCH: both templates and both subjects, and no other setting
```

- A push holds itself to that order: before the PATCH it sends one HEAD (no token) for each image the
  template names and refuses, with nothing sent to Supabase, unless the answer is 200 with an image
  content type (a not-found page served as 200 does not pass). `--dry-run` makes the same request and
  reports what it found; it sends Supabase nothing. `--check` does not ask the site.
- It calls Supabase's Management API, `https://api.supabase.com/v1/projects/<ref>/config/auth`, with
  `SUPABASE_ACCESS_TOKEN` from the environment. The body of a push is exactly four settings
  (`mailer_subjects_magic_link`, `mailer_templates_magic_link_content`, `mailer_subjects_confirmation`,
  `mailer_templates_confirmation_content`).
- The project ref comes from `--ref <ref>`, or from `SUPABASE_URL` in `wrangler.deploy.jsonc`
  (`--config` names another file). It must be 20 lower-case letters, so the committed placeholder is
  refused.
- Without `--yes` a push only says what it would do (exit 3): it changes the email every person
  signing in receives. `--check` and `--dry-run` need no `--yes`.
- After a push it compares Supabase's answer with the file, and `--check` does the same with a GET.
  Line ends and space at the two ends of a stored template are not counted as a difference; anything
  else is. Only an HTTP status is ever printed from Supabase's answers.

**Not done here (#200's other items).** The sender's icon in the inbox needs BIMI: DMARC at
`p=quarantine` or `p=reject` for `mail.manualyst.com` and the organizational domain, a `default._bimi`
record pointing at an SVG Tiny PS logo, and for Gmail a mark certificate. None of that is set up, and
no DNS was touched for it. The support mailbox, `support@manualyst.com`, does exist now and is the
notices' default Reply-To (Account notices, above); the code email still takes none, as Supabase's
custom SMTP path has no setting for one.

## Releases

The release files live in the private bucket `manualyst-releases` (no public URL, no custom domain),
read only by the Worker:

```
latest.json                                  {"v":1,"version":"0.1.12"}
releases/0.1.12/release.json                 the manifest: version, date, notes, each file's size and sha256
releases/0.1.12/Manualyst-0.1.12-arm64.dmg   and -x64.dmg, -arm64.zip, -x64.zip
releases/0.1.12/update-mac-arm64.json        and -x64: the update feeds, as the app's build wrote them
releases/0.1.12/SHA256SUMS.txt
```

The owner's commands, run from `workers/api` on the Mac that built the release, with
`CLOUDFLARE_API_TOKEN` in the environment (never on a command line):

```bash
npm run release -- publish --dist <the app's dist folder> --version 0.1.12 --remote --dry-run   # every check, no upload
npm run release -- publish --dist <the app's dist folder> --version 0.1.12 --remote --yes
npm run release -- verify --version 0.1.12 --remote --dist <the app's dist folder>
npm run release -- list --remote
npm run release -- latest 0.1.11 --remote --yes      # a rollback: latest.json names an older release again
```

- **Every command says where it works**: `--remote` (the real bucket) or `--local` (wrangler's local
  state, with `--persist-to <dir>`: the tests, and trying a command). There is no default, because
  wrangler's own documentation disagrees about which one it is. Add
  `--config wrangler.deploy.jsonc` as for the admin script.
- **`publish` checks before it uploads anything**: the folder holds the seven files (the four
  `Manualyst-<version>-<arch>.<dmg|zip>`, the two feeds, `SHA256SUMS.txt`); every sha256 and size is
  computed again from the bytes; `SHA256SUMS.txt` lists exactly those six files with those hashes; each
  feed is this version's, names its zip's canonical address
  (`https://api.manualyst.com/v1/dl/<version>/<zip>`) once, and carries that zip's sha256 and size;
  both feeds carry one date and the same notes. The checks on the feeds and the manifest are the
  Worker's own functions (`src/releases.mjs`), so what a publish accepts is what the routes serve.
  Nothing else in the folder is read or uploaded.
- **The manifest is built from the feeds**: its date is their `pub_date` (written with a `Z`), its
  notes are their notes. There is no `--notes` option: one source, so the site and the update dialog
  cannot say different things.
- **The order is the point**: the four files, the feeds and the sums, then `release.json`, then
  `latest.json` last. A release appears whole or not at all, and an upload that fails leaves the
  routes on the release before it.
- **A release is never replaced, and a publish only moves latest forward.** If `release.json` for
  that version is already in the bucket, or `latest.json` names a version that is not older, `publish`
  refuses before any upload. A publish that failed after `release.json` is finished with
  `latest <version> --yes`.
- Without `--yes`, `publish` and `latest` print what they would do and exit 3. `--dry-run` uploads
  nothing, whatever else is given.
- **`verify`** gets every object of a release back into a new, empty temporary folder (removed
  afterwards), hashes each again and compares it with the manifest, the feeds and the sums, and with
  the folder when `--dist` is given. It is the check after every upload.
- **`latest <version>`** only names a release whose manifest is in the bucket and passes the Worker's
  check: `latest.json` never points at a hole.
- **`list`** shows what `latest.json` names and that release's files. It cannot show older releases:
  wrangler has no command that lists a bucket's objects (the dashboard does; `verify --version` checks
  one by name).
- **One object a call**, through `wrangler r2 object put` and `get` by file path, started with an
  argv array and never a shell. Wrangler uploads at most 300 MiB a file (its own
  `MAX_UPLOAD_SIZE_BYTES`; a test reads the number out of the pinned wrangler), and `publish` refuses
  a larger file before any upload. The largest file of a release so far is about 129 MB. If a file
  ever passes the cap, upload that release with an S3 multipart tool such as rclone against R2's S3
  endpoint; that is not built here.
- **The bucket is private; what a release is, is not.** `latest.json` moving makes it the newest for everyone
  at once: `/v1/public/releases/latest` answers its version, date, notes, sizes and checksums to anybody.
  The files are still reached only by a signed link, and the updater checks the checksum from the feed.
- **Withdrawing a release is moving `latest.json` back** (`latest <older> --remote --yes`). From then on nobody
  without an account can get a link to it: the newest release and the download are the older one, and its own
  public feed is 404. Its files stay in the bucket, and two things still reach them: the signed-in feed route,
  which answers any account but a banned one that asks for that version by number (a signed-in copy that had
  already been offered it, say), and a link made before the move, until its ten minutes are over. Once a newer
  release is published, the withdrawn one is no longer newer than `latest.json` and its public feed answers
  again to whoever asks for that number; nothing points there. To close every way, delete its objects from the
  bucket.

## The throwaway list

`data/disposable_email_blocklist.conf` is the disposable-email-domains project's list (CC0) at one
commit; `data/README.md` has the commit, the sha256 and how to update it. `npm run build:throwaway`
writes `src/throwaway-domains.mjs` from it, and a test fails when they disagree.

## The test plugin

The tests run in workerd through `@cloudflare/vitest-plugin` 1.11.3 (the successor of
`@cloudflare/vitest-pool-workers`, which the contract named and which is deprecated), with vitest 4.1.12.
The plugin and wrangler 4.173.1 each install their own copy of Miniflare and workerd, and the two copies
are the same version (workerd 1.20261208.1), so what the tests run on is what wrangler bundles for; a
test fails if the lockfile ever holds two different workerd versions. `compatibility_date` must be a
date that workerd knows (2026-12-08 here): a later one stops the tests from starting. The same test
checks that, and that the date is not more than 90 days behind the pinned workerd. Upgrade the plugin
and wrangler together, then move the date.

The suite needs no `.dev.vars`: every var and secret a test uses is a stand-in set in
`vitest.config.mjs`.

## Where the contract left a choice

These are decisions made here that the contract does not settle. Each is small to change.

| Question | What the Worker does |
| --- | --- |
| An unknown route or method | 400 `bad_request` (the table has no 404 or 405 code). |
| The report limit | 5 an hour per IP (the contract names the limit, not the number). |
| Code checks and refreshes | 10 wrong codes an hour per address and 20 checks an hour per IP at `/v1/auth/verify`; 60 an hour per IP at `/v1/auth/refresh`. The numbers are this Worker's choice. Many people behind one IP (an office) share the per-IP ones. |
| A code request for a banned address | 403 `banned`, which tells the asker the address is banned. It is said only after the captcha and the code limits, so it can be asked no more often than a code. The other answers of `/v1/auth/code` do not depend on whether an account exists. |
| A banned person and their own account | No code is sent to a banned address, so once signed out a banned person cannot sign in again, even to delete the account; the owner deletes it with the admin script. |
| `GET /v1/shares` and a read one-view share | Listed, with `burned: true`, for the rest of the UTC day it was made (the sweep then removes its record) or until it expires, whichever is first. |
| Sign-out | `scope=local`: this session only, so signing out of the app leaves the site signed in. |
| A Turnstile token's `action` | A widget that names `signin` (code requests) or `report` passes; one that names another action is refused; one that names none passes. |
| The upload's content type | Must be `application/octet-stream`. |
| A ban and other addresses | A ban follows the address (by its hash). A banned person with another address is a new account: pending, and so held by the approval list while `SHARE_MODE` is `approved-only`. |
| Sign-ins: the `client` field of `/v1/auth/verify` | Optional, outside the shared fixture (which shows the body as `{email, code}` and is unchanged). Only the exact word `app` means the app; any other value, or none, is `other` unless the site's Origin says `site`. Until the app sends it, the app's sign-ins count as `other`. |
| Downloads: which client | Read from the request, since a signed link carries none and the contract fixes its query. A link pasted into a terminal that names a `.zip` counts as `app`: the route cannot tell it from the updater. |
| The admin routes' data | `stats`: `{generatedAt, days, accounts: {total, pending, approved, suspended, banned}, totals: {signups, signins: {total, site, app, other}, downloads: {...}, publicDownloads: {...}}, daily: [{day, signups, signins, downloads, publicDownloads}], versions: [{version, downloads, accounts, publicDownloads}]}`. `downloads` and `accounts` are the accounts' own; a version with only downloads without an account has 0 for both, and the version with the newest download of either kind is first. `activity`: `{email, accounts: [{status, createdAt, signins: [{at, client}], downloads: [{at, version, file, client}]}]}`; an address with no account answers an empty `accounts`. No account id, download key or token is in either. |
| Downloads: a signed link's query | Exactly `?e=&a=&s=`, or `?e=&n=&s=` for a link without an account, in that order and nothing else, and `s` only in the spelling that was minted (43 base64url characters can spell the same 32 bytes four ways). Anything else is 403. |
| Downloads: a range that cannot be served | The whole file as 200, never 416: R2's binding answered it so when measured in Miniflare (the real bucket is live check 28), and the table has no code for 416. `bytes=0-` is the whole file as 200 too. |
| Downloads: `HEAD` on a file | Answered under the same checks as `GET`, from the object's record (`RELEASES.head()`): the whole file's headers, no body, no count, no log line. A `Range` on a `HEAD` is not read. |
| Downloads: the shape of a served range | R2's `range` may be an offset with or without a length, a length alone, or a suffix; Miniflare only ever gave an offset and a length. All are read, and a bucket that throws for a range it cannot serve is asked again without one (the whole file, 200, logged as `download.range`). |
| Downloads: a condition that does not hold | Decided by comparing the conditions with the object's ETag and upload time, in HTTP's order: a bare 412 when `If-Match` (else `If-Unmodified-Since`) does not hold, else a bare 304 (`If-None-Match`, else `If-Modified-Since`); so `If-Match` that holds beside `If-None-Match` that fails is 304. With the ETag and no body: R2's own answer, outside the error table. |
| Downloads: the order of checks on a feed | The token and the ban first, then the shape of the version and arch (400), then the limit: a signed-out caller learns nothing, and a malformed request uses up none of the count. |
| Downloads: a manifest with fewer than four files | Served as it is (the routes ask only that each file be one of the release's own names, once). The release script always writes four. |
| Downloads: an account's first request | `/v1/releases/latest` makes the account row, pending, as `/v1/account` does: signing in on the download page is enough. |

## Setup (each step needs the owner's go; nothing here has been run)

From `workers/api`, with `CLOUDFLARE_API_TOKEN` in the environment (never on a command line).

The committed `wrangler.jsonc` keeps placeholders for the database id, the Supabase URL and the
publishable key, and a test pins them, so no real project name is in the repository. The real values go
in a copy, `wrangler.deploy.jsonc`, which git ignores; every command that touches the real resources
names it with `--config`. (None of the three values is a secret. If the owner would rather commit them,
that is a change to `wrangler.jsonc` and to the test that pins the placeholders.)

```bash
npm test && npm run check:bundle                     # green before anything is created
cp wrangler.jsonc wrangler.deploy.jsonc              # ignored by git
grep '"name"' wrangler.deploy.jsonc                  # must print manualyst-api

# 1. The bucket for ciphertext: private, no r2.dev URL, no custom domain.
npx wrangler r2 bucket create manualyst-shares
npx wrangler r2 bucket dev-url get manualyst-shares  # must say it is disabled
# 2. The backstop: objects under exp/ deleted after 31 days. keep/ is not covered.
npx wrangler r2 bucket lifecycle add manualyst-shares expire-shares exp/ --expire-days 31
# 3. The database. Put the id it prints into wrangler.deploy.jsonc (d1_databases[0].database_id).
npx wrangler d1 create manualyst-api
npx wrangler d1 migrations apply manualyst-api --remote --config wrangler.deploy.jsonc
# 4. Put the Supabase URL and publishable key into wrangler.deploy.jsonc (vars).
# 5. The first deploy. It adds the custom domain api.manualyst.com (a DNS record on the zone).
npx wrangler deploy --config wrangler.deploy.jsonc
# 6. The secrets. Each command asks for the value; each one deploys a new version.
npx wrangler secret put SUPABASE_SECRET_KEY --config wrangler.deploy.jsonc
npx wrangler secret put TURNSTILE_SECRET --config wrangler.deploy.jsonc
# 7. The owner signs in once (the app or manualyst.com/signin), then:
npm run admin -- accounts pending --config wrangler.deploy.jsonc
#    (approve emails a notice: RESEND_API_KEY in the environment, or --no-email for the owner's own account)
npm run admin -- approve <the owner's address> --config wrangler.deploy.jsonc --no-email
```

Also at setup, outside this folder: the Turnstile widget for `manualyst.com` and `www.manualyst.com`
(its secret is step 6's `TURNSTILE_SECRET`; the site's widgets should name the actions `signin` and
`report`), and Supabase Auth's settings as the contract's section 4 lists them.

## Setting up downloads (#192; each step needs the owner's go; nothing here has been run)

The Worker is already live, so these go in this order, from `workers/api` with
`CLOUDFLARE_API_TOKEN` in the environment. `wrangler.deploy.jsonc` is the owner's copy of
`wrangler.jsonc` (Setup, above): give it the new `r2_buckets` entry and the comment lines of the
committed file first (compare the two; only the database id, the Supabase URL and the publishable
key should differ).

```bash
npm test && npm run check:bundle                     # green before anything is created

# 1. The bucket for release files: private, no r2.dev URL, no custom domain, no lifecycle rule.
npx wrangler r2 bucket create manualyst-releases
npx wrangler r2 bucket dev-url get manualyst-releases     # must say it is disabled
# 2. The count's column and index. Before the deploy: the new code writes the column.
npx wrangler d1 migrations apply manualyst-api --remote --config wrangler.deploy.jsonc
# 3. The signing key: 32 random bytes as base64url, made and handed over in one pipe, so it is never
#    on a command line, in a file, in the shell's history or on the screen. wrangler reads a secret
#    from its input when that is not a terminal.
node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))' \
  | npx wrangler secret put DOWNLOAD_SIGNING_KEY --config wrangler.deploy.jsonc
# 4. The deploy, with the new binding.
npx wrangler deploy --config wrangler.deploy.jsonc
# 5. The first release (Releases, above), then live checks 24 to 33.
```

What each order protects against:

- **The bucket before the deploy.** A deploy whose binding names a bucket that is not there either
  fails or, where wrangler provisions missing resources by itself, makes one with settings nobody
  looked at. Which of the two wrangler 4.173.1 does was not tried; step 1 first makes it not matter.
- **A deploy before migration `0003`** serves files, but every count fails (logged as
  `download.count`) until the migration is applied; nothing is counted twice afterwards.
- **A deploy before the secret** answers 500 on the three download routes (logged as `release.key`)
  and changes nothing else. `wrangler secret put` on the live Worker deploys a new version of the
  code that is live at that moment, so step 3 before step 4 only adds an unused secret to the old
  code.
- **An empty bucket** is not an error: `/v1/releases/latest` answers 404 `gone`, which the site
  shows as "No release yet." and the app as nothing to update to.
- **Changing the key later** is the same pipe: every outstanding link stops passing, and none lives
  longer than ten minutes anyway. Nobody needs to know the key, so it is kept nowhere else.

## Setting up the stats (#203; each step needs the owner's go; nothing here has been run)

The Worker is already live, so the order matters. From `workers/api`, with `CLOUDFLARE_API_TOKEN` in
the environment:

```bash
npm test && npm run check:bundle
# 1. The table and the column, strictly before the deploy, and before any --remote run of this
#    version's admin script (stats and activity read the new table; ban and delete write to it).
npx wrangler d1 migrations apply manualyst-api --remote --config wrangler.deploy.jsonc
# 2. Add the var to wrangler.deploy.jsonc: "ADMIN_EMAILS": "<the owner's account address>"
#    (compare the file with wrangler.jsonc: the comment lines and this var are new).
# 3. The deploy.
npx wrangler deploy --config wrangler.deploy.jsonc
```

- **The migration before the deploy.** The new code writes `signins` and the `client` column. Deployed
  first, sign-ins and downloads still work (a failed count is only logged), the sweep still expires
  shares and an account can still be deleted, but every download's count fails until the migration is
  applied, so those downloads are never counted.
- **The migration before the admin script too.** This version's `npm run admin -- ... --remote` needs
  migration `0004` whether or not the new Worker is deployed: `stats` and `activity` read `signins`
  and fail without it, and `ban` and `delete` then say that the sign-in rows were not removed (they
  still ban, delete and send their notice).
- **`ADMIN_EMAILS` is a var, not a secret**: it is the owner's own account address, and the deploy
  copy is ignored by git. The owner's account must also be `approved` (it is, since Setup's step 7).
  With the placeholder left in, both routes answer 403 to everyone.
- **The app's part** is one field: the app's `verifyCode` sends `"client": "app"` with the email and
  the code. Without it the app's sign-ins are counted as `other`; nothing else changes.

## Setting up the accounts list (#208; each step needs the owner's go; nothing here has been run)

No migration, no new var. From `workers/api`, with `CLOUDFLARE_API_TOKEN` in the environment:

```bash
npm test && npm run check:bundle
# 1. The mail service's key, a sending-only one. wrangler asks for the value: never put it on the command line.
npx wrangler secret put RESEND_API_KEY --config wrangler.deploy.jsonc
# 2. The deploy.
npx wrangler deploy --config wrangler.deploy.jsonc
# 3. The site, with the list on /admin.
```

- **The Worker before the site.** The page asks for the list as soon as the stats are there. Against the
  older Worker it would say that the list could not be read; the rest of the page works.
- **The secret before the deploy** only adds an unused secret to the code that is live. Deployed without
  it, the list works and each button answers that the service has no mail key, with nothing changed.
- **A key of its own**, made in Resend with sending access only and for `mail.manualyst.com` alone, can be
  revoked without touching the key Supabase sends the codes with, or the one in the owner's terminal.
- **In the Supabase project, no text message can be sent**: no SMS provider keys, no Send SMS hook and no
  test phone codes. A fresh code is meant to prove the mailbox, and Supabase marks a phone's code the same
  way. The Worker refuses a token with a phone; this is the second lock, and phone sign-in being off is not
  one ("A token with a phone", above). Read from the project on 2026-12-12: provider keys empty, the hook off,
  test codes empty, phone sign-in off. Look again whenever the project's Auth settings change.

## Setting up downloads without an account (each step needs the owner's go; nothing here has been run)

One migration, two secrets, no new var and no new binding. The Worker is already live, so the order matters.
From `workers/api`, with `CLOUDFLARE_API_TOKEN` in the environment:

```bash
npm test && npm run check:bundle
# 1. The table, strictly before the deploy, and before any --remote run of this version's admin script.
npx wrangler d1 migrations apply manualyst-api --remote --config wrangler.deploy.jsonc
# 2. The two secrets: each 32 random bytes as base64url, made and handed over in one pipe, so it is never on a
#    command line, in a file, in the shell's history or on the screen.
for name in PUBLIC_DOWNLOAD_SIGNING_KEY IP_LIMIT_KEY; do
  node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))' \
    | npx wrangler secret put "$name" --config wrangler.deploy.jsonc
done
# 3. The deploy, then live checks 47 and 48.
npx wrangler deploy --config wrangler.deploy.jsonc
```

- **The migration goes before the deploy.** Deployed first, files are served and their counts are lost: each is
  logged as `download.count` and never made up later. Until the migration is applied the owner's stats answer
  500 on the page, and each hourly sweep logs one failure (`sweep.stats`) for the missing table; the old
  sign-in rows and the accounts' old download rows are still deleted. The Worker that is live now never looks at
  the new table, so applying it early changes nothing.
- **The migration before the admin script too.** `stats` and `downloads` without an address read the new
  table, so with `--remote` they fail until it is there, whichever Worker is deployed.
- **The secrets before the deploy** only add unused secrets to the code that is live. Deployed first, the two
  routes that make a link answer 500 (logged as `release.key` or `limit.key`) and nothing else changes.
- **Two values, never one used twice**, as the loop makes them, and neither is `DOWNLOAD_SIGNING_KEY`. Nobody
  needs to know them, so they are kept nowhere else.
- **The Worker before the site, and before 0.1.16.** A download page that points here first has buttons that
  answer 400, and an app that asks here first finds no update.
- **Know the plan first.** On Workers Free the service stops at 100,000 requests or 100,000 written D1 rows a
  day; a download takes about five rows, so about 20,000 downloads in one day would reach it.
- **Undo:** `npx wrangler rollback --config wrangler.deploy.jsonc`, or leave the routes: nothing public points at
  them until the site does. The table can stay. Once 0.1.16 is published there is no undo: its copies update
  by these routes alone.

## Live checks (for kensteele/manualyst#19)

None of these can be checked without the real services.

1. A real access token's claims: `amr` holds `{"method":"otp"}` after an emailed-code sign-in, and
   still does after `/v1/auth/refresh`. If a refreshed token's `amr` differs, every refreshed session
   would get 401: change `CONFIRMING_METHODS` and its test.
2. Supabase's `/otp` called with the secret key passes Supabase's CAPTCHA protection and sends a
   6-digit code; a direct call with only the publishable key and no Turnstile token fails.
3. The secret key is accepted in both the `apikey` and `Authorization` headers for `/otp` and for the
   admin user delete.
4. A code request from the app without a token works with `APP_CODE_REQUESTS=on` and answers 403
   `captcha_failed` with `off`.
5. A share made from the app opens in the viewer in another browser and on a phone, is revoked, and
   then shows as gone; the object is gone from the bucket at once.
6. A one-view share opens once; the second visit shows gone.
7. A request from a sandboxed page (`Origin: null`) to the API gets 403.
8. The hourly Cron Trigger runs and logs a `sweep` line; an expired share's object is gone within the
   hour.
9. Workers Logs shows only the Worker's own JSON lines: no request URLs, no full id, no address.
10. The R2 lifecycle rule is listed for `exp/` only, and the bucket has no public URL.
11. The admin script with `--remote`: `accounts`, `approve`, then `ban --yes` on a test account deletes
    its objects (with `--no-email`, or with `RESEND_API_KEY` set as in check 23).
12. `api.manualyst.com` answers only on the custom domain: no workers.dev host, no preview URL.
13. Supabase's email-change confirmation ("Secure email change") is on, so a token's `email` is always
    an address the person proved: the Worker stores the token's address and applies bans by it.
14. In a real browser, a no-cors `fetch` of `/v1/shares/<id>` from a sandboxed shared page arrives with
    `Sec-Fetch-Site: cross-site` and gets 403, and a one-view share is still there afterwards; the
    viewer's own read on manualyst.com arrives as `same-site` and works.
15. A sweep larger than one run: with more shares to delete than a run takes (5,000), the run ends
    cleanly inside the plan's D1 queries-per-invocation limit (50 on the free plan, 1,000 on paid) and
    the next hour continues.
16. A ban holds through a delete: ban a test address, delete its account, sign up again with it: no
    code is sent; `unban` lets it back in as pending.
17. From the site, deleting an account works: the browser's preflight for `X-Confirm` passes.
18. Supabase's own per-IP limits see the Worker's outgoing addresses, not each person's. Check that
    ordinary use from several people is not throttled together, and whether Supabase accepts the
    person's address from a server-side caller (if so, pass `CF-Connecting-IP` on).
19. The Supabase project's JWT expiry is 3600 s (its default). The Worker refuses any access token
    whose lifetime is longer, so a longer setting would lock everyone out; a real token's `exp` minus
    `iat` is 3600.
20. A suspension holds through a delete: suspend a test account, delete it, sign up again with the same
    address: the new account is suspended; `unsuspend` lifts it.
21. In this order: deploy the site with `public/email/logo.png` first, then `npm run email:push --
    --dry-run` says the logo is served, then `npm run email:push -- --yes` (before the deploy, the push
    refuses and names the logo). Then the sign-in code email in Gmail (web and phone), Outlook (desktop
    and web) and Apple Mail, light and dark, for a new address (the confirmation template) and a known
    one (the magic link): the logo shows, the column is 560 px wide in Outlook on the desktop, the code
    is centred, readable and copies as six digits, and the generated plain-text part reads well.
22. `npm run email:push -- --check` says the live templates match the files, and says they differ
    after a template is edited in the dashboard.
23. `approve` a test account with `RESEND_API_KEY` set and `NOTICE_REPLY_TO` unset: the notice arrives
    in the inbox, SPF, DKIM and DMARC pass, the request was accepted with the script's `User-Agent`,
    and its Reply-To defaults to `support@manualyst.com`: a reply to the notice arrives in the support
    mailbox, and the notice does not say that replies are not read. Then `suspend`, `unsuspend`,
    `ban --yes` and `delete --yes` on a test account each send theirs, `notice approved <a test
    address> --yes` sends one by hand with no account changed, and one sent with an empty
    `NOTICE_REPLY_TO` has no Reply-To and says replies are not read.
24. Downloads, after "Setting up downloads": `wrangler r2 bucket dev-url get manualyst-releases` says
    disabled, the bucket has no custom domain, and before the first release a signed-in
    `/v1/releases/latest` answers 404 `gone`.
25. Without a signed link no file can be fetched: `/v1/releases/latest` without a token is 401, and `curl` of a
    `/v1/dl/<version>/<file>` address with no signature, and with a made-up one, is 403. (Who gets a link
    without an account is check 47.)
26. Signed in with a pending account: `/v1/releases/latest` lists the four files; a link downloads the
    file with a `Content-Length` (the browser shows a size and progress), its sha256 is the one in the
    answer, and it opens and passes Gatekeeper. Ten minutes later the same link answers 403.
27. A transfer of a whole file (about 120 MB) completes through the Worker, also on a slow connection
    that runs past the link's ten minutes.
28. A browser's resume of an interrupted download works within the ten minutes (a `Range` request
    with `If-Range`: 206, and the finished file's sha256 is right), and Squirrel.Mac's fetch of the zip
    from a signed feed completes. Ranges were measured only in Miniflare, so with `curl` on a fresh
    link against the real bucket: `-r -100` answers 206 with the file's last 100 bytes and a
    `Content-Range`; `-r 999999999999-` (past the end) and `-r 0-1,5-6` (two ranges) each answer 200
    with the whole file and its full `Content-Length`, never a 500 or a short body.
29. A banned account: `/v1/releases/latest` answers 403 "This account cannot download Manualyst.", and
    a link minted before the ban answers 403 at once.
30. The count: after one download in a browser, `npm run admin -- downloads --config
    wrangler.deploy.jsonc` shows one, however many requests the browser made; after deleting that test
    account the row is gone.
31. Workers Logs shows one `download` line per served request with the version and file name only:
    no link, no `e`, `a` or `s`, no address.
32. `npm run release -- publish ... --remote --dry-run`, then `--yes`, then
    `verify --version <v> --remote --dist <folder>` passes; `list --remote` names it. (A missing
    object is read from wrangler's words, "The specified key does not exist": the first publish into
    the empty bucket proves them for `--remote`.)
33. With two releases in the bucket: `latest <older> --remote --yes`, and the app and the site offer
    the older release again; `latest <newer> --remote --yes` puts it back. While the older one is the newest,
    `/v1/public/releases/<newer>/feed/arm64` without a token is 404, and 200 once it is put back.

34. After "Setting up the stats": sign in on manualyst.com/signin, in the app and with
    `manualyst account login`; `npm run admin -- activity <that address> --config
    wrangler.deploy.jsonc` shows three sign-ins with the right times (UTC) and the clients `site`,
    then `app` once the app sends its field (`other` before). `/v1/auth/refresh` adds no row.
35. A download from the site's page shows in `activity` as `site`, and an update the app installs as
    `app`, each once with its time; `stats` counts both on today's line and under their version.
36. Signed in on the site as the owner: `/v1/admin/stats` answers from manualyst.com/admin (the
    browser's preflight for `Authorization` passes). The same call with another approved account's
    session, and with the owner's while `ADMIN_EMAILS` names someone else, is 403.
37. `SELECT name FROM pragma_table_info('signins')` on the live database lists `id`, `account_id`,
    `at`, `client` and nothing else, and Workers Logs shows no line for a sign-in.
38. Deleting a test account (on the site, and with the admin script) leaves no row of it in
    `signins` or `downloads`; `ban --yes` leaves none in `signins`. The 12-month deletion cannot be
    watched live: the tests move the clock.
39. A real token's `amr` after an emailed-code sign-in is `[{"method":"otp","timestamp":<that moment>}]`,
    and after `/v1/auth/refresh` the timestamp is the same while `iat` has moved. (If a refresh moved it, the
    ten-minute rule would hold nothing: take the three buttons away until it does.)
40. On manualyst.com/admin: the list shows every account, the waiting ones first. Approve a test account
    within ten minutes of signing in: the notice arrives from `no-reply@mail.manualyst.com` with the Reply-To
    `support@manualyst.com`, and it is the one the script sends. Pause it, then resume it: one notice each.
41. More than ten minutes after signing in, the same button asks for a new code, the code arrives, and the
    change asked for is shown again and made. Meanwhile the list and the stats still read.
42. With the page open in two tabs, approve the same account in both: the second says that nothing was
    changed, and one notice arrives.
43. Workers Logs shows no line for a change that worked, and no address anywhere.
44. The admin script with `--remote` on a test account: `approve`, then `suspend` and `unsuspend`, each say
    what they did with exit 0 and send one notice. (An exit 4 that says the change may have been made, after
    each of them, would mean D1's answer over the API does not have the form read in wrangler's source.)
45. A real token of the owner's has an empty `phone`, or none: any other value stops every change from the page.
46. On `/admin` with the list shown: go to `/signin` in the same tab, sign out there and press Back, in Safari,
    Chrome and Firefox: no address shows, and the page asks for a sign-in.
47. After "Setting up downloads without an account", with no token: `/v1/public/releases/latest` answers 200
    and names the newest release; `curl -sI https://api.manualyst.com/v1/public/download/arm64` is 302;
    `curl -sL` of it, and of `x64`, gives the .dmg whose sha256 is the one in that answer. The signed-in side is
    as it was: `/v1/releases/latest` without a token is still 401, Check for Updates in a signed-in 0.1.15 still
    answers, and the admin page still loads. Write down what was seen, never a link.
48. The limit, the count and what is kept: the 61st link made within an hour from one address answers 429 with a
    `Retry-After`, while `/v1/public/releases/latest` still answers 200 (a `HEAD` counts too and fetches no file; the
    address can then make no link for up to an hour, so not from a network that needs one). `npm run admin -- stats
    --config wrangler.deploy.jsonc` shows check 47's two files under "without", once each, and the accounts'
    numbers as they were. `SELECT name FROM pragma_table_info('public_downloads')` lists `id`, `version`, `file`,
    `at`, `exp`, `link`, `client` and nothing else, and Workers Logs shows no link and no address.
