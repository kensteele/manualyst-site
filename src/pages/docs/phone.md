---
layout: ../../layouts/Doc.astro
title: "Phone, tunnel and guest links"
description: "Reach Manualyst's web UI from a phone through a private link, and share a guest link safely."
---

This works from the source today ([quick start](/docs/quick-start)); the downloadable Mac app does
not open a phone link yet. The source is not public yet; a public source release is planned.

The web UI listens on `127.0.0.1` only, so by default it is reachable from your own computer and
nothing else.

## A private link for your phone

```bash
npm run tunnel                # a public link through a Cloudflare quick tunnel
```

This needs `cloudflared` (`brew install cloudflared`, or the setup utility). It prints a link with a
key in it. The first time you open it, the key becomes a cookie and the address becomes clean; every
request without the key is refused. Treat the whole link like a password. A quick tunnel's address
changes on every run and stops working when the server stops.

The tunnel closes after 12 hours by default and the server keeps running on your computer.
`--tunnel-hours <n>` changes that, and `--keep-open` leaves it open until you stop the server. If
the tunnel drops, it comes back with the same keys and a new address.

## A guest link

The tunnel also prints a guest link with its own key, for someone who should read and ask but not
change anything: family, a technician, a colleague. A guest can read the projects, their documents
and saved chats, start a chat of its own and ask in it, fork a chat, and view and download the pages
the assistant writes. A guest cannot import, change or delete anything, attach files, use the web or
publish. Your own chats are read-only to a guest.

A guest's questions run on your Claude subscription. The profile is not shown to a guest, but the
assistant answers from it, so leave out of the profile anything a guest must not learn.

## Install it on a phone, read offline

The project menu has **Install as an app** (Chrome and Edge; on an iPhone use Share, then Add to
Home Screen). Chats, pages and figures opened on that device stay readable without a connection;
asking needs one. This was checked in desktop Chrome; a real phone in airplane mode is still to check. Because a quick tunnel's address changes every run, install from a stable address.

> **The tunnel is for you and people you trust.** Anyone with the full link can use your Claude
> subscription and read and change your library. Stop the tunnel when you are done.
