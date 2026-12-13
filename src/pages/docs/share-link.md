---
layout: ../../layouts/Doc.astro
title: "Share link and the Manualyst account"
description: "Share a page the assistant made through a private, encrypted link that expires, and what the free Manualyst account is for: sharing, downloads and updates."
---

From 0.1.11, a page the assistant made for you (an artifact) can be passed on with a private link.
The page is encrypted on your Mac before it is uploaded, and the key never goes to Manualyst's
service: it is in the link, and in the app on your Mac so that **Copy link** can give you the link
again. The service cannot read the page. Whoever has the link opens the page in a browser, at
manualyst.com, without installing anything.

## What you need

- **A Manualyst account that has been approved.** The account is free: an email address and the
  6-digit code sent to it, with no password. Sharing waits for approval; the Share link dialog says so
  while the account is waiting, and nothing is uploaded until then.
- **From 0.1.13, nothing else.** Share link does not depend on the project's **Offer Publish to
  claude.ai** setting, which is off by default: it is the way to share a page without claude.ai. In
  0.1.11 and 0.1.12 it refused unless that setting was on. A page is still checked before it is
  shared: it must be HTML, and a page that holds an identifier from the project's profile, or that
  cites a document marked not for publishing, is refused.

## Sharing a page

**Share link** is in the viewer of a page the assistant made (beside **Publish**, when the project offers
it), and on the page's row in the Artifacts gallery. Signed out, the dialog first asks for your email address and the code.

- **How long it lasts:** 1 day, 7 days (the default) or 30 days.
- **Only the first view:** tick it, and the link opens once.
- **Copy link** and **Revoke** stay on the page and in the gallery for as long as the link lives.
  Revoking asks the service to delete the stored copy.
- Deleting the chat or the project revokes its links first.

The link has two parts: an address at `manualyst.com/s/` with the link's id, and after `#k=` the key.
A browser never sends the part after `#` to any server. Send the whole link; without the key the page
cannot be opened by anyone, the service included.

## What the other person sees

The link opens a viewer on this website. It fetches the encrypted page, decrypts it in the browser
with the key from the link, and shows it under a banner that says when the link ends, with a
**Report** link.

- The viewer takes the key out of the address bar once the page is open. To pass the page on, send
  the original link, not the tab's address.
- The page runs in a sandbox, apart from this website. It can load code libraries, styles, images and
  fonts from three public hosts (cdnjs.cloudflare.com, cdn.jsdelivr.net and unpkg.com) and from
  nowhere else, and a link inside it opens in a new tab.
- A link that has ended, was revoked, or was opened once already says that the page is gone.
- The viewer needs no account, sets no cookies and is never counted in the site's page visits.

## The Manualyst account

One account serves three things, and nothing else in the app needs it:

- **Updates.** From 0.1.11 the app checks for and downloads updates with the account. Choose
  **Manualyst account** in the menu, or **Sign In...** when the app asks. Signed out, the app asks for
  no updates and says **Sign in to get updates**, at launch at most once in 14 days.
  [Installing Manualyst on a Mac](/docs/install-mac#updates) has the details, and what to do with
  a copy at 0.1.10 or earlier.
- **Downloads.** The [download page](/download/mac) asks you to sign in. A confirmed email address is
  enough; a download does not wait for approval.
- **Share link.** Needs the account approved, as above.

Your library and chats stay on your computer whether you are signed in or not. In the app, the
sign-in is kept in the macOS keychain, or else in a file only your macOS account can read. On this website it is kept in the browser tab and ends when
you close it. Sign out, and **Delete my account**, are on [the sign-in page](/signin);
[Privacy](/privacy#sharing-h) lists what the service keeps.

## Limits for now

- The live service is new: before 0.1.11, sharing was tested against stand-ins only.
- Only pages the assistant made (HTML) can be shared, not a document, a chat or a project.
- A page can be up to 3 MB, and an account can make 100 links a day.
- A link lasts 30 days at most. Only an account we have allowed to can make a link that stays.
- Anyone who has the whole link can open the page until it ends or you revoke it. A page that misuses
  a link can be reported, taken down and its account banned.
