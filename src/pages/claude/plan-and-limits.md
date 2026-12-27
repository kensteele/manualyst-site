---
layout: ../../layouts/Guide.astro
title: "Is Claude Code free? Plans, prices and limits, and using Manualyst without it"
metaTitle: "Is Claude Code free? Plans, prices, limits"
description: "Is Claude Code free? No: Claude's free plan does not include it. It comes with paid plans from $20 a month, or runs on API billing. Prices and limits, sourced."
section: "Claude"
published: "2026-12-14"
updated: "2026-12-26"
checked: "14 December 2026"
---

No, Claude Code is not free. Anthropic's setup page says: "The free claude.ai plan does not include Claude Code
access." Claude Code comes with every paid Claude plan, from Pro at $20 a month, or runs on a Claude Console
account that is billed for the tokens it uses. Manualyst is free and does not require
Claude: a model in LM Studio or Ollama can answer. To answer through Claude it needs one of those.

The prices and limits below are from Anthropic's own pages, read on 14 December 2026, mainly its
[pricing page](https://claude.com/pricing). They are US prices, and plans change, so check that page before you
buy.

## Is Claude Code free?

No. Anthropic's [setup page](https://code.claude.com/docs/en/setup) says: "Claude Code requires a Pro, Max,
Ultra, Team, Enterprise, or Console account. The free claude.ai plan does not include Claude Code access." The
pricing page's comparison table says the same, with a No for Claude Code under Free and a Yes under Pro, Max
and Ultra.

On a paid plan there is nothing extra to buy: "Claude Code is included in all paid plans. It shares the same
usage limits as the rest of your plan, so your work in the terminal and your chats draw from one pool."

## How much do Claude's plans cost?

From $0 to $200 a month for one person. These are the pricing page's US prices, before tax:

| Plan | Price | Claude Code | Usage, as Anthropic states it |
| --- | --- | --- | --- |
| Free | $0 | No | Limited, every 5 hours and every week |
| Pro | $20 a month, or $200 a year billed up front ($17 a month) | Yes | The base that the other plans are measured against |
| Max | $100 a month | Yes | 5x Pro, every 5 hours and every week |
| Ultra | $200 a month | Yes | 10x Pro every week; no 5-hour limit for verified accounts |
| Team, standard seat | $20 a seat a month billed annually, $25 monthly | Yes | More than Pro |
| Team, premium seat | $100 a seat a month billed annually, $125 monthly | Yes | 5x more than a standard seat |
| Enterprise | $20 a seat a month plus usage at API rates, billed annually, 20 seats or more | Yes | Billed by use |

Max is monthly only. Anthropic's
[Max plan article](https://support.claude.com/en/articles/11049741-what-is-the-max-plan) says: "The Max plan is
currently available as a monthly subscription only."

## What are the Claude Pro usage limits?

Anthropic gives them as proportions, not as a number of messages. Its
[usage article](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work) says: "Paid
plans have two types of usage limits: a session limit that resets every five hours, and weekly limits that
reset once every week."

The pricing page sets the plans against each other: "Pro gives you at least 5x more usage per 5-hour session
than Free. Max gives you 5x the usage of Pro every 5 hours and every week." It also says why there is no count:
"How much you can do depends on the length and complexity of your conversations, the model you choose, and the
features you use, so there's no fixed message count."

Claude Code shares the allowance: "Your activity across Claude on web, desktop, mobile, Claude Code, and Claude
Duet all draws from the same pool." And the limits can move: "We may adjust usage limits at our discretion to
manage capacity and ensure fair access to all users."

## What happens when I reach a limit?

You wait, upgrade or pay for the extra. The pricing page says: "When you reach a limit, you can wait for it to
reset, move to a higher plan, or, on paid plans, turn on usage credits to keep working at standard API rates."

## Does Claude Code cost money with an API key?

Yes, by the token. Anthropic's [Claude Code page](https://claude.com/product/claude-code) says: "When used with
a Claude Console account, Claude Code consumes API tokens at standard API pricing." Anthropic's
[costs page](https://code.claude.com/docs/en/costs) gives an average across enterprise deployments: "around
$13 per developer per active day and $150-250 per developer per month". Anthropic states it per developer;
what Manualyst's own questions came to is further down.

Three details can surprise a subscriber, all from Anthropic's
[article on Claude Code with a plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan)
and its [Pro plan article](https://support.claude.com/en/articles/8325606-what-is-the-pro-plan):

- **A key in your environment wins.** With an `ANTHROPIC_API_KEY` environment variable set, Claude Code uses the
  key "instead of your Claude subscription", "resulting in API usage charges rather than using your
  subscription's included usage." Manualyst, from 0.1.19, does not pass such a key on to Claude Code.
- **The plan's API credits do not pay for it.** "Monthly API credits included with the Max plan can't be used
  in Claude Code or the Claude apps, including for usage credits."
- **Pro has no API usage.** "The Pro plan does not include API usage through the Claude Console."

## Can I use Claude Code for free, or without a subscription?

Not on Claude's free plan, but without a subscription, yes. The route without one is a Claude Console
account, which Anthropic's [quickstart](https://code.claude.com/docs/en/quickstart) describes as "API access
with pre-paid credits", billed for the tokens used instead of by the month. The pricing page offers the same to subscribers: "For heavy coding sessions, you can also
switch to pay-as-you-go API credits through a Console account."

## Does Manualyst need Claude Code?

No, only if you want Claude to answer.

Manualyst is free, and Claude is not required: from 0.1.18 a model that supports tool use, in LM Studio or Ollama, is enough to set it up and ask questions, with no plan, no key and no charge per answer. If you choose Claude, answers run through Claude Code on your Mac with your own Claude Pro, Max or Ultra plan or an Anthropic API key; Claude's free plan does not include Claude Code.

Manualyst has no plan or subscription of its own. With a [model in LM Studio or Ollama](/guides/lm-studio-ollama-rag) nobody bills
you for an answer; the Mac needs enough memory for it. If you choose Claude, Manualyst starts Claude Code for every answer, so whatever
Claude Code is signed in with pays. On a plan, an answer counts against the plan's usage limits and nothing is billed
per answer. With an API key, the API bills it.

As a size, not a price: two questions about a research paper came to $0.19 and $0.20 at API-equivalent rates,
measured on a Claude subscription. An API key with Manualyst has not been run live, and the app was not
measured on a Team or Enterprise seat. [Your Claude plan, an API key or a local model](/docs/claude-plan) has
every measured run, how a key reaches the Mac app, and what leaves your Mac.

To set Claude Code up, see [Install Claude Code on a Mac](/claude/install-claude-code-mac), or let the setup screen of
Manualyst %APP_VERSION% do it ([download](/download/mac)).

## Questions

### Does Claude Code cost money?

Yes. Claude Code is included in every paid Claude plan, which start at $20 a month for Pro in the US, and it is
not in the free plan. The other way to pay is a Claude Console account, where Claude Code uses API tokens at
standard API pricing. Anthropic's pages, read on 14 December 2026, are the source for both.

### How do I use Claude Code for free?

You can't on Claude's free plan: Anthropic's setup page says the free claude.ai plan does not include Claude
Code access. The lowest-priced plan with Claude Code is Pro, at $20 a month or $200 a year in the US. If you
already pay for Pro, Max or Ultra, Claude Code is included and draws from the same usage as your chats.

### How do I use Claude Code without a subscription?

With a Claude Console account, which Anthropic describes as API access with pre-paid credits. Claude Code then
uses API tokens at standard API pricing, with no monthly plan. Manualyst works this way too, with an Anthropic
API key in Claude Code's own settings, though a paid answer on a key has not been run live.

### How many messages do I get on Claude Pro?

Anthropic gives no number. Its pricing page says there is no fixed message count, because how much you can do
depends on the length and complexity of your conversations, the model and the features you use. What it does
state is relative: Pro gives at least 5x more usage per 5-hour session than Free, with a weekly limit as well.

### Is Manualyst free if I already pay for Claude?

Yes. The app is free and has no subscription of its own, so with Claude Pro, Max or Ultra it adds no cost.
Each answer counts against your plan's usage limits, the same pool as your chats and your other Claude Code
work. The app is a free download, with no account. If you do not pay for Claude,
a model in LM Studio or Ollama can answer instead.
