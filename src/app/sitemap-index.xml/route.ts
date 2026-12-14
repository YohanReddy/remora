import { absUrl } from "@/lib/site";
import { SITEMAP_IDS } from "../sitemap";

/**
 * Sitemap index, served at /sitemap.xml through a rewrite in next.config.ts (that path is reserved for
 * app/sitemap.ts, which only serves the split files at /sitemap/{id}.xml). Many tools look for /sitemap.xml first.
 */
export function GET() {
  const body = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...SITEMAP_IDS.map((id) => `<sitemap><loc>${absUrl(`/sitemap/${id}.xml`)}</loc></sitemap>`),
    `</sitemapindex>`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
