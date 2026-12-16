---
title: "0.1.11: updates through a free account, private links to a page, and names for speakers"
metaTitle: "0.1.11: updates, private links, speaker names"
description: "The 0.1.11 release moves downloads and updates behind a free Manualyst account, shares a page through an encrypted link that expires, works out who is speaking in a recording, and reads a YouTube video's comments."
pubDate: 2026-12-11
updated: 2026-12-16
tags: ["Releases", "Artifacts", "Citations"]
draft: false
ogAlt: "0.1.11: updates through a free account, private links to a page, and names for speakers"
---

From the 0.1.11 release, Manualyst checks for and downloads its updates with a free Manualyst account: an
email address and the 6-digit code sent to it. The same release can share a page the assistant made through
a private link that is encrypted on your computer, work out who "Speaker 1" and "Speaker 2" are in a
recording, and read a YouTube video's comments into a document of their own.

The numbers that matter: a shared link lasts 1, 7 or 30 days and can be limited to the first view. On a
57-minute podcast, naming the speakers got 3 of 3 names right in 6.8 seconds, for what would be $0.17 at
API prices. A video with more than 10,000 comments asks before anything is read.

The release is out on December 11, 2026. If you have 0.1.10 or earlier, the app cannot find this
update: download 0.1.11 once from the [download page](/download/mac) and replace the app.

## Updates and downloads now ask who you are

Until 0.1.10 the app asked a public GitHub repository for updates, with no account. From 0.1.11 the newest
release and its files come from Manualyst's own service, and only for a signed-in account with a confirmed
email address. Choose **Manualyst account** in the menu, or **Sign In...** when the app asks.

Apart from Share link, everything else in the app works without an account, and your library and chats stay on your computer.
Signed out, the app asks the service nothing and says **Sign in to get updates**, at launch at most once in
14 days.

The [download page](/download/mac) works the same way: sign in, then choose the build for your Mac. A
download needs no approval, and an account that is still waiting for approval can download. Each download
link is made for your account and is good for ten minutes.
*Since then (December 16, 2026): from 0.1.16 the download page asks for no account, and neither does an update.*

The app's main process never holds the sign-in. The update check and the installer ask through a child
process and read only its answer. The session is kept in the macOS keychain, or else in a file only your
macOS account can read.
[Installing Manualyst on a Mac](/docs/install-mac#updates) has the steps.

## A shared page is encrypted before it leaves your Mac

**Share link** is beside **Publish** in the viewer of a page the assistant made (an artifact), and on the
page's row in the Artifacts gallery. The page is encrypted on your computer with AES-256-GCM, and only the
encrypted copy is uploaded. The key is made on your Mac and sits in the part of the link after "#", which a
browser never sends to a server. Manualyst's service cannot read the page.

The link opens in a viewer on manualyst.com, which decrypts the page in the browser and shows it in a
sandbox, under a banner with the expiry and a Report link. A link lasts 1 day, 7 days (the default) or 30
days, and can be limited to the first view. You can copy or revoke it from the page at any time; revoking
asks the service to delete the stored copy, and deleting the chat or the project revokes its links.

Sharing needs more than a download does: an account that has been approved, and the project's Publish
setting turned on, which is off by default. A page is checked exactly as Publish checks it, so one that
holds an identifier from the project's profile is refused. [Share link](/docs/share-link) has the details.
*Since then (December 12, 2026): from 0.1.13 Share link works with the project's Publish setting off. It still
needs an approved account, and the page checks are the same.*

## A speaker gets a name by itself only when the transcript shows it plainly

Speaker labels tell the voices in a recording apart as "Speaker 1" and "Speaker 2". Manualyst can now work
out who they are from what is said. Claude reads the transcript and proposes names with the quotes they
rest on, and code then checks every quote against its moment and against whose line it is.

A name is filled in by itself only when the speaker says it, or another speaker says it to them or
introduces them, with every word of the name in a checked quote and no conflict. The rest are suggestions
in **Name speakers**, with links to the moments, to use or dismiss. Names you set are never changed.

In a real run on a 57-minute podcast (Opus 5.5 at medium effort, one run, on a copy of the library), 3 of 3
names were right: the host was named by itself and both guests were suggested, in 6.8 seconds for $0.17.
That cost is what Claude Code reports, API-equivalent; on a subscription it uses your plan instead.

The step runs by itself after an import only for a transcript that fits one run, up to 120,000 characters.
A longer one is offered with its estimate first, about $0.033 per 10,000 characters.

## A video's comments become pages you can cite

Tick **Read its comments** when you import a YouTube video, or choose **Get the comments** on one already
in your library. Nothing is read unless you ask. The comments become their own searchable document, one
thread to a page in YouTube's Top comments order, and an answer cites a thread like any other page.

A time a comment names opens that moment of the recording, when the recording is in the same project. A
video with at most 10,000 comments is read whole; one with more asks first, and at most 100,000 are read.
No model runs for this, and comment ids, channel ids, channel addresses and avatar addresses are never
kept. [Recordings](/docs/recordings) describes both additions.

## Fixed

- When YouTube asks for proof that you are not a bot, Manualyst says so in plain words and what you can do,
  instead of advice about browser cookies.
- A YouTube link whose import failed or was canceled can be added again in the New project dialog. Before,
  nothing happened and nothing was said.
- An import that fails while no list of imports is on screen now says so, and points to the Library.

Recordings and YouTube links added while creating a project, or from its settings, can now also have their
speakers labeled, as in the Library.

## Updating

There is no in-app path from 0.1.10 or earlier, and no bridge release: those copies still ask GitHub and are
never offered this one. Sign in at the [download page](/download/mac), download 0.1.11 once, and replace
the app in Applications. Your library and chats are kept, since they are not inside the app. From then on,
updates install from the app once you are signed in there. [What's new](/whats-new) has every release in short.

## Known limits

- Share links and comments were tested against stand-ins before this release; the live service is new.
- Reading comments has not been run against YouTube itself yet, only against a recorded answer.
- Comment dates are approximate, as YouTube shows them, and reading a video's comments again replaces the
  earlier copy.
- A long recording named in several parts, and the forms in the signed Mac app, have not been tried by hand.
- Windows and Linux come later.

These changes are checked by the test suite, and naming speakers was run for real on the 57-minute podcast.
