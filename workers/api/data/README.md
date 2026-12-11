# data/

`disposable_email_blocklist.conf` is a byte-for-byte copy of the disposable-email-domains project's list.
The Worker refuses a sign-in code, and a new account, for an address on it.

| | |
|---|---|
| Upstream | https://github.com/disposable-email-domains/disposable-email-domains |
| Commit | `b1f44bca6fa9770956651a68d6f55b8f05d1c45a` |
| File | `disposable_email_blocklist.conf` (11,098 domains) |
| sha256 | `24c56d590a66d26d31210c65c1ba91a0fcde04834a0e3c067fe2d8aac869a5df` |
| Licence | CC0 1.0 Universal (public domain): `LICENSE.disposable-email-domains.txt`, copied from the same commit |

To update: replace the file with the upstream one at a newer commit, change the commit and sha256 here and
in `test/node/files.test.mjs`, then run `npm run build:throwaway` and `npm test`.
