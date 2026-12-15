import { CONTENT_SIGNAL } from "@/lib/discovery";

/**
 * robots.txt, hand-written so it can carry a Content-Signal line (Next's robots metadata type has no
 * field for it). Content-Signal sits inside the `User-Agent: *` group, as in Cloudflare's managed robots.txt.
 */
export function GET() {
  // Crawlers used up the hosting plan's function CPU by walking every job page, so for now no crawler is
  // welcome anywhere, and no sitemaps are advertised. To let search engines back in, restore the rules from git.
  // OAI-AdsBot reviews the landing pages of Remora's ChatGPT ads; ads fail review if it is shut out.
  const body = ["User-Agent: OAI-AdsBot", "Allow: /", "", "User-Agent: *", `Content-Signal: ${CONTENT_SIGNAL}`, "Disallow: /", ""].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
