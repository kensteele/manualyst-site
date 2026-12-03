---
layout: ../../layouts/Doc.astro
title: "Installing Manualyst on a Mac"
description: "How to install and open Manualyst on a Mac, and how it updates itself."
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

### Audio and video (optional)

To import recordings and YouTube links, the setup screen lists ffmpeg, yt-dlp and Whisper
under Optional, each with a **Fix** button that downloads it. Whisper and its model are about
1.9 GB; the bar shows the download's progress. Whisper runs on Apple silicon Macs with macOS 14
or later only; on another Mac the screen says it is not available.

Speaker labels (who speaks when) are a separate, optional download of about 290 MB that needs
a free Hugging Face account. On the setup screen, press **Set up speaker labels** under Optional.
It explains what is needed before anything runs: make a free account at huggingface.co, accept
the conditions on the model's page (huggingface.co/pyannote/speaker-diarization-community-1), and
sign in once on this Mac in Terminal. Then press **Set up speaker labels** in that box to start.
If you are not signed in yet, the screen shows the exact line to paste into Terminal (the `hf`
program setup has just installed, followed by `auth login`); it asks for an access token from
your Hugging Face settings. If your account has not accepted the model's conditions, the screen
says so. Either way, press the button again afterwards: the second run keeps what it already
installed and only downloads the model. Manualyst never reads or stores your Hugging Face token;
only the model download uses your sign-in.

From a copy of Manualyst's source, the same is `manualyst setup fix speakers` after accepting the
conditions and signing in with `hf auth login`.

## Updates

Once a day at launch, and whenever you choose Manualyst > **Check for Updates...**, Manualyst asks
GitHub whether a newer release is out. The request carries nothing about you or your library.
When there is one, it shows the version and what is new. Manualyst > **Check for Updates
Automatically** turns the daily check off.

If your copy of Manualyst is the signed one from the releases page, sits in your Applications
folder, and your macOS account may replace it there (an administrator account can; a standard
account cannot), it offers **Download and Install**. Nothing is downloaded until you click it. Then it
reads the release's update file, checks that it names exactly the version it showed you and that
version's download for your Mac, and downloads it; the update framework built into the app
(Squirrel.Mac, part of Electron) checks the download against the size and checksum that file lists, and installs it only
if it is signed by the same developer as the Manualyst you have. It asks again before it restarts:
**Restart and Install**, or **Later**, and it installs the next time you quit Manualyst. It does
not restart while an answer is being written, a document uploaded or imported, or a setup check
running; finish those first, then choose Manualyst > **Restart to Install Update...**. If the
install fails, Manualyst says so and opens again as it was. Your library and chats stay as they
are. The download goes through macOS's own networking, which names the app, its version and the
macOS networking versions to GitHub, as any Mac app's download does.

A Manualyst opened from anywhere else (a disk image, Downloads), or one your account cannot
replace, offers **Open Release Page** instead, which opens the download page in your browser
after showing you the address; download the new `.dmg` and replace the app as above. Manualyst
0.1.1 always does this: installing from the app starts with the release after the first one that
has it.

## If you still have Manualyst 0.1.0

0.1.0 was not signed, so your Mac asked you to confirm it once in System Settings > Privacy &
Security > **Open Anyway** (on macOS 14 Sonoma and earlier, Control-click the app and choose
**Open**). Apple's own warning applies to that step: "Overriding security settings to open an app
is the most common way that a Mac gets infected with malware." The simpler fix now is to
download the newest version, which needs none of it.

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
