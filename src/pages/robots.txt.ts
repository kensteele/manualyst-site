// robots.txt.ts: allow everything but the pages of the sharing service, and point at the sitemap. A shared
// page's address (/s/<id>) and the Report form are never for a crawler; both also carry a robots meta, and
// vercel.json sends X-Robots-Tag for them.
import type { APIRoute } from "astro";
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nDisallow: /s/\nDisallow: /report\nAllow: /\n\nSitemap: ${new URL("/sitemap.xml", site)}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
