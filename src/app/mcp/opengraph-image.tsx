import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remora MCP server";

export default function Image() {
  return ogImage({ eyebrow: "MCP", title: "Remote jobs and startups, inside your AI tools.", subtitle: "Query live jobs and companies from Claude and other MCP clients.", facts: ["MCP server", "Live data"] });
}
