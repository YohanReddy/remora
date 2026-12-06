import { companiesByIds, logoFor } from "@/lib/companies";

/** Public card data for up to 50 companies (used by the map). No gated fields. */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 50);
  const rows = await companiesByIds(ids);
  return Response.json(
    rows.map((c) => ({ id: c.id, slug: c.slug, name: c.name, logo: logoFor(c), oneLiner: c.oneLiner, city: c.hqCity, country: c.countryCode, teamSize: c.teamSize, remoteJobs: c.remoteJobs, industry: c.industry, batch: c.batch })),
    { headers: { "Cache-Control": "public, s-maxage=600" } },
  );
}
