import { AI_CATALOG_TYPE, aiCatalog, corsPreflight, jsonResponse } from "@/lib/discovery";

export const GET = (req: Request) => jsonResponse(req, aiCatalog(), AI_CATALOG_TYPE);
export const HEAD = GET;
export const OPTIONS = corsPreflight;
