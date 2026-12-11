-- 0001_init.sql: the Worker's tables. Times are Unix seconds (UTC). Nothing here ever holds a share's
-- key, a page, a session token or an IP address.

-- One row per signed-in person, keyed by the access token's sub. Kept: the email (for the approval
-- list), the sign-up time, the status and the quota overrides. A NULL override means the default.
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'suspended', 'banned')),
  can_keep INTEGER NOT NULL DEFAULT 0 CHECK (can_keep IN (0, 1)),
  max_share_bytes INTEGER,
  shares_per_day INTEGER,
  max_total_bytes INTEGER,
  uploads_per_minute INTEGER,
  -- Opaque per-account value for signed download links (#192): never the email.
  download_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE INDEX accounts_email ON accounts (email);

-- One row per share. The bytes live in R2 under exp/<id>, or keep/<id> when kept = 1 (no expiry).
-- A row outlives its bytes until the day it was made is over, so the daily count holds after a revoke.
CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  size INTEGER NOT NULL,
  kept INTEGER NOT NULL DEFAULT 0 CHECK (kept IN (0, 1)),
  once INTEGER NOT NULL DEFAULT 0 CHECK (once IN (0, 1)),
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  burned_at INTEGER,
  revoked_at INTEGER,
  bytes_deleted_at INTEGER,
  -- SHA-256 (hex) of the delete token; the token itself is shown once and never stored.
  delete_token_hash TEXT NOT NULL
);
CREATE INDEX shares_account ON shares (account_id, created_at);
CREATE INDEX shares_expiry ON shares (expires_at);

-- Reports outlive the share they name; account_id is filled in when the share was still known.
CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  share_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  account_id TEXT,
  created_at INTEGER NOT NULL
);

-- Sliding-window counters for the limits. key is a SHA-256 of what is counted (an address, an IP,
-- an account), never the value itself; rows older than their window are swept hourly.
CREATE TABLE rate_events (
  key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX rate_events_key ON rate_events (key, at);

-- Reserved for #192: one row per download, counted per account.
CREATE TABLE downloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT NOT NULL,
  version TEXT NOT NULL,
  file TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX downloads_account ON downloads (account_id, at);
