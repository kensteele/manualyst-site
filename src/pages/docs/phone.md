---
layout: ../../layouts/Doc.astro
title: "Phone access"
description: "Reach Manualyst's web UI from your own phone through a private, key-protected link (from the source today)."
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

## Guest links

The tunnel can also print a guest link, with its own key, that can read and ask but not change anything.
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

> **The tunnel is for you.** Anyone with the full link can use your Claude subscription and read and
> change your library. Stop the tunnel when you are done.
