---
layout: ../../layouts/Doc.astro
title: "Installing Manualyst on a Mac"
description: "How to install and open Manualyst on a Mac, and how it tells you about updates."
source: "From the app's docs/install-macos.md, checked against Apple's pages on 2026-11-29."
---

1. Download the `.dmg` for your Mac from manualyst.com/download/mac: `arm64` for Apple silicon
   (M1 and later), `x64` for Intel. (Apple menu > About This Mac: a **Chip** is Apple silicon, a
   **Processor** is Intel.)
2. Open the `.dmg` and drag Manualyst to the Applications folder.
3. Double-click Manualyst in Applications.

From version 0.1.1 Manualyst is signed with an Apple Developer ID and notarized by Apple: Apple
has checked it for malicious software, so your Mac opens it without Open Anyway or any change in
System Settings. The first time, macOS may ask "Manualyst is an app downloaded from the Internet.
Are you sure you want to open it?": click **Open**. It does not ask again.

Updating from 0.1.0 is the same: drag the new Manualyst to Applications and replace the old one.
Your library and chats are kept (they are not inside the app; see below).

## The first time Manualyst opens

Manualyst opens on its setup screen and checks this Mac: the PDF text tools, Claude Code, and
whether you are signed in to Claude. When everything it needs is ready it goes straight on to
its window; otherwise each item says what is wrong, and a **Fix** button does it for you where
Manualyst can (downloading the PDF tools or Claude Code, signing in through your browser). You
can come back to this screen any time from the Manualyst menu > **Setup and Checks...**.

Your library is kept in your user folder under Library > Application Support > Manualyst, never
inside the app, so replacing or removing the app keeps it.

## Updates

Once a day at launch, and whenever you choose Manualyst > **Check for Updates...**, Manualyst asks
GitHub whether a newer release is out. The request carries nothing about you or your library.
When there is one, it shows the version and what is new, and **Open Release Page** opens the
download page in your browser (after showing you the address). It never downloads or installs
anything by itself: you download the new `.dmg` and replace the app as above. Manualyst > **Check
for Updates Automatically** turns the daily check off.

## If you still have Manualyst 0.1.0

0.1.0 was not signed, so your Mac asked you to confirm it once in System Settings > Privacy &
Security > **Open Anyway** (on macOS 14 Sonoma and earlier, Control-click the app and choose
**Open**). Apple's own warning applies to that step: "Overriding security settings to open an app
is the most common way that a Mac gets infected with malware." The simpler fix now is to
download 0.1.1, which needs none of it.

If your Mac said 0.1.0 "is damaged and can't be opened", that came from the "quarantine" mark
your Mac puts on everything downloaded with a web browser, on an app that was not signed by a
known developer. Download 0.1.1 instead. A signed and notarized Manualyst never needs the mark
removed; if 0.1.1 says it is damaged, the download is broken: delete it and download it again.

## Sources

- Apple Support, "Safely open apps on your Mac" (published May 27, 2026):
  https://support.apple.com/en-us/102445 (notarized apps from identified developers; the
  confirmation the first time an app downloaded from the internet opens; Open Anyway for apps
  that are not).
- Apple, Mac User Guide for macOS Tahoe 26, "Open a Mac app from an unknown developer":
  https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/26/mac/26
  (the Open Anyway steps for 0.1.0 and the malware warning quoted above).
- Apple Developer News, "Updates to runtime protection in macOS Sequoia" (August 6, 2024):
  https://developer.apple.com/news/?id=saqachfa (no Control-click override on macOS 15 and later
  for software that is not signed correctly or notarized).
