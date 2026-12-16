-- 0005_public_downloads.sql: counting downloads made without an account. As in 0003, one download is one
-- signed link that was fetched at least once, however many requests were made for it. No account is known
-- here, and a row holds no IP address and no hash of one, no user agent, and not the link's signature. The
-- limit on making links (rate_events) keeps a keyed hash of the address for up to two hours, under a key that
-- changes every day; only the service's secret could turn it into an address. Nothing removes a row but its age.
-- link is the random id in the link (its n): it names that one link and nothing else, and the index makes
-- a second insert for the same link do nothing. client is as in downloads: site, app or other.
CREATE TABLE public_downloads (
  id INTEGER PRIMARY KEY,
  version TEXT NOT NULL,
  file TEXT NOT NULL,
  at INTEGER NOT NULL,
  exp INTEGER NOT NULL,
  link TEXT NOT NULL,
  client TEXT NOT NULL
);
CREATE UNIQUE INDEX public_downloads_link ON public_downloads (version, file, exp, link);
CREATE INDEX public_downloads_at ON public_downloads (at);
