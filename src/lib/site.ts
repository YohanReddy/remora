// Production URL: explicit env first, then Vercel's own production/preview hostnames, so
// canonical links and OG image URLs never point at localhost on a deployment.
const vercelHost = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
// A bare host ("remora.works") is accepted and given https://, since `new URL()` rejects it.
const withProtocol = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);
export const SITE_URL = withProtocol((process.env.NEXT_PUBLIC_SITE_URL?.trim() || vercelHost || "http://localhost:3000")).replace(/\/+$/, "");
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Remora";
export const SITE_TAGLINE = "Remote jobs and startups, from the source";
export const SITE_DESCRIPTION = "Discover remote jobs pulled directly from company career pages, explore startups on a global map, and reach the people who build them.";
export const absUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** Public contact address. Set CONTACT_EMAIL; falls back to the address transactional email is sent from. */
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || (process.env.EMAIL_FROM || "Remora <hello@remora.works>").match(/<([^>]+)>/)?.[1] || null;
/** Optional public profiles (e.g. a GitHub org), comma-separated. Linked from the footer and Organization JSON-LD. */
export const SAME_AS = (process.env.NEXT_PUBLIC_SAME_AS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
/** Registered business address, published only when configured (CONTACT_ADDRESS_COUNTRY at minimum). */
export const POSTAL_ADDRESS = process.env.CONTACT_ADDRESS_COUNTRY
  ? {
      streetAddress: process.env.CONTACT_ADDRESS_STREET || undefined,
      addressLocality: process.env.CONTACT_ADDRESS_LOCALITY || undefined,
      addressRegion: process.env.CONTACT_ADDRESS_REGION || undefined,
      postalCode: process.env.CONTACT_ADDRESS_POSTAL_CODE || undefined,
      addressCountry: process.env.CONTACT_ADDRESS_COUNTRY,
    }
  : null;
