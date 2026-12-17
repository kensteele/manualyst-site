# Facts ledger: release-0-1-16

App commit: 2329c15 (the 0.1.16 release commit: its version and its notes).
Site commit for the download service: be6953c (`workers/api/src`, the service's code, unchanged at bd34512).
Read on: 2026-12-16, at those two commits. The post was written before the release was uploaded and corrected after it: "The release itself", at the end, has what only the release could show.

The app's files come from Manualyst's own service, and the post links the site's download page.

Short names below: NOTES is the app's `desktop/release-notes/v0.1.16.md` at 2329c15. The ROW names are README.md Status rows at 2329c15: ROW-OPEN is "Downloads and updates without an account", ROW-SIGNIN "Sign in to download", ROW-INSTALL "Install updates from the Mac app", ROW-PHONE "Phone link turned on while the server runs", ROW-BUTTON "Phone link: the button", ROW-GUEST "Guest links off", ROW-FOLDER "Import a folder of documents, or a zip of them", ROW-MENU "Zip and caption files from the Mac app's Import Documents menu" and ROW-DOCTOR "The doctor names nothing". SERVICE is `workers/api/src/releases.mjs` in this repository.

| Fact as written in the post | Source | Status |
| --- | --- | --- |
| Downloading and updating need no account from 0.1.16; only Share link uses one | NOTES, New, first item; ROW-OPEN | verified in repo |
| The update check is the same request from every copy of the app | ROW-OPEN ("the same from every copy of the app"); app 2329c15 desktop/lib/releaseclient.mjs, head comment | verified in repo |
| The phone link is shown once it works | NOTES, Fixes, first item; ROW-PHONE | verified in repo |
| A download link is good for ten minutes | SERVICE `LINK_SECONDS` (600) | verified in repo |
| A link is counted once, and the count does not say who used it | SERVICE `countDownload`; site workers/api/migrations/0005_public_downloads.sql (the columns and the unique index) | verified in repo |
| One network address can make at most 60 links an hour, downloads and updates together | SERVICE `PUBLIC_LINKS_PER_HOUR` and `startPublicLink`, which both routes call; ROW-OPEN | verified in repo |
| 0.1.11 to 0.1.15 offer this update once signed in: Download and Install; or download it once, with no account | NOTES, Download; app 2329c15 docs/install-macos.md, Updates | verified in repo |
| 0.1.10 or earlier cannot find this update: download it once | app 2329c15 docs/install-macos.md, Updates (its last paragraph); README.md, the paragraph on what anyone can install | verified in repo |
| The library and chats are kept | NOTES, Download | verified in repo |
| The download page asked for a sign-in from 0.1.11 to 0.1.15 | ROW-SIGNIN (the files "only for a signed-in Manualyst account"); site src/config.ts, the comment of `downloadsSetting` | verified in repo |
| The page has two links, one for each kind of Mac, and each starts the newest release's download | site src/components/DownloadOpen.astro; SERVICE `publicDownload` (a redirect to the newest release's .dmg for that chip) | verified in repo |
| The check runs once a day at launch and from Check for Updates... | app 2329c15 desktop/lib/updates.mjs, head comment and `launchCheckDue` | verified in repo |
| The request has one fixed program name, Manualyst-setup, and no token, cookie, app version or kind of Mac | app 2329c15 setup/download.mjs `HEADERS`; desktop/lib/releaseclient.mjs, head comment; ROW-OPEN | verified in repo |
| A Manualyst account kept on the Mac is not read for the check | ROW-OPEN ("A kept Manualyst session is never read for it") | verified in repo |
| The service answers from the published release and writes nothing to its database | SERVICE `publicLatest` ("it reads no D1 and no secret") | verified in repo |
| Nothing is downloaded until Download and Install, which asks for the release's update file | app 2329c15 docs/install-macos.md, Updates; ROW-OPEN | verified in repo |
| The link in the update file holds a random value that names only that link | SERVICE `publicFeed` and `publicUrl` ("n is random and names only this link") | verified in repo |
| macOS's own networking fetches the update and names the app, its version and the macOS networking versions | app 2329c15 docs/install-macos.md, Updates; ROW-INSTALL | verified in repo |
| For each link used: the version, the file, the time, what fetched it, the random value and when the link expires; no account and no network address | site workers/api/migrations/0005_public_downloads.sql; SERVICE `countDownload` | verified in repo |
| What fetched it is the download page, the app or something else | site workers/api/src/stats.mjs `CLIENTS` and `downloadClient` | verified in repo |
| The row is deleted after 12 months | site workers/api/src/stats.mjs `KEEP_DAYS` (365) and `sweepStats` | verified in repo |
| A keyed hash of the network address, usually kept about two hours, under a key that changes every day | site workers/api/src/limits.mjs `hitIp` and `sweepEvents` | verified in repo |
| 0.1.15 showed the link at once, a phone that opened it early found nothing, and the app took the missing address for a dead link and started over with another late one | ROW-PHONE; NOTES, Fixes, first item | verified in repo |
| Cloudflare can take several minutes to open a new link's address | NOTES, Fixes, first item. The post gives no other figure for it | verified in repo |
| The dialog says that the address does not answer yet, and can be closed | app 2329c15 public/index.html `drawPhoneDlg` | verified in repo |
| The app asks the address every 10 seconds, without the key, and shows the link only when its own server answers | app 2329c15 lib/phonelink.mjs `PHONE_CHECK_MS` and head comment | verified in repo |
| With the dialog closed, a message says that the link is ready | app 2329c15 public/index.html ("The phone link is ready: press the phone button for it"); ROW-BUTTON | verified in repo |
| When this Mac's network blocks the address, the link is shown after a few minutes and says that this computer could not check it | ROW-PHONE (marked `unchecked`); app 2329c15 public/index.html `drawPhoneDlg`; site src/pages/docs/phone.md for "a few minutes" | verified in repo |
| A link that cannot start says why, Cloudflare's limit on new links included | NOTES, Fixes, first item; ROW-PHONE | verified in repo |
| On 2026-12-15 the wait ran through the real Cloudflare, on an empty server: no link until the address answered, and a request without the key was refused | ROW-PHONE ("Live on an empty server (2026-12-15...)"); `lib/phonelink.mjs`, `lib/tunnel.mjs` and `server/server.mjs` are the same at 27926f2, where this was written down, and at 2329c15 | measured live |
| In 0.1.15 a zip could be dropped on the Library, but Import Documents... did not list it | ROW-FOLDER (its last part); app 678d80e desktop/release-notes/v0.1.15.md, Known limits | verified in repo |
| Import Documents... in the File menu and the menu bar icon lists zips and caption files (.vtt, .srt) | NOTES, New, second item; ROW-MENU; app 2329c15 desktop/lib/menus.mjs | verified in repo |
| The same preview as a dropped zip; nothing in it is imported before Import, and Cancel removes it | NOTES, New, second item; ROW-MENU | verified in repo |
| The documents go into the open project; with none open, Import makes a new one | ROW-MENU | verified in repo |
| Several zips are asked about in turn, and documents chosen with them start at once | NOTES, Fixes, third item; ROW-MENU | verified in repo |
| No guest link is made any more, in the app or from the source; it let someone else read and ask | NOTES, Removed; ROW-GUEST | verified in repo |
| A guest link made earlier stops working when the Manualyst that made it is restarted | app 678d80e server/server.mjs (a new guest key for each start, never kept) and lib/phonelink.mjs (the key is dropped with the link) | verified in repo |
| Share link needs a free account that has been approved | site src/pages/docs/share-link.md, What it needs | verified in repo |
| The doctor and the setup checks no longer print names, a profile's length or the home folder; --names says which | NOTES, Fixes, second item; ROW-DOCTOR | verified in repo |
| A file that is too large to import always says so, also from the menu | NOTES, Fixes, last item | verified in repo |
| How long a new phone link takes, Cloudflare's limit, and cloudflared | NOTES, Known limits | verified in repo |
| The update test ran against a stand-in of the service; 0.1.16 reads the newest release and its update files from the real one; the next release is the first one it can install from there | "The release itself", below; the last part follows from the code, no source says it in words: that a copy is offered only a newer release is app 2329c15 desktop/lib/updates.mjs | verified in repo |
| The menu's zips were tested with stand-ins for the file window, not by hand in the installed app | ROW-MENU ("The real open panel and the app's real window have not been tried") | verified in repo |
| At most four zips wait at a time | NOTES, Known limits; app 2329c15 lib/docnames.mjs `MAX_HELD_ZIPS` | verified in repo |
| A zip over 300 MB is refused; unzip it and import the folder | ROW-MENU (the limit); ROW-FOLDER ("a larger one is unzipped and imported as a folder") | verified in repo |
| Windows and Linux come later | NOTES, Known limits | verified in repo |

## The release itself

Added after the release was published on 2026-12-16, about 16:33 Pacific. RECORD is the release lane's record of the 0.1.16 build (2026-12-16). The post uses the rows marked "yes"; the rest is kept here for whoever checks it.

| Fact | Source | Status | In the post |
| --- | --- | --- | --- |
| Built from app 2329c15, tagged v0.1.16, the commit this ledger was read at | RECORD; the tag in the app's repository | verified in repo | no |
| Both .dmg files were notarized by Apple (Accepted) and stapled | RECORD; `xcrun stapler validate` on the build's two files, run again on 2026-12-16 | verified by re-run (the stapling) | no |
| Manualyst-0.1.16-arm64.dmg: 121,678,358 bytes, sha256 a386de52090a339eb2db25ef8efbd0de2c526a0762bd01ad5617dfdfc4a4aa56 | RECORD; `shasum -a 256 -c` on the build's files, run again on 2026-12-16 | verified by re-run | no |
| Manualyst-0.1.16-x64.dmg: 129,003,613 bytes, sha256 b283aaa3be3c166f31ab64c68a21606fb9c5daef1f4fe985e016eaec24a1de0b | as above | verified by re-run | no |
| The update zips: 117,789,641 bytes (arm64) and 125,113,785 bytes (x64) | RECORD; the sizes of the build's files | verified by re-run | no |
| Both public downloads were fetched back with no account and have the build's sha256 | RECORD | measured live | no |
| 2026-12-16, two signed test builds: with no account, the older one found the newer one, installed it and came back as the newer version | RECORD, the feed test. It runs against a stand-in of the service on the same Mac: app 2329c15 docs/releasing-macos.md, the live check of installing | measured on signed test builds, with a stand-in of the service | yes |
| In that test a link that had ended and a zip one byte too long were each refused, and nothing was installed | RECORD, the feed test | measured on signed test builds, with a stand-in of the service | yes |
| In that test a feed answered 429 and the app said "Too many tries. Try again in 10 minutes."; no request carried an Authorization header | RECORD, the feed test | measured on signed test builds, with a stand-in of the service | no |
| The 0.1.16 code read the newest release and its update files from the real service | RECORD | measured live | yes |
| 2026-12-16: the phone link was opened on a real phone over cellular, and the app opened; it came from a server started from the source at 27926f2 | #19 comment 7780443733 (2026-12-16); RECORD for the source. The phone link's code is the same at 2329c15, see the row on 2026-12-15 above | measured live | yes |

Still open on #19 on 2026-12-16: the menu's zips by hand in the installed app (comment 7785064722), so that line of Known limits stays. Take it out when the comment is ticked.
