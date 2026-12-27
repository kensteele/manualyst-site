---
layout: ../../layouts/Doc.astro
title: "Phone access"
description: "Reach Manualyst on your Mac from your own phone through a private, key-protected link: the phone button in the Mac app, or the tunnel from the source."
---

From 0.1.15 the Mac app can make a link to itself for your phone. It is off until you press its button,
and it is for you: whoever has the link can use Manualyst as you.

Manualyst listens on `127.0.0.1` only, so without a link it is reachable from your own computer and
nothing else.

## The phone button

The button is there once `cloudflared`, a free program of Cloudflare's, is installed. To install it, choose
Manualyst > **Setup and Checks...** and, under **Optional**, press **Download cloudflared** (about 20 MB).

1. Press **Phone link** in the top bar. It asks once, then starts the link.
2. Wait for the link. Cloudflare has to open the link's address, and that can take several minutes. From
   0.1.16 the dialog says so until it has, and you can close it and go on: Manualyst tells you when the link
   is ready.
3. The link is shown once its address has answered a check from your Mac (in 0.1.15, at once). It has its
   own **Copy link** and **Turn off**. If your own network blocks that address, your Mac cannot check it: the
   link is then shown after a few minutes anyway, and says that this computer could not check it. A phone on
   cellular may still open it.
4. Open it on your phone. The first time, the key in the link becomes a cookie and the address becomes
   clean; every request without the key is refused.

The link is a Cloudflare quick tunnel, which `cloudflared` opens, so what your phone and your Mac send each
other goes through Cloudflare. While the link is on, the top bar says
**Shared over a tunnel**.

The link closes after 12 hours, when you press **Turn off**, or when you quit the app. The next link has a
new address and a new key.

From 0.1.19 a model you pick for a project at the Mac counts on your phone too. What you pick on the phone counts on that
phone only. [Your defaults](/docs/claude-plan#who-answers-by-default), and whether Claude Code is used at all, are set at the Mac.

## How long a new link takes

We cannot promise a time. A quick tunnel is a free service of Cloudflare's, and Cloudflare opens a new
address when it does: often within minutes, sometimes later. From 0.1.16 the phone button shows the link
once its address answers a check made from your Mac, without the key. (0.1.15 showed it at once, and a
phone that opened it early found nothing.) The check says the address is open; it cannot say what your
phone's network will do.

Cloudflare also limits how often a new link can be made. When it refuses, wait a minute, then try again;
from 0.1.16 Manualyst says that this is the reason.

## From the source

```bash
npm run tunnel                # a public link through a Cloudflare quick tunnel
```

This starts the server with a link and prints it at once, so a new address may not answer for the first
minutes. `--tunnel-hours <n>` changes the 12 hours, and `--keep-open` leaves it open until you stop the
server. If the tunnel drops, it comes back with the same key and a new address. The source is not public yet; a public source release is planned.

## To show someone else

This link is for you alone, and there is no second one for another person. To show someone a page the assistant made, use
[Share link](/docs/share-link).

## Install it on a phone, read offline

The project menu has **Install as an app** (Chrome and Edge; on an iPhone use Share, then Add to
Home Screen; not in the desktop app, which is an app already). Chats, pages and figures opened on that device stay readable without a connection;
asking needs one. This was checked in desktop Chrome; a real phone in airplane mode is still to check. Because a quick tunnel's address changes every run, install from a stable address.

> **The link is for you.** Anyone with the full link can ask through whatever answers for you, a
> model in LM Studio or Ollama, your Claude subscription and, from 0.1.18, a service that you saved a key for, and can read and change your library. Turn it off when you are done.
