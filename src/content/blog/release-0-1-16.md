---
title: "0.1.16: download without an account"
description: "With the 0.1.16 release the Mac download is one click and updates need no account, the phone link is shown once it works, and the app's import menu takes zip files."
pubDate: 2026-12-16
tags: ["Releases"]
draft: false
ogAlt: "0.1.16: download without an account"
---

From the 0.1.16 release, downloading Manualyst and updating it need no account. The download is one click, the
update check is the same request from every copy of the app, and the phone link is shown once it works.

A download link is good for ten minutes and is counted once, with nothing in the count that says who used it.
One network address can make at most 60 links an hour, for downloads and updates together. The only feature that
still uses a Manualyst account is **Share link**.

If you have 0.1.11 to 0.1.15, the app offers this update once you are signed in to your Manualyst account: choose
**Download and Install**. Or download 0.1.16 once from the [download page](/download/mac), with no account, and
replace the app. If you have 0.1.10 or earlier, the app cannot find this update, so download it once. Your library
and chats are kept.

## The download is one click

From 0.1.11 to 0.1.15 the download page asked you to sign in first. It now has two links, one for Apple silicon
and one for Intel, and each starts the download of the newest release.

The app checks for updates once a day at launch, and when you choose **Check for Updates...** in its menu. The request
carries one fixed program name, `Manualyst-setup`, and no token, no cookie, no app version and no word on which Mac
you have. If you are signed in to a Manualyst account for Share link, the check does not read it. The service
answers from the published release and writes nothing to its database.

Nothing is downloaded until you choose **Download and Install**. The app then asks for the release's update file,
and the link in it holds a random value that names only that link. macOS's own networking fetches the update, and
it names the app, its version and the macOS networking versions, as any Mac app's download does.
[Installing Manualyst on a Mac](/docs/install-mac#updates) has the steps.

On December 16, 2026, two signed test builds ran the whole update with no account, against a stand-in of the service.
A link that had ended and a zip one byte too long were each refused, and nothing was installed. The right zip was
installed, and the app came back as the newer version.

For each link that is used, the service keeps the version, the file, the time, whether the download page, the app
or something else fetched it, and the link's random value with its expiry, so that a resumed download counts
once. It keeps no account and no network address with them, and deletes the row after 12 months. To hold one
address to 60 links an hour it also keeps a keyed hash of that address, usually for about two hours, under a key
that changes every day. [Privacy](/privacy) has the whole list, the service's log included.

## The phone link waits for its address

0.1.15 showed the phone link as soon as it was made. Cloudflare, which carries the link, can take several minutes
to open a new link's address, so a phone that opened it early found nothing there. The app also took the missing
address for a dead link and started over with a new one, which was late too.

Now the dialog says that the address does not answer yet, and you can close it and go on. The app asks the
address every 10 seconds, without the key, and shows the link once your own Manualyst answers there. If the
dialog is closed, a message tells you that the link is ready.

Some networks block these addresses, and then your Mac cannot see the answer. The link is shown after a few
minutes anyway, and says that this computer could not check it. A link that cannot start now says why, also when
Cloudflare refuses because too many were made.

On December 15, 2026, before this release was built, the wait was run through the real Cloudflare on an empty
server. No link was shown until the address answered, and a request without the key was refused. The
next day the link was opened on a real phone over cellular, from a Manualyst started from the source.
[Phone access](/docs/phone) has the steps.

## A zip from the menu opens its preview first

In 0.1.15 you could drop a zip of documents on the Library, but **Import Documents...** did not list it. That item,
in the File menu and under the menu bar icon, now takes zips and caption files (`.vtt` and `.srt`).

A zip opens the same preview as a dropped one: what will be imported, and what is skipped and why. Nothing in it
is imported until you press **Import**, and **Cancel** removes it. The documents go into the project that is open;
with none open, Import makes a new one.

Choose several zips and the app asks about each in turn. Documents chosen along with them start importing at once.

## Guest links are gone

Manualyst no longer makes a guest link, the second link that let someone else read and ask, in the app or from
the source. A guest link made earlier stops working when the Manualyst that made it is restarted. To show someone
a page the assistant made, use [Share link](/docs/share-link), which needs a free Manualyst account that has been
approved.

## Fixed

- `manualyst doctor` and the setup checks no longer print project or document names, a profile's length or your
  home folder. `manualyst doctor --names` says which project or document a note is about.
- A file that is too large to import now always says so, also from the app's menu.

## Known limits

- How long a new phone link takes is Cloudflare's: several minutes, sometimes longer. Cloudflare also limits how
  often a new link can be made. The phone link needs its free program `cloudflared`.
- The update test ran against a stand-in. 0.1.16 reads the newest release and its update files from the real service,
  but the next release will be the first one it installs from there.
- Zips from the menu were tested with stand-ins for the macOS file window, not yet by hand in the installed app.
- At most four zips wait for your answer at a time. A zip over 300 MB is refused: unzip it and choose the folder.
- Windows and Linux come later.

[What's new](/whats-new) has every release in short.
