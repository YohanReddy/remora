import { CONTENT_SIGNAL } from "@/lib/discovery";
import { absUrl } from "@/lib/site";
import { SITEMAP_IDS } from "../sitemap";

const HEAVY_BOTS = ["AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "PetalBot", "Bytespider", "DataForSeoBot", "BLEXBot", "serpstatbot", "Barkrowler"];

/**
 * robots.txt, hand-written so it can carry a Content-Signal line (Next's robots metadata type has no
 * field for it). Content-Signal sits inside the `User-Agent: *` group, as in Cloudflare's managed robots.txt.
 */
export function GET() {
  const body = [
    "User-Agent: *",
    `Content-Signal: ${CONTENT_SIGNAL}`,
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /account",
    "Disallow: /admin",
    "Disallow: /login",
    // Filter combinations (?category=…&level=…) are endless and each one renders a page; crawlers get the
    // clean URLs and pagination from the sitemaps and links instead.
    "Disallow: /*?",
    "Allow: /*?page=",
    "Crawl-delay: 2",
    "",
    // SEO and dataset crawlers: no search traffic in return, and they crawl hard.
    ...HEAVY_BOTS.flatMap((ua) => [`User-Agent: ${ua}`, "Disallow: /", ""]),
    ...SITEMAP_IDS.map((id) => `Sitemap: ${absUrl(`/sitemap/${id}.xml`)}`),
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
