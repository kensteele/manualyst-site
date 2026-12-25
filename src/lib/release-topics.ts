// release-topics.ts: for each release post, the pages that own what it added. A release post is a dated record and
// does not try to rank for its features' searches (the Semrush checklist P3-6, 14 December 2026: Keyword Strategy
// Builder pinned 4,340 a month of legal-AI searches on the 0.1.10 post); it links the topic page that does, under
// the post (src/pages/blog/[slug].astro). Every address here must be a built page (test/static/guides.test.mjs).

export const RELEASE_TOPICS: Record<string, { href: string; text: string }[]> = {
  "release-0-1-4": [
    { href: "/docs/recordings", text: "Recordings" },
    { href: "/guides/transcribe-recordings-mac", text: "Transcribe recordings on a Mac" },
    { href: "/docs/check-sources", text: "Check sources" },
  ],
  "release-0-1-5": [
    { href: "/docs/document-graphs", text: "Document graphs" },
    { href: "/docs/other-apps", text: "Use in other apps" },
  ],
  "release-0-1-6": [{ href: "/docs/document-graphs", text: "Document graphs" }],
  "release-0-1-7": [{ href: "/docs/document-graphs", text: "Document graphs" }],
  "release-0-1-8": [
    { href: "/docs/recordings", text: "Recordings and voice input" },
    { href: "/docs/limits", text: "What Manualyst does, and its limits" },
  ],
  "release-0-1-9": [{ href: "/docs/docling", text: "Docling, and pictures as documents" }],
  "release-0-1-10": [{ href: "/docs/legal", text: "Legal document review" }],
  "release-0-1-11": [
    { href: "/docs/share-link", text: "Share link and the Manualyst account" },
    { href: "/guides/transcribe-recordings-mac", text: "Transcribe recordings on a Mac" },
  ],
  "release-0-1-12": [{ href: "/docs/document-graphs", text: "Document graphs" }],
  "release-0-1-13": [
    { href: "/docs/share-link", text: "Share link" },
    { href: "/docs/recordings", text: "Recordings" },
  ],
  "release-0-1-14": [
    { href: "/use-cases/documentation-chatbot", text: "A documentation chatbot for your Mac" },
    { href: "/docs/interactive-pages", text: "Quick Card, Interactive Guide and Animated Explainer" },
  ],
  "release-0-1-15": [
    { href: "/docs/limits", text: "What Manualyst reads, and its limits" },
    { href: "/docs/phone", text: "Phone access" },
    { href: "/docs/document-graphs", text: "Document graphs" },
  ],
  "release-0-1-16": [
    { href: "/docs/install-mac", text: "Install and update on a Mac" },
    { href: "/docs/phone", text: "Phone access" },
  ],
  "release-0-1-17": [
    { href: "/docs/check-sources", text: "Check sources" },
    { href: "/docs/docling", text: "Docling" },
    { href: "/docs/cli", text: "Command line" },
  ],
};
