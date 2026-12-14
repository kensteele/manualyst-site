// seo.ts: structured data (JSON-LD) shared by the pages. Every value here is a fact about the site or
// the released app (README of the app: APP_VERSION in src/config.ts, macOS 13 or later, which its Electron needs, Apple silicon and Intel,
// signed and notarized).
import { APP_IS, SITE } from "../config";

export const ORG_ID = `${SITE.url}/#organization`;
/** The one person behind the app and the blog: the posts' author and the organization's founder are this node. */
export const PERSON_ID = `${SITE.url}/#founder`;

/**
 * The owner as an entity, the same everywhere: a post's byline names him, its BlogPosting's author is this node, and
 * the Organization's founder points to it. Only what the site itself states: his name, that he founded Manualyst
 * and writes its blog. No profile links: the site names none of his accounts.
 */
export const person = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: SITE.owner,
  url: `${SITE.url}/blog`,
  worksFor: { "@id": ORG_ID },
};

export const organization = {
  "@type": "Organization",
  "@id": ORG_ID,
  name: "Manualyst",
  url: SITE.url,
  logo: `${SITE.url}/apple-touch-icon.png`,
  // The same definition as the home page's lede (src/config.ts DEFINITION), said of the maker.
  description: `The maker of Manualyst, ${APP_IS}.`,
  founder: { "@id": PERSON_ID },
};

/**
 * The site's name for Google's site names (developers.google.com/search/docs/appearance/site-names): one WebSite
 * node on the home page (and every other page, which does no harm) whose name is the one the home page's title,
 * lede and og:site_name use, with alternateName in order of preference and url the home page's canonical address.
 */
export const website = {
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  name: "Manualyst",
  alternateName: ["Manualyst app", "Manualyst for Mac"],
  url: `${SITE.url}/`,
  publisher: { "@id": ORG_ID },
  inLanguage: "en",
};

// No SoftwareApplication node (Semrush checklist P1-6, 14 December 2026): Google's software rich result needs an
// aggregateRating or a review, and Manualyst has neither yet, so the item was reported as invalid structured data
// on / and /download/mac. Ratings are never made up; the node comes back only with real ones. The app's facts it
// held (version, macOS 13 or later, Apple silicon and Intel, free, the requirement sentence) stay in the pages' text,
// /llms.txt and /pricing.md.

/**
 * A docs page as a TechArticle: its dates are the git dates of its file (src/lib/doc-dates.ts, held to git log by
 * test/static/docs-dates.test.mjs), never the build's.
 */
export function techArticle(p: { path: string; title: string; description: string; published: string; modified: string }) {
  const url = new URL(p.path, SITE.url).toString();
  return {
    "@type": "TechArticle",
    "@id": `${url}#article`,
    headline: p.title,
    description: p.description,
    url,
    mainEntityOfPage: url,
    datePublished: p.published,
    dateModified: p.modified,
    inLanguage: "en",
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
  };
}

/**
 * A page whose content was last changed on `modified` (the comparison: the day its sources were read). `byFounder`
 * names its author as the Person #founder, as its visible byline does (src/components/Byline.astro).
 */
export function webPage(p: { path: string; name: string; description: string; modified: string; byFounder?: boolean }) {
  const url = new URL(p.path, SITE.url).toString();
  return {
    "@type": "WebPage",
    "@id": url,
    url,
    name: p.name,
    description: p.description,
    dateModified: p.modified,
    inLanguage: "en",
    ...(p.byFounder ? { author: { "@id": PERSON_ID } } : {}),
    publisher: { "@id": ORG_ID },
  };
}

/**
 * A showcase explainer: the page Manualyst wrote about a paper or a patent. `about` is the work it explains;
 * `created` is the day the explainer was built, from its build record (src/content/papers/<slug>.json).
 */
export function explainerWork(p: { path: string; name: string; description: string; created: string; about: object }) {
  const url = new URL(p.path, SITE.url).toString();
  return {
    "@type": "CreativeWork",
    "@id": `${url}#explainer`,
    name: p.name,
    description: p.description,
    url,
    dateCreated: p.created,
    inLanguage: "en",
    // Made in the app (Manualyst, the organization's one product) by one chat; the model is on the page.
    creator: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    about: p.about,
  };
}

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: new URL(it.path, SITE.url).toString(),
    })),
  };
}

export function faqPage(items: { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({
      "@type": "Question",
      name: it.q,
      acceptedAnswer: { "@type": "Answer", text: it.a },
    })),
  };
}

export function graph(nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}
