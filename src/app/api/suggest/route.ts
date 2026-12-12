import { suggest } from "@/lib/suggest";

/** Typeahead for the home search: fields and skills, matching live job titles, and companies hiring remotely. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const items = await suggest(q);
  return Response.json({ items }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
