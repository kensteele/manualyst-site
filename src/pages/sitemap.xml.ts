// sitemap.xml.ts: every public page, built from the page files so a new page is listed by itself.
import type { APIRoute } from "astro";

const files = import.meta.glob("./**/*.{astro,md}");
const paths = Object.keys(files)
  .map((f) => f.replace(/^\.\//, "/").replace(/\.(astro|md)$/, "").replace(/\/index$/, "") || "/")
  .filter((p) => p !== "/404")
  .sort();

export const GET: APIRoute = ({ site }) => {
  const urls = paths.map((p) => `  <url><loc>${new URL(p === "/" ? "/" : p, site)}</loc></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
