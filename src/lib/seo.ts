// seo.ts: structured data (JSON-LD) shared by the pages. Every value here is a fact about the site or
// the released app (README of the app: APP_VERSION in src/config.ts, macOS 13 or later, which its Electron needs, Apple silicon and Intel,
// signed and notarized).
import { APP_RELEASED, APP_VERSION, SITE } from "../config";

export const ORG_ID = `${SITE.url}/#organization`;
export const APP_ID = `${SITE.url}/#app`;

export const organization = {
  "@type": "Organization",
  "@id": ORG_ID,
  name: "Manualyst",
  url: SITE.url,
  logo: `${SITE.url}/apple-touch-icon.png`,
  founder: { "@type": "Person", name: SITE.owner },
};

export const website = {
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  name: "Manualyst",
  url: SITE.url,
  publisher: { "@id": ORG_ID },
  inLanguage: "en",
};

export const softwareApplication = {
  "@type": "SoftwareApplication",
  "@id": APP_ID,
  name: "Manualyst",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "macOS 13 or later (Apple silicon and Intel)",
  softwareVersion: APP_VERSION,
  datePublished: APP_RELEASED,
  downloadUrl: `${SITE.url}/download/mac`,
  installUrl: `${SITE.url}/docs/install-mac`,
  url: SITE.url,
  description:
    "An assistant for the manuals and documents you import. Every answer cites the page number printed in the document, and Check sources looks up the numbers and quotes on the page they cite.",
  softwareRequirements: "Claude Code signed in with your own paid Claude subscription",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  publisher: { "@id": ORG_ID },
};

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
