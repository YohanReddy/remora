import type { JobQuery } from "@/db/schema";
import { categoryName, skillName } from "./format";
import { countryName } from "./geo";

/** A short human label for a stored search, e.g. "“rust” · Engineering · from India". */
export function describeQuery(q: JobQuery) {
  return (
    [q.q && `“${q.q}”`, q.category && categoryName(q.category), q.country && `from ${countryName(q.country)}`, q.worldwide && "worldwide", q.skill && skillName(q.skill), q.minSalary && `$${q.minSalary / 1000}k+`, q.level, q.company]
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
