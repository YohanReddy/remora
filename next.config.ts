import type { NextConfig } from "next";
import { CDN_CACHEABLE_SOURCES, CDN_LONG_CACHE_SOURCES, SESSION_COOKIES } from "./src/lib/cdn";

const nextConfig: NextConfig = {
  // Pages are DB-driven and personalised (session, entitlements); we render dynamically and
  // cache at the data layer / CDN instead of adopting Cache Components for now.
  cacheComponents: false,
  partialPrefetching: false,
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
  // Hide the idle Next.js dev indicator (errors still surface).
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // app/sitemap.ts owns the /sitemap.xml name but, with generateSitemaps, only serves /sitemap/{id}.xml.
  // Serve the sitemap index there instead.
  async rewrites() {
    return { beforeFiles: [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      // Pages answer `Accept: text/markdown` with Markdown (see src/proxy.ts), so caches must key on Accept.
      { source: "/((?!api/|_next/|.*\\.[\\w]+$).*)", headers: [{ key: "Vary", value: "Accept" }] },
      // Sitemaps list up to 40,000 URLs each and are rebuilt from the database on every fetch; crawlers re-read them
      // often, and a few hours' delay for new jobs doesn't matter there.
      { source: "/sitemap/:path*", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=21600, stale-while-revalidate=86400" }] },
      // Vercel only, until the domain moves to Cloudflare Workers, where src/lib/edge-cache.ts does the same job.
      // Signed-out visitors and crawlers get public pages from Vercel's CDN: one render per page, country and hour.
      // src/proxy.ts puts the country in the cache key. This has to live here, not in the proxy: Vercel's cache
      // only reads headers from the function response or the project config, and headers the proxy adds are
      // applied after it. Requests with a session cookie never get it, so a signed-in render is never cached.
      ...CDN_CACHEABLE_SOURCES.map((source) => ({
        source,
        missing: SESSION_COOKIES.map((key) => ({ type: "cookie" as const, key })),
        headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=3600, stale-while-revalidate=86400" }],
      })),
      // Detail pages: one render per page and country a day, served stale for a week while it refreshes. After the
      // rule above, so it wins for these paths.
      ...CDN_LONG_CACHE_SOURCES.map((source) => ({
        source,
        missing: SESSION_COOKIES.map((key) => ({ type: "cookie" as const, key })),
        headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=86400, stale-while-revalidate=604800" }],
      })),
      // Social/preview images are the same for everyone and costly to draw; src/proxy.ts leaves them out of the
      // per-country key, so each one renders once a day. Last, so it wins over the page rule above.
      { source: "/(.*)/opengraph-image(.*)", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=86400, stale-while-revalidate=604800" }] },
    ];
  },
};

export default nextConfig;
