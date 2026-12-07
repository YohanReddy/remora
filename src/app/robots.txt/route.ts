import { CONTENT_SIGNAL } from "@/lib/discovery";
import { absUrl } from "@/lib/site";
import { SITEMAP_IDS } from "../sitemap";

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
    "",
    ...SITEMAP_IDS.map((id) => `Sitemap: ${absUrl(`/sitemap/${id}.xml`)}`),
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
