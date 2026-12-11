-- 0003_downloads.sql: counting downloads (#192). One download is one signed link that was fetched at
-- least once, however many requests the browser or the updater made for it (a retry, a resume, ranges in
-- parallel). A link is its account, version, file and expiry, so the row holds the expiry and the index
-- makes a second insert for the same link do nothing. Neither the signature nor the link is stored.
ALTER TABLE downloads ADD COLUMN exp INTEGER;
CREATE UNIQUE INDEX downloads_link ON downloads (account_id, version, file, exp);
