// pricing.md.ts: /pricing.md, what Manualyst costs as plain Markdown for AI assistants and agents that compare tools
// without rendering a page (the ai-seo guidance of 14 December 2026: opaque pricing gets left out of AI answers).
// Built from the same sentences as the pages (src/config.ts), so it can never say something the site does not.
// Manualyst has one price, free; the cost of answers is the user's own Claude plan or API key, whose prices are
// Anthropic's and are linked, not copied, since they change on Anthropic's page.
import type { APIRoute } from "astro";
import { APP_RELEASED, APP_VERSION, REQUIREMENTS, SITE } from "../config";

export const GET: APIRoute = () => {
  const u = (p: string) => new URL(p, SITE.url).toString();
  const body = `# Pricing: Manualyst

Manualyst ${APP_VERSION} for Mac (released ${APP_RELEASED}). ${REQUIREMENTS}

## The app
- Price: $0. A free download for a free Manualyst account (an email address and the 6-digit code sent to it).
- Subscription: none. Manualyst has no subscription, plan or tier of its own.
- Platforms: macOS 13 or later, Apple silicon and Intel. Windows: not available (planned).
- Account: running the app needs no Manualyst account; downloading it, updating it and sharing a page do.

## The answers
- Answers run through Claude Code on the Mac, with the user's own Claude plan or Anthropic API key.
- Claude plans that include Claude Code: Pro, Max or Ultra. Claude's free plan does not include Claude Code.
- On a Claude plan, an answer counts against the plan's usage limits. With an API key, it is billed at the API's rates.
- Claude's prices are Anthropic's: https://claude.com/pricing (what each setup takes: ${u("/docs/claude-plan")}).

## More
- What Manualyst does, and its limits: ${u("/docs/limits")}
- Download: ${u("/download/mac")}
`;
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
};
