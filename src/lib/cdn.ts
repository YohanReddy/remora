/**
 * Query parameter src/proxy.ts adds (by rewrite, never in the browser's URL) to signed-out page requests, so
 * Cloudflare's cache keeps one copy per country. Pages that turn their searchParams into links drop it.
 */
export const CDN_KEY_PARAM = "_cdn";

export function withoutCdnKey<T extends Record<string, unknown>>(params: T): T {
  if (!(CDN_KEY_PARAM in params)) return params;
  const rest = { ...params };
  delete rest[CDN_KEY_PARAM];
  return rest;
}

/** Better Auth's session cookie, plain and with the "__Secure-" prefix it gets over HTTPS. */
export const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

/** Public pages that look the same for every signed-out visitor from one country (next.config.ts header sources). */
export const CDN_CACHEABLE_SOURCES = ["/", "/about", "/job/:path*", "/jobs", "/jobs/:path*", "/startups", "/startups/:path*"];
/** Single job and company pages: there are ~200K of them and crawlers walk them all, so each is kept a day, not an hour. */
export const CDN_LONG_CACHE_SOURCES = ["/job/:path*", "/jobs/company/:path*", "/startups/company/:path*"];
const CDN_CACHEABLE = /^\/(?:$|about$|job\/|jobs(?:$|\/)|startups(?:$|\/))/;
/** Pages that get the per-country cache key. Preview images don't vary by country, so they're cached once. */
export const isCdnCacheable = (pathname: string) => CDN_CACHEABLE.test(pathname) && !pathname.includes("/opengraph-image");

/** Cookie set when a visitor picks "I can work from" themselves. Part of the cache key for signed-out pages. */
export const COUNTRY_COOKIE = "remora-country";
