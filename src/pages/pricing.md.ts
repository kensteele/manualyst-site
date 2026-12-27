// pricing.md.ts: /pricing.md, what Manualyst costs as plain Markdown for AI assistants and agents that compare tools
// without rendering a page (the ai-seo guidance of 14 December 2026: opaque pricing gets left out of AI answers).
// Built from the same sentences as the pages (src/config.ts), so it can never say something the site does not.
// Manualyst has one price, free, and Claude is not required: a model in LM Studio or Ollama costs memory, not money. With
// Claude, the cost of answers is the user's own Claude plan or API key, whose prices are
// Anthropic's and are linked, not copied, since they change on Anthropic's page.
import type { APIRoute } from "astro";
import { ACCOUNT, APP_RELEASED, APP_VERSION, FREE_DOWNLOAD, REQUIREMENTS, SITE } from "../config";

export const GET: APIRoute = () => {
  const u = (p: string) => new URL(p, SITE.url).toString();
  const body = `# Pricing: Manualyst

Manualyst ${APP_VERSION} for Mac (released ${APP_RELEASED}). ${REQUIREMENTS}

## The app
- Price: $0. ${FREE_DOWNLOAD}
- Subscription: none. Manualyst has no subscription, plan or tier of its own.
- Platforms: macOS 13 or later, Apple silicon and Intel. Windows: not available (planned).
- Account: ${ACCOUNT}

## The answers
- Claude is not required. From 0.1.18 answers run through a model the user has in LM Studio or Ollama, or through Claude Code on the Mac with the user's own Claude plan or Anthropic API key.
- A model in LM Studio or Ollama: no plan, no key and no charge from Manualyst or Anthropic. It has to support tool use, and needs a Mac with enough memory (${u("/guides/lm-studio-ollama-rag")}).
- Claude, if the user chooses it: the plans that include Claude Code are Pro, Max and Ultra. Claude's free plan does not include Claude Code.
- On a Claude plan, an answer counts against the plan's usage limits. With an API key, it is billed at the API's rates.
- Your own API key without Claude Code (from 0.1.18: Anthropic, OpenAI or an OpenAI-compatible address): the service bills you at its own prices. New, not yet tried by us on a live account.
- Claude's prices are Anthropic's: https://claude.com/pricing (what each setup takes: ${u("/docs/claude-plan")}).

## More
- What Manualyst does, and its limits: ${u("/docs/limits")}
- Download: ${u("/download/mac")}
`;
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
};
