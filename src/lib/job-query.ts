import type { JobQuery } from "@/db/schema";
import { categoryName, skillName } from "./format";
import { countryName } from "./geo";
import { REGION_BY_SLUG, SEGMENT_BY_SLUG } from "./taxonomy";

/** A short human label for a stored search, e.g. "“rust” · Engineering · from India". */
export function describeQuery(q: JobQuery) {
  return (
    [q.q && `“${q.q}”`, q.category && categoryName(q.category), q.country && `from ${countryName(q.country)}`, q.worldwide && "worldwide", q.skill && skillName(q.skill), q.minSalary && `$${q.minSalary / 1000}k+`, q.level, q.company, q.region && REGION_BY_SLUG.get(q.region)?.in, q.segment && SEGMENT_BY_SLUG.get(q.segment)?.at]
      .filter(Boolean)
      .join(" · ") || "All remote jobs"
  );
}

/** A stored search as /jobs query-string params. */
export function queryString(q: JobQuery) {
  return new URLSearchParams(
    Object.entries(q)
      .filter(([, v]) => v !== undefined && v !== false)
      .map(([k, v]) => [k, v === true ? "1" : String(v)]),
  ).toString();
}

const QUERY_KEYS = ["q", "category", "country", "level", "type", "department", "skill", "company", "region", "segment", "remote"] as const;

/** The reverse of queryString(): /jobs-style params back into a stored search. Unknown keys are dropped. */
export function queryFromParams(sp: URLSearchParams): JobQuery {
  const q: JobQuery = {};
  for (const k of QUERY_KEYS) {
    const v = sp.get(k)?.trim();
    if (v) q[k] = v;
  }
  if (sp.get("worldwide") === "1" || sp.get("worldwide") === "true") q.worldwide = true;
  const min = Number(sp.get("minSalary"));
  if (Number.isInteger(min) && min > 0) q.minSalary = min;
  return q;
}

/** "Anywhere" in the welcome step's where-you-can-work-from question: only roles open worldwide. */
export const WORLDWIDE = "WW";

/** A job alert to create once a new account confirms its email: a /jobs query string and the alert's name. */
export type AlertPreset = { name: string; query: string; frequency?: "daily" | "weekly" };

/** Where the magic link lands after sign-up: creates the alert (if any), then goes on to `next`. */
export function signupFinishUrl(alert: AlertPreset | null, next?: string) {
  const sp = new URLSearchParams();
  if (alert) {
    sp.set("alert", alert.query);
    sp.set("name", alert.name);
    if (alert.frequency) sp.set("freq", alert.frequency);
  }
  if (next) sp.set("next", next);
  const s = sp.toString();
  return `/api/signup/finish${s ? `?${s}` : ""}`;
}

/** Link to the sign-up page with an alert preset, e.g. from a "Get alerts" button. */
export function signupHref(alert: AlertPreset | null, next?: string) {
  const sp = new URLSearchParams();
  if (alert) {
    sp.set("alert", alert.query);
    sp.set("name", alert.name);
  }
  if (next) sp.set("next", next);
  const s = sp.toString();
  return `/signup${s ? `?${s}` : ""}`;
}
