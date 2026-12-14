/**
 * Query parameter src/proxy.ts adds (by rewrite, never in the browser's URL) to signed-out page requests, so
 * Vercel's CDN keeps one cached copy per country. Pages that turn their searchParams into links drop it.
 */
export const CDN_KEY_PARAM = "_cdn";

export function withoutCdnKey<T extends Record<string, unknown>>(params: T): T {
  if (!(CDN_KEY_PARAM in params)) return params;
  const rest = { ...params };
  delete rest[CDN_KEY_PARAM];
  return rest;
}
