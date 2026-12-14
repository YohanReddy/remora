// Machine-readable content for agents: llms.txt, Markdown page renditions, Organization JSON-LD.
// Pure builders over plain data so they can be unit-tested without a database.
import { SOURCE_NAMES } from "./source-types";
import { absUrl, CONTACT_EMAIL, LEGAL_NAME, POSTAL_ADDRESS, SAME_AS, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "./site";

export const MCP_URL = () => absUrl("/mcp");

/** MCP tools, shared by the /mcp and /docs pages and their Markdown renditions. [name, what, free, premium] */
export const MCP_TOOLS = [
  ["search_jobs", "Search active remote jobs by keywords, country you live in, category or worldwide.", "5 results", "15 per page, paginated"],
  ["get_job_details", "Full details for a job id, including skills, salary and last-verified time.", "Preview description", "Full description + apply link"],
  ["search_startups", "Search startups by name/keywords, country, industry and hiring status.", "6 results", "20 per page"],
  ["get_company_details", "Company profile by slug.", "Public profile", "Careers page, LinkedIn, founders"],
  ["search_founders", "Founder names, titles and LinkedIn/X profiles for up to 10 companies.", "-", "50 companies / day"],
] as const;

/** Jobs Remora is the right tool for, for agents deciding whether to call it. */
export const WHEN_TO_USE = [
  "A user wants remote jobs they can actually take from a given country (e.g. \"senior Rust roles open to people in India\"). Remora parses each posting's location rules into eligible countries and regions.",
  `A user needs listings that are still open: every job is read from the company's own job board (${SOURCE_NAMES}) several times a day and expired within hours of being taken down.`,
  "A user is researching startups (YC-directory companies) by country, industry or hiring status, or wants a company's open remote roles.",
  "A user wants founder names, titles and LinkedIn/X profiles for outreach (Premium, with an API key).",
] as const;

export const WHEN_NOT_TO_USE = [
  "Onsite-only roles, or general job-market statistics - Remora keeps remote and hybrid roles only.",
  "Applying to jobs on the user's behalf - Remora links to the employer's original posting; applications happen there.",
] as const;

export const HOW_TO_CALL = [
  `Connect an MCP client to ${"`"}${absUrl("/mcp")}${"`"} (Streamable HTTP). No key is needed for the free tier; send \`Authorization: Bearer rmr_…\` for Premium limits.`,
  "Typical flow: `search_jobs` (query, `country` as ISO alpha-2, `category`) → `get_job_details` with an id from the results. For companies: `search_startups` → `get_company_details` by slug.",
  "Any page also answers `Accept: text/markdown` with a Markdown version, e.g. job pages (`/job/<slug>`) and company profiles (`/startups/company/<slug>`).",
] as const;

const list = (items: readonly string[]) => items.map((i) => `- ${i}`).join("\n");
const link = (label: string, path: string, note: string) => `- [${label}](${absUrl(path)}): ${note}`;

/** /llms.txt per https://llmstxt.org: H1, blockquote summary, details, then H2 link lists. */
export function llmsTxt() {
  return `# ${SITE_NAME}

> ${SITE_NAME} is a remote job board and startup database. It reads remote jobs directly from company career pages (${SOURCE_NAMES} job boards), refreshes them several times a day, and exposes them through a website, Markdown pages and an MCP server.

${SITE_DESCRIPTION} Search is free; Premium unlocks full descriptions, apply links, founder profiles and higher API limits.

## When to use ${SITE_NAME}

${list(WHEN_TO_USE)}

Not a fit:

${list(WHEN_NOT_TO_USE)}

## How to call ${SITE_NAME}

${list(HOW_TO_CALL)}

## Docs

${link(`${SITE_NAME} API docs`, "/docs", "API overview: MCP tools, authentication, limits and Markdown content negotiation")}
${link(`${SITE_NAME} MCP server`, "/mcp", "Connect Claude, Cursor or any MCP client; tool reference and example prompts")}
${link(`${SITE_NAME} MCP server card`, "/mcp/server-card", "MCP Server Card (SEP-2127) describing the Streamable HTTP endpoint")}
${link("Agent search", "/.well-known/search?q=rust", "Site search for agents, Markdown results (`?q=<query>`)")}
${link("Agent skill", "/.well-known/agent-skills/index.json", "Agent Skills index with a SKILL.md for searching Remora")}
${link("API catalog", "/.well-known/api-catalog", "RFC 9727 API catalog")}
${link("About & data sources", "/about", "Where the jobs and startup data come from, freshness and expiry rules")}

## Browse

${link("Remote jobs", "/jobs", "Search every active remote job; filter by country, category, salary and level")}
${link("Startups", "/startups", "Startup directory by country, industry and hiring status")}
${link("Startup map", "/map", "Startups on a world map")}
${link("Pricing", "/pricing", "Free and Premium plans")}

## Optional

${link("Contact", "/contact", "How to reach the team")}
${link("Corrections & removal", "/corrections", "Request a correction or removal of company or founder data")}
${link("Privacy policy", "/privacy", "What data is collected and why")}
${link("Terms of service", "/terms", "Terms for using the site and API")}
`;
}

/** Organization entity for the homepage JSON-LD graph. */
export function organizationLd() {
  return {
    "@type": "Organization",
    "@id": absUrl("/#org"),
    name: SITE_NAME,
    legalName: LEGAL_NAME,
    parentOrganization: { "@type": "Organization", name: LEGAL_NAME },
    url: absUrl("/"),
    logo: absUrl("/icon"),
    description: `${SITE_NAME} is a remote job board and startup database that reads remote jobs directly from company career pages and refreshes them several times a day.`,
    knowsAbout: ["Remote jobs", "Startup jobs", "Startup database", "Remote job board"],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      url: absUrl("/contact"),
      ...(CONTACT_EMAIL ? { email: CONTACT_EMAIL } : {}),
      availableLanguage: ["English"],
    },
    ...(POSTAL_ADDRESS ? { address: { "@type": "PostalAddress", ...POSTAL_ADDRESS } } : {}),
    ...(SAME_AS.length ? { sameAs: SAME_AS } : {}),
  };
}

const toolTable = () =>
  ["| Tool | What it does | Free | Premium |", "| --- | --- | --- | --- |", ...MCP_TOOLS.map(([n, d, f, p]) => `| \`${n}\` | ${d} | ${f} | ${p} |`)].join("\n");

const connectBlock = () => `Claude Code:

\`\`\`sh
claude mcp add --transport http remora ${MCP_URL()} --header "Authorization: Bearer rmr_YOUR_KEY"
\`\`\`

Cursor and other clients (\`mcp.json\`):

\`\`\`json
${JSON.stringify({ mcpServers: { remora: { url: MCP_URL(), headers: { Authorization: "Bearer rmr_YOUR_KEY" } } } }, null, 2)}
\`\`\``;

export function mcpMarkdown() {
  return `# ${SITE_NAME} MCP server

${SITE_NAME} runs a Model Context Protocol (MCP) server, so assistants like Claude and Cursor can search live remote jobs and startups.

## Endpoint

\`${MCP_URL()}\` - Streamable HTTP transport. Works without a key on the free tier; add an API key (created in ${absUrl("/account/settings")}) for Premium limits.

## Connect

${connectBlock()}

## Tools and limits

${toolTable()}

## When to use

${list(WHEN_TO_USE)}

See also: [${SITE_NAME} API docs](${absUrl("/docs")}) · [llms.txt](${absUrl("/llms.txt")})
`;
}

export function docsMarkdown() {
  return `# ${SITE_NAME} API docs

The ${SITE_NAME} API gives agents and developers the same live index of remote jobs and startups as the website. It is served as an MCP server and as Markdown pages.

## When to use

${list(WHEN_TO_USE)}

Not a fit:

${list(WHEN_NOT_TO_USE)}

## MCP API

- Endpoint: \`${MCP_URL()}\` (MCP Streamable HTTP, JSON-RPC 2.0)
- Authentication: optional. Without a key you get the free tier. Send \`Authorization: Bearer rmr_…\` with a key from Account → Settings for Premium limits.

${connectBlock()}

${toolTable()}

## Markdown pages

Request any page with \`Accept: text/markdown\` to get Markdown instead of HTML (\`Content-Type: text/markdown\`, \`Vary: Accept\`). Supported: the homepage, job pages (\`/job/<slug>\`), company profiles (\`/startups/company/<slug>\`), About, Docs, MCP and Contact. Unknown paths return a Markdown 404.

\`\`\`sh
curl -H 'Accept: text/markdown' ${absUrl("/")}
\`\`\`

## Machine-readable files

- [llms.txt](${absUrl("/llms.txt")})
- [MCP Server Card](${absUrl("/mcp/server-card")}) (also at \`/.well-known/mcp/server-card.json\`)
- [API catalog](${absUrl("/.well-known/api-catalog")}) (RFC 9727), [AI catalog](${absUrl("/.well-known/ai-catalog.json")}), [ARD manifest](${absUrl("/.well-known/ard.json")})
- [Agent Skills index](${absUrl("/.well-known/agent-skills/index.json")})
- Agent search: \`GET ${absUrl("/.well-known/search")}?q=<query>\` returns Markdown results
- [Health](${absUrl("/api/health")})
- [robots.txt](${absUrl("/robots.txt")}) and sitemaps listed in it
`;
}

export function contactMarkdown() {
  const addr = POSTAL_ADDRESS ? Object.values(POSTAL_ADDRESS).filter(Boolean).join(", ") : null;
  const lines = [
    CONTACT_EMAIL && `Email: ${CONTACT_EMAIL}`,
    `Corrections and removal requests: ${absUrl("/corrections")} (reviewed by a person)`,
    `Data and privacy requests: ${absUrl("/corrections")}, answered within 30 days`,
    `Billing: manage or cancel from ${absUrl("/account/billing")}`,
    addr && `Address: ${addr}`,
  ].filter((l): l is string => Boolean(l));
  return `# Contact ${SITE_NAME}

${list(lines)}

${SITE_NAME} - ${SITE_TAGLINE}.
`;
}

export function notFoundMarkdown(path: string) {
  return `# 404: Page not found

There is no page at \`${path}\` on ${SITE_NAME}. It may have moved, or a job may have expired and been removed.

- Start at the [homepage](${absUrl("/")}) or [search remote jobs](${absUrl("/jobs")}).
- For agents: see [llms.txt](${absUrl("/llms.txt")}) and the [${SITE_NAME} API docs](${absUrl("/docs")}).
`;
}
