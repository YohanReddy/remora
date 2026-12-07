import { corsPreflight, jsonResponse, skillsIndex } from "@/lib/discovery";

export const GET = (req: Request) => jsonResponse(req, skillsIndex(), "application/json");
export const HEAD = GET;
export const OPTIONS = corsPreflight;
