import { corsPreflight, jsonResponse, serverCard } from "@/lib/discovery";

/** MCP Server Card at the recommended `<streamable-http-url>/server-card` location. */
export const GET = (req: Request) => jsonResponse(req, serverCard(), "application/mcp-server-card+json");
export const HEAD = GET;
export const OPTIONS = corsPreflight;
