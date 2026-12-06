import { CATEGORY_BY_SLUG, EMPLOYMENT_TYPES, LEVELS, SKILL_LABELS } from "./taxonomy";
import { countryName } from "./geo";

const SYM: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", INR: "₹", CAD: "CA$", AUD: "A$", JPY: "¥", SGD: "S$", CHF: "CHF " };

function compact(n: number) {
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

export function formatSalary(j: { salaryMin: number | null; salaryMax: number | null; salaryCurrency: string | null; salaryPeriod: string | null }) {
  if (!j.salaryMin && !j.salaryMax) return null;
  const s = SYM[j.salaryCurrency ?? ""] ?? (j.salaryCurrency ? `${j.salaryCurrency} ` : "");
  const per = j.salaryPeriod === "hour" ? "/hr" : j.salaryPeriod === "month" ? "/mo" : j.salaryPeriod === "week" ? "/wk" : j.salaryPeriod === "day" ? "/day" : "";
  const f = (n: number) => (j.salaryPeriod === "year" || !j.salaryPeriod ? compact(n) : n.toLocaleString("en-US"));
  if (j.salaryMin && j.salaryMax && j.salaryMin !== j.salaryMax) return `${s}${f(j.salaryMin)} – ${s}${f(j.salaryMax)}${per}`;
  return `${s}${f((j.salaryMin ?? j.salaryMax)!)}${per}`;
}

export function timeAgo(d: Date | string | null | undefined) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  const s = Math.max(0, (Date.now() - date.getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  if (s < 86400 * 365) return `${Math.floor(s / (86400 * 30))}mo ago`;
  return `${Math.floor(s / (86400 * 365))}y ago`;
}

export function formatDate(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const levelName = (s: string | null) => LEVELS.find((l) => l.slug === s)?.name ?? null;
export const typeName = (s: string | null) => EMPLOYMENT_TYPES.find((l) => l.slug === s)?.name ?? null;
export const categoryName = (s: string | null) => (s ? (CATEGORY_BY_SLUG.get(s)?.name ?? s) : null);
export const skillName = (s: string) => SKILL_LABELS[s] ?? s;

export function remoteLabel(j: { remoteType: string; remoteScope: string | null; countries: string[]; remoteRegions?: string[] }) {
  if (j.remoteType === "hybrid") return "Hybrid";
  if (j.remoteType === "onsite") return "On-site";
  if (j.remoteScope === "worldwide") return "Remote · Worldwide";
  if (j.remoteRegions?.length) return `Remote · ${j.remoteRegions.map((r) => r.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()).replace("Emea", "EMEA").replace("Apac", "APAC").replace("Latam", "LATAM").replace(/^Eu$/, "EU")).join(", ")}`;
  if (j.countries.length === 1) return `Remote · ${countryName(j.countries[0])}`;
  if (j.countries.length > 1 && j.countries.length <= 3) return `Remote · ${j.countries.map(countryName).join(", ")}`;
  if (j.countries.length > 3) return `Remote · ${j.countries.length} countries`;
  return "Remote";
}

export function nf(n: number | null | undefined) {
  return (n ?? 0).toLocaleString("en-US");
}

/** True when a date is within the last `hours` hours. */
export function isRecent(d: Date | string, hours: number) {
  return Date.now() - new Date(d).getTime() < hours * 3600_000;
}
