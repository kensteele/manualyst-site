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

1. Press **Phone link** in the top bar. It asks once, then starts the link.
2. When the link is up it is copied, and shown with its own **Copy link** and **Turn off**.
3. Open it on your phone. The first time, the key in the link becomes a cookie and the address becomes
   clean; every request without the key is refused.

This needs `cloudflared`, a free program of Cloudflare's: the link is a Cloudflare quick tunnel, so what
your phone and your Mac send each other goes through Cloudflare. While the link is on, the top bar says
**Shared over a tunnel**.

The link closes after 12 hours, when you press **Turn off**, or when you quit the app. The next link has a
new address and a new key. A new address can take a minute to work.

## From the source

```bash
npm run tunnel                # a public link through a Cloudflare quick tunnel
```

This starts the server with a link and prints it. `--tunnel-hours <n>` changes the 12 hours, and
`--keep-open` leaves it open until you stop the server. If the tunnel drops, it comes back with the same
keys and a new address. The source is not public yet; a public source release is planned.

## Guest links

Guest links are from the source only. A tunnel started there can also print a guest link, with its own key,
that can read and ask but not change anything.
A guest reads an imported image as its stored copy, which carries no metadata but the color profile,
and cannot download the file the image was imported from.
A guest's questions run on your Claude subscription, and Anthropic's terms say that plan limits "assume
ordinary, individual usage" ([legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)),
so whether a guest link fits them is an open question. Until that is settled,
we do not recommend handing one out. Turn it off with `manualyst access guest revoke --yes`.

## Install it on a phone, read offline

The project menu has **Install as an app** (Chrome and Edge; on an iPhone use Share, then Add to
Home Screen; not in the desktop app, which is an app already). Chats, pages and figures opened on that device stay readable without a connection;
asking needs one. This was checked in desktop Chrome; a real phone in airplane mode is still to check. Because a quick tunnel's address changes every run, install from a stable address.

> **The link is for you.** Anyone with the full link can use your Claude subscription and read and
> change your library. Turn it off when you are done.
