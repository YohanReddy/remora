// Well-known discovery documents for agents. Pure builders (no db) so they can be unit-tested.
// Specs: RFC 9727 API catalog (RFC 9264 linkset), MCP Server Card (SEP-2127,
// modelcontextprotocol/experimental-ext-server-card), AI Catalog 0.9, ARD 0.91,
// Agent Skills Discovery RFC 0.2.0, Cloudflare Search for Agents.
import { createHash } from "node:crypto";
import { MCP_TOOLS, WHEN_TO_USE } from "./agent-content";
import { absUrl, SITE_NAME, SITE_URL } from "./site";
import { SOURCE_NAMES } from "./source-types";

export const MCP_VERSION = "1.0.0";
export const MCP_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26"];
/** Tools exposed to in-page agents through WebMCP. search_founders needs an API key, so it stays MCP-only. */
export const WEBMCP_TOOLS = ["search_jobs", "get_job_details", "search_startups", "get_company_details"];

const host = () => new URL(SITE_URL).hostname.replace(/^www\./, "");
const urn = (...parts: string[]) => `urn:air:${host()}:${parts.join(":")}`;

export const PATHS = {
  serverCard: "/mcp/server-card",
  serverCardWellKnown: "/.well-known/mcp/server-card.json",
  apiCatalog: "/.well-known/api-catalog",
  aiCatalog: "/.well-known/ai-catalog.json",
  ard: "/.well-known/ard.json",
  skillsIndex: "/.well-known/agent-skills/index.json",
  search: "/.well-known/search",
  health: "/api/health",
} as const;

export const SKILL_NAME = "remora-job-search";
export const skillPath = (name: string) => `/.well-known/agent-skills/${name}/SKILL.md`;

/** CORS for public discovery documents (MCP server card discovery.md: MUST). */
export const DISCOVERY_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, If-None-Match",
  "Access-Control-Expose-Headers": "ETag",
} as const;

/** Serve JSON with the specific media type when the client asks for it, else application/json. */
export function jsonResponse(req: Request, body: unknown, mediaType: string, extra: Record<string, string> = {}) {
  const text = JSON.stringify(body, null, 2);
  const etag = `"${createHash("sha256").update(text).digest("hex").slice(0, 32)}"`;
  const accept = req.headers.get("accept") ?? "";
  const headers = {
    "Content-Type": accept.includes(mediaType.split(";")[0]) ? mediaType : "application/json",
    "Cache-Control": "public, max-age=3600",
    ETag: etag,
    Vary: "Accept",
    ...DISCOVERY_CORS,
    ...extra,
  };
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return new Response(req.method === "HEAD" ? null : text, { headers });
}

export const corsPreflight = () => new Response(null, { status: 204, headers: DISCOVERY_CORS });

/** MCP Server Card, schema https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json */
export function serverCard() {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: `${host().split(".").reverse().join(".")}/remora`,
    version: MCP_VERSION,
    title: `${SITE_NAME} MCP server`,
    description: "Search live remote jobs, startups and founders read directly from company career pages.",
    websiteUrl: absUrl("/docs"),
    icons: [{ src: absUrl("/icon.png"), mimeType: "image/png" }],
    remotes: [
      {
        type: "streamable-http",
        url: absUrl("/mcp"),
        supportedProtocolVersions: MCP_PROTOCOL_VERSIONS,
        headers: [
          {
            name: "Authorization",
            description: `Optional ${SITE_NAME} API key for Premium limits. Omit for the free tier.`,
            isRequired: false,
            isSecret: true,
            value: "Bearer {api_key}",
            variables: { api_key: { description: `${SITE_NAME} API key (rmr_…) from Account → Settings`, isSecret: true, format: "string" } },
          },
        ],
      },
    ],
  };
}

/** RFC 9727 API catalog as an RFC 9264 linkset. */
export function apiCatalog() {
  return {
    linkset: [
      {
        anchor: absUrl("/mcp"),
        "service-desc": [{ href: absUrl(PATHS.serverCard), type: "application/mcp-server-card+json" }],
        "service-doc": [{ href: absUrl("/docs"), type: "text/html" }, { href: absUrl("/llms.txt"), type: "text/plain" }],
        status: [{ href: absUrl(PATHS.health), type: "application/json" }],
      },
    ],
  };
}
export const API_CATALOG_TYPE = 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';

const catalogEntries = () => [
  {
    identifier: urn("mcp", "remora"),
    displayName: `${SITE_NAME} MCP server`,
    type: "application/mcp-server-card+json",
    url: absUrl(PATHS.serverCard),
    description: `MCP server with ${MCP_TOOLS.length} tools: ${MCP_TOOLS.map((t) => t[0]).join(", ")}.`,
    tags: ["remote-jobs", "startups", "job-search", "mcp"],
    version: MCP_VERSION,
    representativeQueries: [
      "find senior remote engineering jobs open to people in India",
      "which fintech startups in Germany are hiring remotely",
      "get the apply link and full description for a remote job",
      "list founders of a YC startup",
    ],
  },
  {
    identifier: urn("docs", "llms"),
    displayName: `${SITE_NAME} llms.txt`,
    type: "text/plain",
    url: absUrl("/llms.txt"),
    description: `What ${SITE_NAME} is, when to use it and how to call it.`,
    tags: ["docs"],
    representativeQueries: ["when should an agent use Remora", "how do I connect to the Remora API"],
  },
  {
    identifier: urn("skills", SKILL_NAME),
    displayName: `${SITE_NAME} job search skill`,
    type: "text/markdown",
    url: absUrl(skillPath(SKILL_NAME)),
    description: "Agent Skill: how to search remote jobs and startups with Remora.",
    tags: ["agent-skill"],
    representativeQueries: ["skill for searching remote jobs by country", "how to look up startup hiring status"],
  },
];

/** AI Catalog 0.9 (github.com/Agent-Card/ai-catalog). Extra ARD fields (representativeQueries) are ignored by AI Catalog readers. */
export function aiCatalog() {
  return {
    specVersion: "0.9",
    host: { displayName: SITE_NAME, identifier: host(), documentationUrl: absUrl("/docs") },
    entries: catalogEntries(),
  };
}
export const AI_CATALOG_TYPE = "application/ai-catalog+json";

/** ARD 0.91 manifest (agenticresourcediscovery.org). */
export const ardManifest = () => ({ entries: catalogEntries() });

/** SKILL.md per agentskills.io/specification. */
export function skillMd() {
  return `---
name: ${SKILL_NAME}
description: Search live remote jobs and startups with ${SITE_NAME}. Use when a user wants remote roles they can take from a specific country, open roles read from company career pages, startups by country or industry, or a company's founders.
license: Proprietary
---

# ${SITE_NAME} job search

${SITE_NAME} reads remote jobs directly from companies' own job boards (${SOURCE_NAMES}) several times a day and expires them when they close.

## When to use

${WHEN_TO_USE.map((w) => `- ${w}`).join("\n")}

## How to call

1. Connect to the MCP server at \`${absUrl("/mcp")}\` (Streamable HTTP). No key needed for the free tier; send \`Authorization: Bearer rmr_…\` for Premium limits.
2. Call \`search_jobs\` with \`query\`, \`country\` (ISO 3166 alpha-2 of where the applicant lives, e.g. \`IN\`), \`category\` or \`worldwide: true\`.
3. Call \`get_job_details\` with an \`id\` from the results for salary, skills and the apply link (Premium).
4. For companies: \`search_startups\` → \`get_company_details\` by \`slug\`.

Without MCP, search with \`GET ${absUrl(PATHS.search)}?q=<query>\` (Markdown results), or request any page with \`Accept: text/markdown\`.

## Notes

- Always link users to the original posting; confirm country eligibility there.
- Founder profiles are publicly published data only; respect the person's preferences when reaching out.

Docs: ${absUrl("/docs")}
`;
}

export const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

/** Agent Skills Discovery RFC v0.2.0 index. */
export function skillsIndex() {
  return {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [
      {
        name: SKILL_NAME,
        type: "skill-md",
        description: "Search live remote jobs and startups with Remora: remote roles by applicant country, startups by country or industry, and founders.",
        url: skillPath(SKILL_NAME),
        digest: `sha256:${sha256(skillMd())}`,
      },
    ],
  };
}

/** Cloudflare Search for Agents advertisement, as <meta> tags and Markdown front matter. */
export function agentSearchMeta() {
  return {
    instructions: `Use this search API to find remote jobs and startups across ${SITE_NAME} with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.`,
    endpoint: `${absUrl(PATHS.search)}?q={query}`,
    method: "GET",
    documentation: absUrl("/docs"),
  };
}

export function agentFrontMatter() {
  const m = agentSearchMeta();
  return `---\nagent:\n${Object.entries(m).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`).join("\n")}\n---\n\n`;
}

/** RFC 8288 Link header advertising agent resources on HTML pages. */
export function agentLinkHeader() {
  return [
    `<${PATHS.apiCatalog}>; rel="api-catalog"`,
    `</docs>; rel="service-doc"`,
    `<${PATHS.serverCard}>; rel="service-desc"; type="application/mcp-server-card+json"`,
    `<${PATHS.aiCatalog}>; rel="ai-catalog"; type="${AI_CATALOG_TYPE}"`,
    `</llms.txt>; rel="describedby"; type="text/plain"`,
  ].join(", ");
}

/** Content Signals (contentsignals.org), as chosen by the site owner. */
export const CONTENT_SIGNAL = "search=yes, ai-input=yes, ai-train=yes";
