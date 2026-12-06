import { mapPoints, parseCompanyQuery } from "@/lib/companies";

export async function GET(req: Request) {
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const points = await mapPoints(parseCompanyQuery(sp));
  return Response.json(points, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}
