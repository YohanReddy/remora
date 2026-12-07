import { ardManifest, corsPreflight, jsonResponse } from "@/lib/discovery";

export const GET = (req: Request) => jsonResponse(req, ardManifest(), "application/json");
export const HEAD = GET;
export const OPTIONS = corsPreflight;
