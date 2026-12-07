import { API_CATALOG_TYPE, apiCatalog, corsPreflight, jsonResponse, PATHS } from "@/lib/discovery";

/** RFC 9727 API catalog. */
export const GET = (req: Request) =>
  jsonResponse(req, apiCatalog(), API_CATALOG_TYPE, { Link: `<${PATHS.apiCatalog}>; rel="api-catalog"` });
export const HEAD = GET;
export const OPTIONS = corsPreflight;
