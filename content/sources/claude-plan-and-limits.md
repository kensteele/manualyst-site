# Facts ledger: plan-and-limits

Read on: 2026-12-14

Why this page: /claude/plan-and-limits targets "is claude code free" (Semrush 5,400 a month, KD 25), with "does claude
code cost money", "how to use claude code for free", "can i use claude code for free", "claude pro usage limits" and
"how to use claude code without subscription". It answers the questions; /docs/claude-plan keeps the detail.

Every Anthropic row is copied from the facts sheet `anthropic-claude.md` (read on 2026-12-14 from Anthropic's own
pages, quotes checked against the saved copies); "Sheet 5" means its section 5. Prices are US dollars as the pricing
page was served on that day (the sheet's note to section 5, which also quotes "Prices shown don't include applicable
tax."). SITE is this site's own pages. Short names for URLs:
- PRICING: https://claude.com/pricing
- SETUP: https://code.claude.com/docs/en/setup
- QUICK: https://code.claude.com/docs/en/quickstart
- USAGE: https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work
- MAX: https://support.claude.com/en/articles/11049741-what-is-the-max-plan
- PRO: https://support.claude.com/en/articles/8325606-what-is-the-pro-plan
- PRODUCT: https://claude.com/product/claude-code
- COSTS: https://code.claude.com/docs/en/costs
- CC-PLAN: https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan

| Fact as written on the page | Source (site file and section, or app README row) | Status |
| --- | --- | --- |
| The free plan does not include Claude Code; the accounts that do | Sheet 5, SETUP: "Claude Code requires a Pro, Max, Ultra, Team, Enterprise, or Console account. The free claude.ai plan does not include Claude Code access." | verified on the page |
| The comparison table: No under Free, Yes under Pro, Max and Ultra | Sheet 5, PRICING: "Claude Code / No / Yes / Yes / Yes" (the row for Free, Pro, Max, Ultra; joined; paraphrased on the page) | verified on the page |
| Claude Code is in every paid plan and shares its limits | Sheet 5, PRICING: "Claude Code is included in all paid plans. It shares the same usage limits as the rest of your plan, so your work in the terminal and your chats draw from one pool." | verified on the page |
| Free: $0; limited usage every 5 hours and every week | Sheet 5, PRICING: "Free / $0 / Free for everyone" and "Limited usage / every 5 hours and every week / ..." (plan card, joined; paraphrased) | verified on the page |
| Pro: $20 a month, or $200 a year billed up front ($17 a month) | Sheet 5, PRICING: "Pro / For everyday work / $17 / Per month with annual subscription discount ( / $200 / billed up front). / $20 / if billed monthly." (plan card, joined; paraphrased); PRO: "The Pro plan is available for $20 per month (US), with pricing in your local currency where supported." | verified on the page |
| Max: $100 a month; 5x Pro every 5 hours and every week | Sheet 5, PRICING: "Max / For all-day work / $100 / Per month" and "Everything in Pro, plus: / 5x Pro usage / every 5 hours and every week* / ..." (plan card, joined; paraphrased) | verified on the page |
| Max is monthly only | Sheet 5, MAX: "The Max plan is currently available as a monthly subscription only." | verified on the page |
| Ultra: $200 a month; 10x Pro every week; no 5-hour limit for verified accounts | Sheet 5, PRICING: "Ultra / For your longest tasks / $200 / Per month" and "Everything in Max, plus: / No 5-hour limit / 10x Pro usage / every week* / ..." with the footnote "No 5-hour limit for verified accounts." (joined; paraphrased) | verified on the page |
| Team standard seat: $20 a seat a month annually, $25 monthly; more usage than Pro | Sheet 5, PRICING: "Team / For teams of 2 to 150 / Standard seat / All Claude features, plus more usage than Pro* / $20 / Per seat / month if billed annually. / $25 / if billed monthly." (joined; paraphrased) | verified on the page |
| Team premium seat: $100 annually, $125 monthly; 5x a standard seat | Sheet 5, PRICING: "Premium seat / 5x more usage than standard seats* / $100 / Per seat / month if billed annually. / $125 / if billed monthly." (joined; paraphrased) | verified on the page |
| Team and Enterprise include Claude Code | Sheet 5, PRICING: "Claude Code / Yes / Yes / Yes" (Team, Enterprise self-serve, Enterprise sales-assisted; joined; paraphrased) | verified on the page |
| Enterprise: $20 a seat a month plus usage at API rates, billed annually, 20 seats minimum | Sheet 5, PRICING: "US$20/seat/month + tax, billed annually, 20 seat minimum. Usage cost scales with model and task." (paraphrased) | verified on the page |
| The comparison table's limits: Free limited, Pro 1x, Max 5x, Ultra no 5-hour limit and 10x weekly | Sheet 5, PRICING: "Limit every 5 hours / Limited / 1x / 5x / No 5-hour limit" and "Limit every week / Limited / 1x / 5x / 10x" (joined; paraphrased, Pro written as the base) | verified on the page |
| Two kinds of limit on paid plans | Sheet 5, USAGE: "Paid plans have two types of usage limits: a session limit that resets every five hours, and weekly limits that reset once every week." | verified on the page |
| The plans against each other | Sheet 5, PRICING: "Pro gives you at least 5x more usage per 5-hour session than Free. Max gives you 5x the usage of Pro every 5 hours and every week." (two sentences of a longer quote) | verified on the page |
| No fixed message count | Sheet 5, PRICING: "How much you can do depends on the length and complexity of your conversations, the model you choose, and the features you use, so there's no fixed message count." | verified on the page |
| One pool across the apps and Claude Code | Sheet 5, PRICING: "Your activity across Claude on web, desktop, mobile, Claude Code, and Claude Duet all draws from the same pool." | verified on the page |
| Limits can change | Sheet 5, USAGE: "We may adjust usage limits at our discretion to manage capacity and ensure fair access to all users." | verified on the page |
| At a limit | Sheet 5, PRICING: "When you reach a limit, you can wait for it to reset, move to a higher plan, or, on paid plans, turn on usage credits to keep working at standard API rates." | verified on the page |
| With a Console account, Claude Code is billed at API pricing | Sheet 5, PRODUCT: "When used with a Claude Console account, Claude Code consumes API tokens at standard API pricing." | verified on the page |
| The average cost on the API | Sheet 5, COSTS: "Across enterprise deployments, the average cost is around $13 per developer per active day and $150-250 per developer per month, with costs remaining below $30 per active day for 90% of users." (part quoted) | verified on the page |
| An API key in the environment is used instead of the subscription | Sheet 5, CC-PLAN: "If you have an ANTHROPIC_API_KEY environment variable set on your system, Claude Code will use this API key for authentication instead of your Claude subscription (Pro, Max, Ultra, Team, or Enterprise plans), resulting in API usage charges rather than using your subscription's included usage." (two parts quoted) | verified on the page |
| The Max plan's monthly API credits cannot be used in Claude Code | Sheet 5, CC-PLAN: "Monthly API credits included with the Max plan can't be used in Claude Code or the Claude apps, including for usage credits." | verified on the page |
| Pro does not include API usage | Sheet 5, PRO: "Note: The Pro plan does not include API usage through the Claude Console." | verified on the page |
| The Console account is API access with pre-paid credits | Sheet 5, QUICK (the list of account types): "Claude Console (API access with pre-paid credits)" | verified on the page |
| Pay-as-you-go for subscribers | Sheet 5, PRICING: "For heavy coding sessions, you can also switch to pay-as-you-go API credits through a Console account." | verified on the page |
| The requirements sentence, word for word | SITE src/config.ts `REQUIREMENTS` | verified in repo |
| Manualyst has no plan or subscription of its own; a model in LM Studio or Ollama bills nobody; if you choose Claude, it starts Claude Code for every answer, so whatever Claude Code is signed in with pays | SITE src/pages/docs/claude-plan.md, the opening | verified in repo |
| On a plan an answer counts against the plan's usage limits and nothing is billed per answer; with a key the API bills it | SITE src/pages/docs/claude-plan.md, "Which Claude plans work" and "With an Anthropic API key" | verified in repo |
| Two questions about a research paper: $0.19 and $0.20, API-equivalent, measured on a Claude subscription | SITE src/pages/docs/claude-plan.md, "What it uses: measured runs" and "Which Claude plans work" | verified in repo |
| An API key with Manualyst has not been run live; not measured on a Team or Enterprise seat | SITE src/pages/docs/claude-plan.md, "With an Anthropic API key" and "Which Claude plans work" | verified in repo |
| The Mac app takes an API key through Claude Code's own settings | SITE src/pages/docs/claude-plan.md, "Can the Mac app use an Anthropic API key?" | verified in repo |
| The setup screen can install Claude Code and sign in | SITE src/pages/docs/install-mac.md, "The first time Manualyst opens" | verified in repo |
| With Pro, Max or Ultra, Manualyst adds no cost of its own | SITE src/pages/docs/limits.md, "Is Manualyst free?" | verified in repo |
| The app is a free download, with no account | SITE src/config.ts FREE_DOWNLOAD; src/pages/index.astro FAQ "Does it cost anything?"; read on 2026-12-16 | verified in repo |
