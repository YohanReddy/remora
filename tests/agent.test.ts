import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { addVary, isMcpRequest, parseAccept, prefersMarkdown, routeKind } from "@/lib/agent";
import { llmsTxt, notFoundMarkdown, organizationLd } from "@/lib/agent-content";
import { proxy } from "@/proxy";
import { CDN_CACHEABLE_SOURCES, CDN_LONG_CACHE_SOURCES, SESSION_COOKIES } from "@/lib/cdn";
import nextConfig from "../next.config";
import { edgeCacheKey, edgeTtl } from "@/lib/edge-cache";
import { GET as markdownGET } from "@/app/api/md/route";
import { GET as llmsGET } from "@/app/llms.txt/route";

describe("Accept negotiation", () => {
  it("parses q-values", () => {
    expect(parseAccept("text/html;q=0.8, text/markdown")).toEqual([{ type: "text/html", q: 0.8 }, { type: "text/markdown", q: 1 }]);
  });
  it("serves Markdown only when asked for explicitly", () => {
    expect(prefersMarkdown("text/markdown")).toBe(true);
    expect(prefersMarkdown("text/markdown, text/html;q=0.9")).toBe(true);
    expect(prefersMarkdown("text/html, text/markdown")).toBe(true); // tie: explicit Markdown wins
    expect(prefersMarkdown("text/html, text/markdown;q=0.5")).toBe(false);
    expect(prefersMarkdown("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")).toBe(false);
    expect(prefersMarkdown("*/*")).toBe(false);
    expect(prefersMarkdown(null)).toBe(false);
    expect(prefersMarkdown("text/markdown;q=0")).toBe(false);
  });
  it("adds Accept to Vary once", () => {
    expect(addVary("rsc, next-router-state-tree", "Accept")).toBe("rsc, next-router-state-tree, Accept");
    expect(addVary("accept", "Accept")).toBe("accept");
    expect(addVary(null, "Accept")).toBe("Accept");
  });
});

describe("MCP detection on /mcp", () => {
  it("routes JSON-RPC and SSE requests to the MCP server", () => {
    expect(isMcpRequest("POST", "application/json, text/event-stream")).toBe(true);
    expect(isMcpRequest("DELETE", null)).toBe(true);
    expect(isMcpRequest("GET", "text/event-stream")).toBe(true);
    expect(isMcpRequest("GET", "application/json")).toBe(true);
  });
  it("keeps the docs page for browsers, curl and Markdown readers", () => {
    expect(isMcpRequest("GET", "text/html,*/*;q=0.8")).toBe(false);
    expect(isMcpRequest("GET", "*/*")).toBe(false);
    expect(isMcpRequest("GET", "text/markdown")).toBe(false);
    expect(isMcpRequest("HEAD", "application/json")).toBe(false);
  });
});

describe("routeKind", () => {
  it("classifies paths", () => {
    expect(routeKind("/")).toBe("markdown");
    expect(routeKind("/docs/")).toBe("markdown");
    expect(routeKind("/job/senior-engineer-0123456789ab")).toBe("markdown");
    expect(routeKind("/startups/company/acme")).toBe("markdown");
    expect(routeKind("/jobs")).toBe("html");
    expect(routeKind("/jobs/country/india")).toBe("html");
    expect(routeKind("/account/settings")).toBe("html");
    expect(routeKind("/about/opengraph-image")).toBe("html");
    expect(routeKind("/__ora-404-probe")).toBe("unknown");
    expect(routeKind("/jobs/a/b/c")).toBe("unknown");
    expect(routeKind("/.well-known/search")).toBe("html"); // own route, keeps its own format
    expect(routeKind("/mcp/server-card")).toBe("html");
  });
});

const BROWSER = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "accept-language": "en-US,en;q=0.9" };
const req = (path: string, init: { method?: string; accept?: string; headers?: Record<string, string> } = {}) =>
  new NextRequest(`https://remora.works${path}`, { method: init.method ?? "GET", headers: { ...BROWSER, ...(init.accept ? { accept: init.accept } : {}), ...init.headers } });
const signedIn = { cookie: `${SESSION_COOKIES[1]}=abc.def` };
const cdnTtl = (res: Response) => res.headers.get("vercel-cdn-cache-control");
const rewriteOf = (res: Response) => res.headers.get("x-middleware-rewrite");

describe("proxy", () => {
  it("turns bots and scripts away before rendering, but lets people and link previews in", async () => {
    const blocked: Record<string, string>[] = [
      { "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)" },
      { "user-agent": "curl/8.7.1" },
      { "user-agent": "python-requests/2.32" },
      { "user-agent": "" },
      { "user-agent": BROWSER["user-agent"] }, // a browser string without Accept-Language
      { "user-agent": "Mozilla/5.0 HeadlessChrome/131.0", "accept-language": "en" },
    ];
    for (const headers of blocked) expect(proxy(new NextRequest("https://remora.works/job/x-1", { headers })).status).toBe(403);
    expect(proxy(req("/job/x-1")).status).not.toBe(403);
    // Browsers built into apps (Claude desktop, Electron) carry the app's name; they are people, not crawlers.
    expect(proxy(req("/job/x-1", { headers: { "user-agent": "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Claude/19.9 Chrome/156.0 Safari/537.36" } })).status).not.toBe(403);
    expect(proxy(req("/job/x-1", { headers: { "user-agent": "Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)" } })).status).toBe(403);
    expect(proxy(new NextRequest("https://remora.works/job/x-1", { headers: { "user-agent": "WhatsApp/2.23.20.0" } })).status).not.toBe(403);
    await expect(markdownGET(new Request("https://remora.works/api/md?path=/jobs", { headers: { "user-agent": "curl/8" } }))).resolves.toHaveProperty("status", 403);
    // Search engines and answer bots bring people back, so they may read every public page.
    for (const ua of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0 Safari/537.36",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
      "Claude-User/1.0 (+Claude-User@anthropic.com)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
    ]) expect(proxy(new NextRequest("https://remora.works/job/x-1", { headers: { "user-agent": ua } })).status).not.toBe(403);
    // Crawlers that read everything and send no one back stay out.
    for (const ua of ["Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)", "CCBot/2.0 (https://commoncrawl.org/faq/)", "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)"])
      expect(proxy(new NextRequest("https://remora.works/job/x-1", { headers: { "user-agent": ua } })).status).toBe(403);
    // OpenAI's ads reviewer must reach landing pages, or ChatGPT ads fail review.
    expect(proxy(new NextRequest("https://remora.works/jobs", { headers: { "user-agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-AdsBot/1.0; +https://openai.com/adsbot" } })).status).not.toBe(403);
    // MCP clients keep using the MCP endpoint.
    expect(rewriteOf(proxy(new NextRequest("https://remora.works/mcp", { method: "POST", headers: { accept: "application/json, text/event-stream" } })))).toContain("/api/mcp");
  });
  it("rewrites Markdown requests for the homepage and sets Vary: Accept", () => {
    const res = proxy(req("/", { accept: "text/markdown" }));
    expect(rewriteOf(res)).toBe("https://remora.works/api/md?path=%2F");
    expect(res.headers.get("vary")).toContain("Accept");
  });
  it("leaves signed-in HTML requests alone but still varies on Accept", () => {
    const res = proxy(req("/", { accept: "text/html", headers: signedIn }));
    expect(rewriteOf(res)).toBeNull();
    expect(cdnTtl(res)).toBeNull();
    expect(res.headers.get("link")).toContain('</.well-known/api-catalog>; rel="api-catalog"');
    expect(res.headers.get("link")).toContain('rel="service-doc"');
    expect(res.headers.get("vary")).toContain("Accept");
  });
  it("sends unknown paths to the Markdown 404 and keeps HTML-only pages as HTML", () => {
    expect(rewriteOf(proxy(req("/nope", { accept: "text/markdown" })))).toContain("/api/md?path=%2Fnope");
    expect(rewriteOf(proxy(req("/jobs", { accept: "text/markdown", headers: signedIn })))).toBeNull();
  });
  it("lets the CDN cache public pages for signed-out visitors, keyed by country", () => {
    const res = proxy(req("/job/engineer-abc123", { accept: "text/html", headers: { "x-vercel-ip-country": "IN" } }));
    expect(rewriteOf(res)).toBe("https://remora.works/job/engineer-abc123?_cdn=xx");
    expect(res.headers.get("link")).toBeNull();
    // Only the visitor's own country pick keys the cache, never the IP country.
    expect(rewriteOf(proxy(req("/jobs?level=senior", { headers: { "x-vercel-ip-country": "IN", cookie: "remora-country=de" } })))).toBe("https://remora.works/jobs?level=senior&_cdn=de");
    expect(rewriteOf(proxy(req("/")))).toBe("https://remora.works/?_cdn=xx");
    expect(proxy(req("/")).headers.get("link")).toContain('rel="api-catalog"');
  });
  it("sets the CDN lifetime in next.config, only without a session cookie", async () => {
    const rules = (await nextConfig.headers!()).filter((r) => r.headers.some((h) => h.key === "Vercel-CDN-Cache-Control"));
    const pages = rules.filter((r) => r.missing);
    expect(pages.map((r) => r.source)).toEqual([...CDN_CACHEABLE_SOURCES, ...CDN_LONG_CACHE_SOURCES]);
    for (const r of pages) expect(r.missing?.map((m) => m.key)).toEqual(SESSION_COOKIES);
    // The only rules cached for everyone are content that's the same for everyone.
    expect(rules.filter((r) => !r.missing).map((r) => r.source)).toEqual(["/sitemap/:path*", "/(.*)/opengraph-image(.*)"]);
    expect(rules.some((r) => /dashboard|account|pricing|admin/.test(r.source))).toBe(false);
  });
  it("keeps signed-out pages at the edge for an hour, detail pages and preview images a day", () => {
    expect(edgeTtl("/")).toBe(3600);
    expect(edgeTtl("/jobs")).toBe(3600);
    expect(edgeTtl("/about")).toBe(3600);
    expect(edgeTtl("/job/engineer-abc123")).toBe(86400);
    expect(edgeTtl("/jobs/company/acme")).toBe(86400);
    expect(edgeTtl("/startups/company/acme")).toBe(86400);
    expect(edgeTtl("/job/engineer-abc123/opengraph-image")).toBe(86400);
    expect(edgeTtl("/sitemap/0.xml")).toBe(21600);
    for (const p of ["/dashboard", "/account/saved", "/pricing", "/admin", "/api/health", "/login"]) expect(edgeTtl(p)).toBe(0);
  });
  it("keys the edge cache by country and HTML vs Markdown, and skips signed-in or non-GET requests", () => {
    const key = (path: string, init?: RequestInit) => edgeCacheKey(new Request(`https://remora.works${path}`, init))?.url ?? null;
    expect(key("/jobs?level=senior")).toBe("https://remora.works/jobs?_cdn=xx&level=senior");
    expect(key("/jobs", { headers: { cookie: "remora-country=DE" } })).toBe("https://remora.works/jobs?_cdn=de");
    expect(key("/job/x-1", { headers: { accept: "text/markdown" } })).toBe("https://remora.works/job/x-1?_cdn=xx&_md=1");
    // Preview images and sitemaps are the same for every country.
    expect(key("/job/x-1/opengraph-image", { headers: { cookie: "remora-country=in" } })).toBe("https://remora.works/job/x-1/opengraph-image");
    for (const name of SESSION_COOKIES) expect(key("/jobs", { headers: { cookie: `${name}=abc` } })).toBeNull();
    expect(key("/jobs", { method: "POST" })).toBeNull();
    expect(key("/pricing")).toBeNull();
  });
  it("never caches signed-in, private or non-GET requests", () => {
    expect(rewriteOf(proxy(req("/job/x-1/opengraph-image", { headers: { "x-vercel-ip-country": "IN" } })))).toBeNull();
    for (const r of [req("/jobs", { headers: signedIn }), req("/dashboard"), req("/account/saved"), req("/pricing"), req("/jobs", { method: "POST" })]) {
      const res = proxy(r);
      expect(cdnTtl(res)).toBeNull();
      expect(rewriteOf(res)).toBeNull();
    }
  });
  it("rewrites MCP clients on /mcp to the MCP handler", () => {
    expect(rewriteOf(proxy(req("/mcp", { method: "POST", accept: "application/json, text/event-stream" })))).toBe("https://remora.works/api/mcp");
    expect(rewriteOf(proxy(req("/mcp", { accept: "text/html" })))).toBeNull();
  });
});

describe("Markdown route", () => {
  const get = (path: string) => markdownGET(new Request(`https://remora.works/api/md?path=${encodeURIComponent(path)}`, { headers: BROWSER }));
  it("renders static pages as Markdown", async () => {
    for (const p of ["/docs", "/mcp", "/contact"]) {
      const res = await get(p);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toMatch(/^text\/markdown/);
      expect(res.headers.get("vary")).toBe("Accept");
      const body = await res.text();
      expect(body).toMatch(/^---\nagent:\n/); // Search for Agents front matter
      expect(body).toMatch(/^# /m);
    }
  });
  it("returns a Markdown 404 with links for unknown paths", async () => {
    const res = await get("/__ora-404-probe");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toMatch(/^text\/markdown/);
    const body = await res.text();
    expect(body).toContain("404");
    expect(body).toContain("/llms.txt");
  });
  it("reads the page path from the proxy header on a rewrite", async () => {
    const res = await markdownGET(new Request("https://remora.works/__ora-404-probe", { headers: { ...BROWSER, "x-remora-md-path": "/__ora-404-probe" } }));
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("`/__ora-404-probe`");
  });
  it("404 body is self-explanatory", () => {
    expect(notFoundMarkdown("/x").length).toBeGreaterThan(20);
  });
});

describe("llms.txt", () => {
  it("follows the llmstxt.org shape and says when to use Remora", async () => {
    const res = llmsGET();
    expect(res.headers.get("content-type")).toMatch(/^text\/plain/);
    const body = llmsTxt();
    expect(body).toMatch(/^# \S+/);
    expect(body.split("\n")[2]).toMatch(/^> /);
    expect(body).toMatch(/^## When to use /m);
    expect(body).toMatch(/^## How to call /m);
    expect(body).toMatch(/^- \[.+\]\(https?:\/\/.+\/docs\): /m);
  });
});

describe("Organization JSON-LD", () => {
  it("has description and contactPoint", () => {
    const org = organizationLd();
    expect(org.description).toBeTruthy();
    expect(org.contactPoint).toMatchObject({ "@type": "ContactPoint", contactType: "customer support" });
    expect(org.knowsAbout).toContain("Remote jobs");
  });
});
