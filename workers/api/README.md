# manualyst-api: the Worker behind api.manualyst.com

One Cloudflare Worker for Manualyst's private artifact links: sign-in with an emailed code (through
Supabase Auth), accounts with an approval list, and encrypted shares stored in R2. It serves JSON and
ciphertext only, never HTML. The key of a share lives only in the link's fragment, so this service never
sees a key or a page. Downloads (#192) are reserved on the same Worker and not built yet.

The contract it implements is kensteele/manualyst#190 (the approved comment) and the shared fixture
`test/fixtures/share-contract-v1.json`, the same bytes in the app and in the site's viewer tests. A test
pins its sha256; change it only through the coordinator.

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
| Admin script: accounts, approve, suspend, unsuspend, ban, delete, quota, reports, takedown | Built, tested with `--local`; never run with `--remote` yet. |
| Downloads (#192): `/v1/releases/latest`, `/v1/releases/:version/feed/:arch`, `/v1/dl/:version/:file` | Reserved: each answers 501 `not_implemented`. The `downloads` table and `accounts.download_key` exist. |
| Deployed | No. Nothing has been created in Cloudflare or Supabase. |

## Layout

| Path | What |
| --- | --- |
| `wrangler.jsonc` | The Worker's name, custom domain, bindings, vars and Cron Trigger. No secrets. |
| `src/index.mjs` | Routing, the Origin check, CORS, the common headers, errors. |
| `src/jwt.mjs` | The access token check: ES256 against the cached JWKS, with WebCrypto (no JWT library). |
| `src/supabase.mjs`, `src/turnstile.mjs` | The only calls out: Supabase Auth's REST endpoints, Turnstile siteverify. |
| `src/accounts.mjs`, `src/shares.mjs`, `src/sweep.mjs`, `src/limits.mjs` | Accounts and quotas, shares, the hourly sweep, the D1 limit counters. |
| `src/throwaway.mjs`, `src/throwaway-domains.mjs` | The disposable-domain check and its generated list. |
| `src/log.mjs` | The only file that logs. |
| `migrations/` | D1's schema. |
| `scripts/admin.mjs`, `scripts/admin-core.mjs` | The owner's admin commands. |
| `data/` | The pinned disposable-domain list, its upstream commit and licence. |
| `test/` | Tests in workerd (Miniflare); `test/node/` runs in Node. |

## Commands

```bash
npm ci                  # the three exact dev dependencies: wrangler, vitest, the Workers test pool
npm test                # every test, hermetic (about 15 s)
npm run check:bundle    # wrangler deploy --dry-run: bundles as a deploy would, uploads nothing, needs no login
npm run dev             # wrangler dev, local D1 and R2 (needs a .dev.vars, below)
npm run admin -- help   # the admin script
```

Node 22.13 or later.

## Settings

Vars, in `wrangler.jsonc` (public, changed by editing the file and deploying):

| Var | Value | Meaning |
| --- | --- | --- |
| `SHARE_MODE` | `approved-only` (the start) or `open` | Who may share: approved accounts only, or any confirmed address. Opening up is the owner's decision. |
| `APP_CODE_REQUESTS` | `on` (default) or `off` | `on`: the app and the command line may ask for a sign-in code without a Turnstile token, under the limits. `off`: every code request needs a token, which sends them to the browser step on manualyst.com/signin. |
| `TURNSTILE_HOSTNAMES` | `manualyst.com,www.manualyst.com` | The host names a Turnstile token may come from. |
| `SUPABASE_URL` | `https://<project>.supabase.co` | The Supabase project, filled in at setup. The token's `iss` and the JWKS come from it. |
| `SUPABASE_PUBLISHABLE_KEY` | `<supabase publishable key>` | Public by design; filled in at setup. |

Secrets, never in the repository, set with `wrangler secret put` (it asks for the value; nothing goes on
the command line):

| Secret | Used for |
| --- | --- |
| `SUPABASE_SECRET_KEY` | Asking Supabase to send a code (this key is what passes Supabase's own CAPTCHA check), and deleting a user. |
| `TURNSTILE_SECRET` | Turnstile siteverify. |
| (later, #192) a download signing key | Signed download links. |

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
  refetches it at most once a minute); `iss`, `aud`, `role`, `exp` (30 s leeway), `iat`, not anonymous,
  `sub` and `email` present, and the address confirmed. Confirmed means the token's `amr` holds `otp`
  (`CONFIRMING_METHODS` in `src/jwt.mjs`, the one place that decides it). `user_metadata.email_verified`
  is not trusted: a signed-in person can rewrite their own `user_metadata` at Supabase.
- **The account's status is read from D1 on every request**, so a suspension or a ban holds at once.
- **Limits** are exact counters in D1 (`src/limits.mjs`), keyed by a SHA-256 of what is counted, never
  the address or the IP itself: 3 codes an hour per address, 10 an hour per IP, 10 code checks an hour
  per address, 10 uploads a minute per account, 5 reports an hour per IP.
- **Quotas**, each with a per-account override: 3 MiB a share, 100 shares a UTC day, 500 MB of live
  shares, and "never" only with `canKeep`. The quota check and the insert are one SQL statement.
- **One-view shares** are marked read by `UPDATE ... WHERE burned_at IS NULL ... RETURNING`, so of two
  parallel reads one gets the page; the bytes are deleted after the answer.
- **Gone.** Missing, expired, revoked, read once and a banned account's share all answer the same
  `404 {"error":"gone"}`.
- **Expiry.** The Cron Trigger (`0 * * * *`) deletes the bytes of every share that no longer opens. The
  bucket's 31-day lifecycle rule on `exp/` is a backstop; "never" shares live under `keep/`.
- **Throwaway addresses** are refused when a code is asked for, and again when an account row is first
  made.

## Logs

`src/log.mjs` is the only file that logs (a test checks it). A line is one JSON object built from a fixed
list of fields: an event name, a share id cut to its first 6 characters, a size, a count. No token, email,
body or IP can be passed to it, and an error is logged by where it happened and its class, never its
message. Workers Logs' automatic invocation logs record each request's URL, and a share's URL holds its
id, so `observability.logs.invocation_logs` is `false` in `wrangler.jsonc`; traces record the same URLs
and are off too.

## The admin script

```bash
npm run admin -- accounts pending          # the approval list
npm run admin -- approve person@example.com
npm run admin -- suspend person@example.com
npm run admin -- unsuspend person@example.com
npm run admin -- ban person@example.com --yes       # final; its shares are deleted at once
npm run admin -- delete person@example.com --yes    # the account, its shares, its Supabase user
npm run admin -- quota person@example.com --shares-per-day 500 --can-keep yes
npm run admin -- reports
npm run admin -- takedown <share id> --yes
```

- It reaches D1 and R2 through the project's own wrangler (`d1 execute --remote`,
  `r2 object delete --remote`), started with an argv array, never a shell. Wrangler reads
  `CLOUDFLARE_API_TOKEN` from the environment by itself; the script never puts it on a command line and
  cuts it out of anything it prints.
- `approve` works on an account that exists: the person signs in once, then the owner approves. The
  owner's own address is approved the same way, first.
- `ban`, `delete` and `takedown` do nothing without `--yes` (exit 3).
- `delete` also deletes the Supabase user, so it needs `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the
  environment. Without them it stops before changing anything.
- `--config wrangler.deploy.jsonc` names the owner's wrangler file with the real database id (Setup,
  below); the committed `wrangler.jsonc` holds a placeholder there.
- `--local` (with `--persist-to <dir>`) works on wrangler's local state instead: for the tests, and for
  trying a command.
- `wrangler d1 execute` takes no bound parameters, so every value is held to a narrow shape (an address,
  a 22-character id, a whole number) and then quoted. Tests run hostile values through it.

## The throwaway list

`data/disposable_email_blocklist.conf` is the disposable-email-domains project's list (CC0) at one
commit; `data/README.md` has the commit, the sha256 and how to update it. `npm run build:throwaway`
writes `src/throwaway-domains.mjs` from it, and a test fails when they disagree.

## The test pool

`@cloudflare/vitest-pool-workers` 0.23.0 is the package the contract names, pinned exactly. Two things
to know about it:

- It is deprecated: it has been renamed `@cloudflare/vitest-plugin` and gets no more updates. It works
  and the suite is green on it. Moving is one codemod (`npx @cloudflare/codemods
  vitest:pool-workers-to-vitest-plugin`) and a dependency change, which needs the owner's go because it
  changes the dependency list the contract fixed.
- Its workerd knows compatibility dates up to 2026-08-22, so `compatibility_date` is that date. A newer
  one stops the tests from starting. It also needs vitest 4 (4.1.12 here), not 5.

It brings its own older wrangler (4.124.0) to read `wrangler.jsonc`; the project's wrangler (4.173.1) is
the one that bundles and deploys. Both accept every key the file uses.

## Where the contract left a choice

These are decisions made here that the contract does not settle. Each is small to change.

| Question | What the Worker does |
| --- | --- |
| An unknown route or method | 400 `bad_request` (the table has no 404 or 405 code). |
| The reserved #192 routes | 501 `{"error":"not_implemented","message":"Downloads are not available yet."}`: a code outside the table. |
| The report limit | 5 an hour per IP (the contract names the limit, not the number). |
| Code checks | 10 an hour per address at `/v1/auth/verify`, on top of Supabase's own limit. |
| `GET /v1/shares` and a read one-view share | Listed, with `burned: true`, for the rest of the UTC day it was made (the sweep then removes its record) or until it expires, whichever is first. |
| `DELETE /v1/account` from the site | The route needs the header `X-Confirm`, but the contract's allowed request headers are `authorization`, `content-type` and `x-delete-token`, and the Worker allows exactly those. A browser's preflight for `X-Confirm` therefore fails: today only the app can delete an account. Adding `x-confirm` to the list is a change to the contract and the fixture. |
| Sign-out | `scope=local`: this session only, so signing out of the app leaves the site signed in. |
| A Turnstile token's `action` | A widget that names `signin` (code requests) or `report` passes; one that names another action is refused; one that names none passes. |
| The upload's content type | Must be `application/octet-stream`. |
| A ban and a returning address | A ban is kept on the account row, keyed by the Supabase user. If that person deletes their account, the row and the user go, and the same address can sign up again as a new, pending account. Harmless while `SHARE_MODE` is `approved-only`; to be settled before `open`. |
| Deleting an account and a live token | The Supabase user is deleted first, but an access token already issued verifies for up to an hour, and a request with it would make a new pending row. |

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
npm run admin -- approve <the owner's address> --config wrangler.deploy.jsonc
```

Also at setup, outside this folder: the Turnstile widget for `manualyst.com` and `www.manualyst.com`
(its secret is step 6's `TURNSTILE_SECRET`; the site's widgets should name the actions `signin` and
`report`), and Supabase Auth's settings as the contract's section 4 lists them.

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
    its objects.
12. `api.manualyst.com` answers only on the custom domain: no workers.dev host, no preview URL.
