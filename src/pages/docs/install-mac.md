---
layout: ../../layouts/Doc.astro
title: "Installing Manualyst on a Mac"
description: "How to install and open Manualyst on a Mac, and how it updates itself."
# From the app's docs/install-macos.md (app b2c782bc); "No account is needed." at step 1 is the site's.
# The opening sentence and the Questions before Sources are the site's too (scripts/sync-docs.mjs).
source: "Checked against Apple's pages on 29 November 2026."
---

Manualyst needs a Mac with macOS 13 or later, with Apple silicon or Intel. Installing it takes three steps,
and its updates then install from the app:

1. Download the `.dmg` for your Mac from manualyst.com/download/mac: `arm64` for Apple silicon
   (M1 and later), `x64` for Intel. (Apple menu > About This Mac: a **Chip** is Apple silicon, a
   **Processor** is Intel.) No account is needed.
2. Open the `.dmg` and drag Manualyst to the Applications folder.
3. Double-click Manualyst in Applications.

From version 0.1.1 Manualyst is signed with an Apple Developer ID and notarized by Apple: Apple
has checked it for malicious software, so your Mac opens it without Open Anyway or any change in
System Settings. The first time, macOS may ask "Manualyst is an app downloaded from the Internet.
Are you sure you want to open it?": click **Open**. It does not ask again.

Updating from 0.1.0 is the same: drag the new Manualyst to Applications and replace the old one.
Your library and chats are kept (they are not inside the app; see below).

## The first time Manualyst opens

Manualyst opens on its setup screen. It checks the PDF text tools and asks who answers. One way is enough, and
Claude is not required:

- **A model in LM Studio or Ollama**, with the program running and a model that supports tool use. It takes no plan and
  no key. [What the model needs, and the steps](/guides/lm-studio-ollama-rag).
- **The key in your environment**, or **a key you type**: a service that you have an API key for (new, and not yet
  tried by us on a live account). It bills you.
- **Your Claude subscription**, through Claude Code. Setup can install it and sign you in through your browser.

Choose one and its model, press **Use this as my default**, then **Open Manualyst**. For a key in your environment, press
its **Use** button first. A key you type goes into Manualyst's Settings, which Setup opens for you. Or press **Later**,
then **Open Manualyst**: you can import and search documents without any model. If something else is missing, its row says
what is wrong, and a **Fix** button does it for you where Manualyst can.

If you choose another way and Claude Code is not installed or is signed out, Claude Code is turned off, and Setup says
so. It stays off, also when you sign in to it later in Terminal, until you turn it on in Settings or choose it in Setup.
If it is signed in, Setup shows a ticked box, **Also keep Claude Code for what only it does**, such as figure descriptions
and translation. With the tick, Claude Code can read your documents after an import, also when another model answers. Take
the tick out to keep Claude Code out. You can change who answers at any time in Settings, under **Answering and defaults**.

After an update the app opens as before. It also opens when LM Studio or Ollama is not running; start it to ask. You can
come back to this screen any time from the Manualyst menu > **Setup and Checks...**.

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
its own service (api.manualyst.com) whether a newer release is out. From 0.1.16 the request needs no
account and carries nothing about you or your library. A copy at 0.1.11 to 0.1.15 asks as your
Manualyst account, and asks nothing while signed out: sign in with **Manualyst account** at the
top of Manualyst's window, or download the newest version once and replace the app. Only Share link
uses a free Manualyst account from 0.1.16 on: an email address and the 6-digit code sent to it.

When there is a newer release, Manualyst shows its version and what is new. Manualyst > **Check for
Updates Automatically** turns the daily check off.

If your copy of Manualyst is the signed one from the download page, sits in your Applications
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
macOS networking versions to Manualyst's service, as any Mac app's download does.

A Manualyst opened from anywhere else (a disk image, Downloads), or one your account cannot
replace, offers **Open Download Page** instead, which opens the download page in your browser
after showing you the address; download the new `.dmg` and replace the app as above. A
Manualyst at 0.1.10 or earlier looks for updates where they are no longer published, so it finds
no newer version: download the newest one once from [the download page](/download/mac) and replace
the app.

## If you still have Manualyst 0.1.0

0.1.0 was not signed, so your Mac asked you to confirm it once in System Settings > Privacy &
Security > **Open Anyway** (on macOS 14 Sonoma and earlier, Control-click the app and choose
**Open**). Apple's own warning applies to that step: "Overriding security settings to open an app
is the most common way that a Mac gets infected with malware." The simpler fix now is to
download the newest version, which needs none of it.

If your Mac said 0.1.0 "is damaged and can't be opened", that came from the "quarantine" mark
your Mac puts on everything downloaded with a web browser, on an app that was not signed by a
known developer. Download the newest version instead. A signed and notarized Manualyst never needs
the mark removed; if it says it is damaged, the download is broken: delete it and download it again.

## Questions

### Is Manualyst signed and notarized by Apple?

Yes, from version 0.1.1. It is signed with an Apple Developer ID and notarized by Apple, so it opens
with a double-click. The first time, macOS may ask whether to open an app downloaded from the Internet;
click **Open**.

### Does Manualyst run on an Intel Mac?

Yes. There is a build for Apple silicon (`arm64`) and one for Intel (`x64`), both for macOS 13 or later.
Transcribing recordings and dictating a question need Apple silicon and macOS 14 or later. Docling, and with it
a PDF's tables and figures and the text of scans, needs Apple silicon too: on an Intel Mac PDFs are read as text.

### Do I need Claude to use Manualyst?

No. From 0.1.18 a model in LM Studio or Ollama is enough to finish setup and to ask questions, with no Claude plan and no
API key. The model has to support tool use and fit in your Mac's memory. Some extras stay with Claude Code, such as web lookup
and interactive pages; the setup screen names them.

### Do I need an account to use Manualyst?

No. Downloading and running it need none, and from 0.1.16 neither does updating it. Share link does need a free
Manualyst account: an email address and the 6-digit code sent to it. Your library and chats stay on your Mac.

### How do I update from 0.1.10 or earlier?

Download the newest version once from the download page and replace the app in Applications. Those
versions look for updates where they are no longer published, so they find none. Your library and chats
are kept, since they are not inside the app.

## Sources

- Apple Support, "[Safely open apps on your Mac](https://support.apple.com/en-us/102445)" (published May 27, 2026):
  (notarized apps from identified developers; the
  confirmation the first time an app downloaded from the internet opens; Open Anyway for apps
  that are not).
- Apple, Mac User Guide for macOS Tahoe 26, "[Open a Mac app from an unknown developer](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/26/mac/26)":
  (the Open Anyway steps for 0.1.0 and the malware warning quoted above).
- Apple Developer News, "[Updates to runtime protection in macOS Sequoia](https://developer.apple.com/news/?id=saqachfa)" (August 6, 2024):
  (no Control-click override on macOS 15 and later
  for software that is not signed correctly or notarized).
