-- 0004_signins.sql: what the owner's stats count (#203). One row per successful sign-in: the account, the
-- time and which client it came from, and nothing else: no IP address and no user agent. A refresh is not
-- a sign-in and writes no row. A download's row gets its client too; it already holds its time (at).
-- Rows of both tables are deleted after 12 months by the hourly sweep, and with their account.
CREATE TABLE signins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  client TEXT NOT NULL CHECK (client IN ('site', 'app', 'other'))
);
CREATE INDEX signins_account ON signins (account_id, at);
CREATE INDEX signins_at ON signins (at);

-- site: the download page sent the tab to the link. app: the app's updater fetched its zip. other: the
-- route could not tell. NULL: a download counted before this column existed.
ALTER TABLE downloads ADD COLUMN client TEXT CHECK (client IN ('site', 'app', 'other'));
CREATE INDEX downloads_at ON downloads (at);
