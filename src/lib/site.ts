// Production URL: explicit env first, then Vercel's own production/preview hostnames, so
// canonical links and OG image URLs never point at localhost on a deployment.
const vercelHost = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000")).replace(/\/$/, "");
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Remora";
export const SITE_TAGLINE = "Remote jobs and startups, from the source";
export const SITE_DESCRIPTION = "Discover remote jobs pulled directly from company career pages, explore startups on a global map, and reach the people who build them.";
export const absUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
