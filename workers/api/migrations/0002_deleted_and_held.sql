-- 0002_deleted_and_held.sql: what must outlive an account row.

-- A deleted account's id, kept for about two hours: an access token issued before the delete still
-- verifies for up to an hour, and must not make the row again. Swept hourly.
CREATE TABLE deleted_accounts (
  id TEXT PRIMARY KEY,
  deleted_at INTEGER NOT NULL
);

-- A ban or a suspension outlives the account: the SHA-256 (hex) of the address, lower case and
-- trimmed, never the address itself, with the status it holds. A new account for that address starts
-- with that status, and no sign-in code is sent to a banned one. The admin script's unban and
-- unsuspend remove the row.
CREATE TABLE held_addresses (
  hash TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('banned', 'suspended')),
  held_at INTEGER NOT NULL
);
