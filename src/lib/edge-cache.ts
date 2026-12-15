import { prefersMarkdown } from "./agent";
import { isBlockedClient } from "./bots";
import { CDN_KEY_PARAM, COUNTRY_COOKIE, isCdnCacheable, SESSION_COOKIES } from "./cdn";

/**
 * Edge cache for signed-out pages, in front of the app on Cloudflare Workers (src/worker.ts). It does what
 * Vercel's CDN did for us: a public page renders at most once per hour (detail pages once a day) per country,
 * however many visitors and crawlers ask for it, so crawlers can't run up CPU time or database load.
 *
 * Uses the Workers Cache API, which is per data center and only works on a custom domain (not *.workers.dev).
 */

declare const __BUILD_ID__: string | undefined;
/** Set at build time (vite.config.ts); absent under tests. */
const BUILD_ID = typeof __BUILD_ID__ === "undefined" ? undefined : __BUILD_ID__;

const HOUR = 3600;
const DAY = 24 * HOUR;

/** Single job and company pages: there are ~200K of them and crawlers walk them all, so each is kept a day. */
const LONG = /^\/(?:job\/|jobs\/company\/|startups\/company\/)/;

/** Seconds to keep a signed-out response for this path, or 0 to not cache it. */
export function edgeTtl(pathname: string): number {
  // Preview images are the same for everyone and costly to draw.
  if (pathname === "/opengraph-image" || pathname.includes("/opengraph-image")) return DAY;
  // Sitemaps list up to 40,000 URLs each and are rebuilt from the database on every fetch.
  if (pathname.startsWith("/sitemap/")) return 6 * HOUR;
  if (!isCdnCacheable(pathname)) return 0;
  return LONG.test(pathname) ? DAY : HOUR;
}

function cookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
}

/** The cache key, or null when this request must render fresh (signed in, not a GET, not a cached path). */
export function edgeCacheKey(req: Request): Request | null {
  if (req.method !== "GET") return null;
  const url = new URL(req.url);
  const ttl = edgeTtl(url.pathname);
  if (!ttl) return null;
  const cookies = req.headers.get("cookie");
  if (SESSION_COOKIES.some((name) => cookie(cookies, name) !== undefined)) return null;
  // Same split as src/proxy.ts: pages vary by the visitor's picked country and by HTML vs Markdown; preview
  // images and sitemaps don't vary by either.
  if (isCdnCacheable(url.pathname)) {
    const country = cookie(cookies, COUNTRY_COOKIE) ?? "xx";
    url.searchParams.set(CDN_KEY_PARAM, /^[a-z]{2}$/i.test(country) ? country.toLowerCase() : "xx");
    if (prefersMarkdown(req.headers.get("accept"))) url.searchParams.set("_md", "1");
  }
  // Cached HTML names this build's hashed JS/CSS files, so an entry from an older build must never be served.
  if (BUILD_ID) url.searchParams.set("_build", BUILD_ID);
  url.searchParams.sort();
  return new Request(url.toString(), { method: "GET" });
}

type Ctx = { waitUntil(promise: Promise<unknown>): void };

/** Serve from the edge cache, or render and store a copy for the next visitor. */
export async function withEdgeCache(req: Request, ctx: Ctx, render: () => Promise<Response>): Promise<Response> {
  // Bots never get a page, cached or not (src/proxy.ts blocks them on a render; this covers cache hits).
  if (isBlockedClient(req.headers)) return render();
  const key = edgeCacheKey(req);
  const cache = typeof caches === "undefined" ? undefined : (caches as unknown as { default?: Cache }).default;
  if (!key || !cache) return render();

  const hit = await cache.match(key);
  if (hit) {
    const res = new Response(hit.body, hit);
    res.headers.set("X-Edge-Cache", "HIT");
    return res;
  }

  const res = await render();
  // Only successes that set no cookie. The app's own Cache-Control is ignored here on purpose: every page reads
  // cookies, so vinext marks them all `private, no-store`, but a signed-out render of these paths is the same for
  // everyone from one country (signed-in requests never get this far). That header still goes to the browser.
  if (res.status !== 200 || res.headers.has("Set-Cookie") || !res.body) return res;

  const [forClient, forCache] = res.body.tee();
  const stored = new Response(forCache, res);
  stored.headers.set("Cache-Control", `public, max-age=${edgeTtl(new URL(req.url).pathname)}`);
  ctx.waitUntil(cache.put(key, stored));

  const out = new Response(forClient, res);
  out.headers.set("X-Edge-Cache", "MISS");
  return out;
}
