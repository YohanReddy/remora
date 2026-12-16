import { describe, expect, it } from "vitest";
import { agentFrontMatter, agentLinkHeader, aiCatalog, apiCatalog, ardManifest, CONTENT_SIGNAL, serverCard, sha256, skillMd, skillsIndex, WEBMCP_TOOLS } from "@/lib/discovery";
import { GET as serverCardGET, OPTIONS as serverCardOPTIONS } from "@/app/mcp/server-card/route";
import { GET as apiCatalogGET } from "@/app/.well-known/api-catalog/route";
import { GET as skillGET } from "@/app/.well-known/agent-skills/[name]/SKILL.md/route";
import { GET as robotsGET } from "@/app/robots.txt/route";
import { GET as searchGET } from "@/app/.well-known/search/route";

const get = (url: string, headers: Record<string, string> = {}) => new Request(`https://remora.works${url}`, { headers });

describe("MCP Server Card (SEP-2127)", () => {
  const card = serverCard();
  it("matches the v1 schema's required fields and constraints", () => {
    expect(card.$schema).toBe("https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json");
    expect(card.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    expect(card.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(card.description.length).toBeGreaterThan(0);
    expect(card.description.length).toBeLessThanOrEqual(100);
    expect(card.title.length).toBeLessThanOrEqual(100);
    expect(card.remotes[0]).toMatchObject({ type: "streamable-http" });
    expect(card.remotes[0].url).toMatch(/^https?:\/\/\S+\/mcp$/);
    expect(card).not.toHaveProperty("serverInfo");
  });
  it("is served with CORS, ETag and media-type negotiation", async () => {
    const plain = await serverCardGET(get("/mcp/server-card"));
    expect(plain.headers.get("content-type")).toBe("application/json");
    expect(plain.headers.get("access-control-allow-origin")).toBe("*");
    const typed = await serverCardGET(get("/mcp/server-card", { accept: "application/mcp-server-card+json" }));
    expect(typed.headers.get("content-type")).toBe("application/mcp-server-card+json");
    const etag = plain.headers.get("etag")!;
    expect((await serverCardGET(get("/mcp/server-card", { "if-none-match": etag }))).status).toBe(304);
    expect(serverCardOPTIONS().status).toBe(204);
  });
});

describe("API catalog (RFC 9727)", () => {
  it("is a linkset with service-desc, service-doc and status", async () => {
    const [entry] = apiCatalog().linkset;
    expect(entry.anchor).toMatch(/\/mcp$/);
    expect(entry["service-desc"][0].href).toMatch(/\/mcp\/server-card$/);
    expect(entry["service-doc"][0].href).toMatch(/\/docs$/);
    expect(entry.status[0].href).toMatch(/\/api\/health$/);
    const res = await apiCatalogGET(get("/.well-known/api-catalog", { accept: "application/linkset+json" }));
    expect(res.headers.get("content-type")).toBe('application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"');
    expect(res.headers.get("link")).toBe('</.well-known/api-catalog>; rel="api-catalog"');
  });
});

describe("AI Catalog / ARD", () => {
  it("has specVersion, host and urn:air entries with representative queries", () => {
    const cat = aiCatalog();
    expect(cat.specVersion).toBe("0.9");
    expect(cat.host.displayName).toBeTruthy();
    for (const e of cat.entries) {
      expect(e.identifier).toMatch(/^urn:air:[a-z0-9.-]+:[a-z0-9-]+:[a-z0-9-]+$/);
      expect(e.type).toMatch(/^[a-z]+\/[a-z0-9.+-]+$/);
      expect(e.url).toMatch(/^https?:\/\//);
      expect(e.representativeQueries.length).toBeGreaterThanOrEqual(2);
      expect(e.representativeQueries.length).toBeLessThanOrEqual(5);
    }
    expect(cat.entries[0].type).toBe("application/mcp-server-card+json");
    expect(ardManifest()).toEqual({ entries: cat.entries });
  });
});

describe("Agent Skills index (v0.2.0)", () => {
  it("lists a skill whose digest matches the served SKILL.md bytes", async () => {
    const idx = skillsIndex();
    expect(idx.$schema).toBe("https://schemas.agentskills.io/discovery/0.2.0/schema.json");
    const [skill] = idx.skills;
    expect(skill.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(skill.type).toBe("skill-md");
    expect(skill.url).toBe(`/.well-known/agent-skills/${skill.name}/SKILL.md`);
    const res = await skillGET(get(skill.url), { params: Promise.resolve({ name: skill.name }) });
    expect(res.headers.get("content-type")).toMatch(/^text\/markdown/);
    expect(skill.digest).toBe(`sha256:${sha256(await res.text())}`);
    expect((await skillGET(get("/x"), { params: Promise.resolve({ name: "nope" }) })).status).toBe(404);
  });
  it("SKILL.md has spec frontmatter matching the directory name", () => {
    const md = skillMd();
    const fm = md.match(/^---\n([\s\S]+?)\n---\n/)![1];
    expect(fm).toMatch(/^name: remora-job-search$/m);
    const desc = fm.match(/^description: (.+)$/m)![1];
    expect(desc.length).toBeLessThanOrEqual(1024);
  });
});

describe("robots.txt", () => {
  it("lets search and answer bots in, keeps training and SEO crawlers out, and lists the light sitemaps", async () => {
    const body = await robotsGET().text();
    expect(body).toMatch(new RegExp(`^User-Agent: \\*\nContent-Signal: ${CONTENT_SIGNAL}\nAllow: /\n`));
    for (const d of ["/api/", "/account", "/admin", "/dashboard", "/login"]) expect(body).toContain(`Disallow: ${d}\n`);
    for (const ua of ["GPTBot", "ClaudeBot", "CCBot", "PerplexityBot", "AhrefsBot"]) expect(body).toContain(`User-Agent: ${ua}\nDisallow: /\n`);
    expect(body).not.toMatch(/User-Agent: (Googlebot|OAI-SearchBot|ChatGPT-User|Claude-User)/);
    // Landing pages, companies and one job sitemap (newest 40K): the rest of the ~200K job pages open one sitemap at a time.
    expect(body.match(/^Sitemap: https?:\/\/.+\/sitemap\/\d\.xml$/gm)).toHaveLength(3);
  });
});

describe("Search for Agents", () => {
  it("advertises the endpoint in front matter and Link header", () => {
    expect(agentFrontMatter()).toMatch(/^---\nagent:\n  instructions: ".+"\n  endpoint: ".+\/\.well-known\/search\?q=\{query\}"\n  method: "GET"\n  documentation: ".+"\n---\n\n$/);
    expect(agentLinkHeader()).toContain('rel="ai-catalog"');
  });
  it("rejects an empty query with a Markdown explanation", async () => {
    const res = await searchGET(get("/.well-known/search"));
    expect(res.status).toBe(400);
    expect(await res.text()).toContain("# Search results for:");
  });
});

describe("WebMCP", () => {
  it("never exposes the key-gated founder tool in the browser", () => {
    expect(WEBMCP_TOOLS).not.toContain("search_founders");
  });
});
