-- 0002_deleted_and_banned.sql: what must outlive an account row.

-- A deleted account's id, kept for about two hours: an access token issued before the delete still
-- verifies for up to an hour, and must not make the row again. Swept hourly.
CREATE TABLE deleted_accounts (
  id TEXT PRIMARY KEY,
  deleted_at INTEGER NOT NULL
);

-- A ban outlives the account: the SHA-256 (hex) of each banned address, lower case and trimmed, never
-- the address itself. A new account for that address starts banned, and no sign-in code is sent to it.
-- The admin script's unban removes the row.
CREATE TABLE banned_emails (
  hash TEXT PRIMARY KEY,
  banned_at INTEGER NOT NULL
);
