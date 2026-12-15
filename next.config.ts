import type { NextConfig } from "next";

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
  // The icons used to be generated at /icon and /apple-icon; they're static PNGs now. Old links still work.
  async redirects() {
    return [
      { source: "/icon", destination: "/icon.png", permanent: true },
      { source: "/apple-icon", destination: "/apple-icon.png", permanent: true },
    ];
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
      // CDN caching for signed-out pages, sitemaps and preview images lives in src/lib/edge-cache.ts (the Worker).
    ];
  },
};

export default nextConfig;
