---
layout: ../../layouts/Doc.astro
title: "Opening Manualyst on a Mac"
description: "How to open Manualyst the first time while it is not yet signed by Apple."
source: "From the app's docs/install-macos.md, checked against Apple's pages on 2026-11-29."
---

Manualyst is not signed with an Apple Developer ID yet. That only means Apple has not checked it,
so the first time you open it your Mac stops it and asks you to confirm. You do this once; after
that Manualyst opens with a double-click like any other app.

Apple's own warning is worth reading: "Overriding security settings to open an app is the most
common way that a Mac gets infected with malware." Only do the steps below for a copy of
Manualyst you downloaded from its own release page.

## If your Mac will not open Manualyst because Apple could not check or verify it

This is the usual message for an app from an unknown developer. On macOS 15 Sequoia and later
(this includes macOS 26 Tahoe), right-clicking or Control-clicking the app and choosing Open no
longer gets past it. Apple's way is System Settings:

1. Double-click Manualyst once and close the message that appears. (Your Mac has to block it once
   before it offers to open it.)
2. Choose the Apple menu > **System Settings**, then click **Privacy & Security** in the sidebar.
   You may need to scroll down to find it.
3. Scroll down to **Security**. You will see a line saying Manualyst was blocked. Click **Open
   Anyway**. This button is only there for about an hour after you tried to open the app; if it
   is gone, do step 1 again.
4. Enter your login password and click **OK**.
5. When the message comes back, click **Open**.

Your Mac now remembers Manualyst as an exception, so from now on it opens with a double-click.

On macOS 14 Sonoma and earlier you can still Control-click (or right-click) the app, choose
**Open**, then click **Open** in the message.

## If your Mac says Manualyst "is damaged and can't be opened"

In our experience this message, for an app that is not signed by a known developer, comes from
the "quarantine" mark your Mac puts on everything you download with a web browser, not from a
broken file, and System Settings may not offer Open Anyway for it. Removing the mark from
Manualyst lets it open.

1. Move Manualyst to your Applications folder, if it is not there yet.
2. Open Terminal (Applications > Utilities > Terminal), type this line exactly, and press Return:

   ```
   xattr -dr com.apple.quarantine /Applications/Manualyst.app
   ```

3. Double-click Manualyst again. If your Mac now says it could not check or verify it, follow the
   section above.

In plain words: `xattr` changes a file's extra labels, `-d com.apple.quarantine` removes the
"downloaded from the internet" label, and `-r` does it for everything inside the app. It changes
nothing else, and it applies only to Manualyst.

If Manualyst's setup already runs on this Mac (for example to set up a second copy, or from a
terminal where the `manualyst` command is installed), it can do the same for you, and asks first:

```
manualyst setup clear-quarantine /Applications/Manualyst.app --yes
```

If Manualyst still says it is damaged after that, the download may really be broken: delete it
and download it again.

## The first time Manualyst opens

Manualyst opens on its setup screen and checks this Mac: the PDF text tools, Claude Code, and
whether you are signed in to Claude. When everything it needs is ready it goes straight on to
its window; otherwise each item says what is wrong, and a **Fix** button does it for you where
Manualyst can (downloading the PDF tools or Claude Code, signing in through your browser). You
can come back to this screen any time from the Manualyst menu > **Setup and Checks...**.

Your library is kept in your user folder under Library > Application Support > Manualyst, never
inside the app, so replacing or removing the app keeps it.

## When this goes away

Once Manualyst is signed with an Apple Developer ID and notarized by Apple, none of this is
needed: it will open like any app from the internet, with one "Are you sure?" the first time.

## Sources

- Apple, Mac User Guide for macOS Tahoe 26, "Open a Mac app from an unknown developer":
  https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/26/mac/26
  (the steps above, the "about an hour" limit, the login password, the malware warning quoted at
  the top, and the app being saved as an exception).
- Apple Support, "Safely open apps on your Mac" (published May 27, 2026):
  https://support.apple.com/en-us/102445 (try to open the app first, then Privacy & Security >
  Open Anyway; an app that "has been modified or damaged" is reported as one that can't be opened).
- Apple Developer News, "Updates to runtime protection in macOS Sequoia" (August 6, 2024):
  https://developer.apple.com/news/?id=saqachfa ("In macOS Sequoia, users will no longer be able
  to Control-click to override Gatekeeper when opening software that isn't signed correctly or
  notarized.").
- `man xattr` on macOS 26.7 for what `-d` and `-r` do. Apple's support pages do not describe
  removing the quarantine mark; it is the standard fix for the "damaged" message on an unsigned
  download, and setup only offers it for an app folder you name.
