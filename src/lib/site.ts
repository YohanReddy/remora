// Production URL: explicit env first, then Vercel's own production/preview hostnames, so
// canonical links and OG image URLs never point at localhost on a deployment.
const vercelHost = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
// A bare host ("remora.works") is accepted and given https://, since `new URL()` rejects it.
const withProtocol = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);
export const SITE_URL = withProtocol((process.env.NEXT_PUBLIC_SITE_URL?.trim() || vercelHost || "http://localhost:3000")).replace(/\/+$/, "");
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Remora";
/** Registered business that operates the site. */
export const LEGAL_NAME = "Assorted Machines";
/** The person who builds and runs Remora, named on About and Pricing. */
export const OPERATOR = { name: "Yohan Reddy", href: "https://x.com/yohannreddy" } as const;
export const SITE_TAGLINE = "Remote jobs and startups, from the source";
export const SITE_DESCRIPTION = "Discover remote jobs pulled directly from company career pages, explore startups on a global map, and reach the people who build them.";
export const absUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** Public contact address. Set CONTACT_EMAIL; falls back to the address transactional email is sent from. */
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || (process.env.EMAIL_FROM || "Remora <hello@remora.works>").match(/<([^>]+)>/)?.[1] || null;
/** Remora's own social profiles, linked from the footer. */
export const SOCIALS = [
  { label: "X", href: "https://x.com/remoraWork" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/remoraworks" },
  { label: "Instagram", href: "https://www.instagram.com/remoraworks" },
] as const;
/** Public profiles for Organization JSON-LD: the socials plus any extra from NEXT_PUBLIC_SAME_AS (comma-separated, e.g. a GitHub org). */
export const SAME_AS = [...new Set([...SOCIALS.map((s) => s.href), ...(process.env.NEXT_PUBLIC_SAME_AS ?? "").split(",").map((s) => s.trim()).filter(Boolean)])];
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
