import { CONTENT_SIGNAL } from "@/lib/discovery";
import { absUrl } from "@/lib/site";
import { SITEMAP_IDS } from "../sitemap";

/**
 * Crawlers that read every page and send no one back: AI training crawlers, and SEO and dataset crawlers. They
 * were most of the crawl that used up the plan's function CPU; src/lib/bots.ts also turns them away.
 */
const NO_RETURN_BOTS = [
  "GPTBot", "ClaudeBot", "anthropic-ai", "CCBot", "Google-Extended", "Applebot-Extended", "PerplexityBot", "Bytespider", "Amazonbot", "meta-externalagent", "cohere-ai",
  "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "PetalBot", "DataForSeoBot", "BLEXBot", "serpstatbot", "Barkrowler",
];

/**
 * robots.txt, hand-written so it can carry a Content-Signal line (Next's robots metadata type has no
 * field for it). Content-Signal sits inside the `User-Agent: *` group, as in Cloudflare's managed robots.txt.
 *
 * Search engines and the bots that answer people's questions (ChatGPT, Claude, Perplexity) may read every public
 * page; that's where visitors come from.
 */
export function GET() {
  const body = [
    "User-Agent: *",
    `Content-Signal: ${CONTENT_SIGNAL}`,
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /account",
    "Disallow: /admin",
    "Disallow: /dashboard",
    "Disallow: /login",
    // Filter combinations (?category=…&level=…) are endless and each one renders a page; crawlers get the
    // clean URLs and pagination from the sitemaps and links instead.
    "Disallow: /*?",
    "Allow: /*?page=",
    "",
    ...NO_RETURN_BOTS.flatMap((ua) => [`User-Agent: ${ua}`, "Disallow: /", ""]),
    ...SITEMAP_IDS.map((id) => `Sitemap: ${absUrl(`/sitemap/${id}.xml`)}`),
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
