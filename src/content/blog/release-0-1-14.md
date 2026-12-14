---
title: "0.1.14: chat with a website"
description: "The 0.1.14 release imports a website by crawling it, each page cited with its address, and adds a Website kind, Light, Dark or System appearance and a new look for interactive pages."
pubDate: 2026-12-14
tags: ["Releases", "Citations", "Artifacts"]
draft: false
ogAlt: "0.1.14: chat with a website"
---

The 0.1.14 release, out on December 14, 2026, lets a project read a website. Paste a site's address
and Manualyst crawls its pages into your project, where an answer cites each page with its address.
With it come a Website kind, a choice of Light or Dark for the app, and a new look for interactive
pages.

A crawl reads 25 pages unless you choose more. The crawler it uses, agent-browser, is offered in
**Setup and Checks** and is about 9 MB.

If you have 0.1.11 or later, the app offers this update itself once you are signed in to your
Manualyst account. If you have 0.1.10 or earlier, the app cannot find this update: download 0.1.14
once from the [download page](/download/mac) and replace the app.

## A site's address becomes pages you can ask about

Paste a site's address in the Library or in the New project dialog. A bare address, such as
example.com, crawls the site: 25 pages unless you choose more. When the site has a sitemap, Claude
picks the pages most worth reading. An address with a path imports that one page.

The pages are read into your project, ready for the chat and for the
[document graph](/docs/document-graphs). Each page is cited with its address, so an answer about a
site points at the page it came from, as an answer about a manual points at its printed page.

A site changes after it is read, so its document has **Crawl again**, which brings it up to date.
When the site is rate limiting, Crawl again refuses rather than shrink the document.

The crawl is done by agent-browser, which is not part of the app's own download: **Setup and
Checks** offers it. A second crawler, crawl4ai, is an optional fallback.

## The chat proposes more pages, and you decide

A crawl of 25 pages will not hold everything a large site says. Ask for something the crawled pages
do not cover, and the chat can look at the site's sitemap and propose pages to add.

A proposal is only that. Nothing is added until you press **Add these pages**.

## A project of crawled sites is a Website project

A project made of crawled sites has a kind of its own, Website, as manuals, papers, patents,
recordings and legal papers have theirs. Its answers say that a price or a version is as of the
crawl, and they keep the site's own claims apart from what it documents.

The three buttons of an empty chat are made for a site too: the
[Quick Card, Interactive Guide and Animated Explainer](/docs/interactive-pages).

The project's picture is the site's logo, when the site offers one as a PNG, JPEG or WebP icon.

## Light, Dark or System

The app has an appearance setting: System, Light or Dark.

## Interactive pages get an editorial look

The pages the assistant makes have a new look: warm paper, a serif face and one visual idea per
page. [Interactive pages](/docs/interactive-pages#the-look-from-0114) describes it.

## Fixed

- **Copy link says it copied.** In the Share link dialog the button now reads Copied, and the
  confirmation is no longer hidden behind the dialog.

## Known limits

- A site whose only icon is an SVG keeps the letter picture.
- Windows and Linux come later.

[What's new](/whats-new) has every release in short.
