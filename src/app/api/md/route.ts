import { isBlockedClient } from "@/lib/bots";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { contactMarkdown, docsMarkdown, mcpMarkdown, notFoundMarkdown } from "@/lib/agent-content";
import { MD_PATH_HEADER, routeKind } from "@/lib/agent";
import { agentFrontMatter } from "@/lib/discovery";
import { getCompany } from "@/lib/companies";
import { getEntitlements } from "@/lib/entitlements";
import { formatSalary, nf, remoteLabel } from "@/lib/format";
import { getJob, jobPath, parseJobParam, searchJobs, siteStats } from "@/lib/jobs";
import { absUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { SOURCE_NAMES } from "@/lib/source-types";

export const dynamic = "force-dynamic";

/**
 * Markdown renditions of public pages. Reached through proxy.ts when a request sends
 * `Accept: text/markdown`; `?path=` is the page that was asked for.
 */
export async function GET(req: Request) {
  // Called directly, this route skips src/proxy.ts; keep bots from rendering every page through it.
  if (isBlockedClient(req.headers)) return new Response("Automated access is not allowed.\n", { status: 403, headers: { "Cache-Control": "no-store" } });
  const url = new URL(req.url);
  const path = req.headers.get(MD_PATH_HEADER) || url.searchParams.get("path") || (url.pathname !== "/api/md" ? url.pathname : "/");
  const body = routeKind(path) === "markdown" ? await render(path.length > 1 ? path.replace(/\/$/, "") : path) : null;
  return new Response(agentFrontMatter() + (body ?? notFoundMarkdown(path)), {
    status: body ? 200 : 404,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control": body ? "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" : "public, max-age=300, s-maxage=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function render(path: string): Promise<string | null> {
  if (path === "/") return home();
  if (path === "/about") return about();
  if (path === "/docs") return docsMarkdown();
  if (path === "/mcp") return mcpMarkdown();
  if (path === "/contact") return contactMarkdown();
  if (path.startsWith("/job/")) return job(path.slice(5));
  if (path.startsWith("/startups/company/")) return company(path.slice(18));
  return null;
}

async function home() {
  const [stats, feed] = await Promise.all([siteStats(), searchJobs({}, 1, 10)]);
  const jobs = feed.jobs.map((j) => `- [${j.title}](${absUrl(jobPath(j))}) - ${j.company.name} · ${remoteLabel(j)}${formatSalary(j) ? ` · ${formatSalary(j)}` : ""}`).join("\n");
  return `# ${SITE_NAME} - ${SITE_TAGLINE}

${SITE_DESCRIPTION}

${nf(stats.remote)} remote roles open now (${nf(stats.today)} new in the last 24 hours) from ${nf(stats.hiring)} hiring companies, read directly from their own job boards. ${nf(stats.companies)} startups profiled.

## Newest remote jobs

${jobs || "No jobs indexed yet."}

## Explore

- [Search remote jobs](${absUrl("/jobs")}) by country, category, salary and level
- [Startups](${absUrl("/startups")}) and the [startup map](${absUrl("/map")})
- [Resume checker](${absUrl("/resume-checker")})
- [Pricing](${absUrl("/pricing")}): searching is free; Premium unlocks apply links, full descriptions and founder profiles

## For agents

- [${SITE_NAME} API docs](${absUrl("/docs")}) and the [MCP server](${absUrl("/mcp")}) (\`${absUrl("/mcp")}\`, Streamable HTTP)
- [llms.txt](${absUrl("/llms.txt")})
- [About & data sources](${absUrl("/about")}) · [Contact](${absUrl("/contact")})
`;
}

async function about() {
  const [s] = await db.execute<{ sources: number; jobs: number; companies: number }>(sql`
    select (select count(*)::int from sources where enabled) sources,
           (select count(*)::int from jobs where status = 'active') jobs,
           (select count(*)::int from companies) companies`);
  return `# About ${SITE_NAME}

Remote jobs and startups, read directly from the companies themselves. ${SITE_NAME} tracks ${nf(s.jobs)} open roles from ${nf(s.sources)} company job boards and profiles ${nf(s.companies)} startups.

## Where jobs come from

Every job is read from the public job-board feed a company publishes (${SOURCE_NAMES} boards). ${SITE_NAME} doesn't repost from other job sites, accept paid placements, or write listings. Each listing links to the company's original posting.

- Freshness: boards are re-read several times a day; each job shows when it was last verified.
- Expiry: roles that disappear from the company's board are removed from search; jobs not seen for 7 days are expired.
- Remote only: remote and hybrid roles, with location text parsed into eligible countries and regions. Confirm eligibility in the original posting.

## Where startup data comes from

Company profiles start from the openly licensed Y Combinator company directory dataset, enriched with each company's public job board and geocoded headquarters.

## Founder information

Only founder details published publicly by the founder or company are shown (names, titles, LinkedIn and X), each with its source. Corrections and removal: ${absUrl("/corrections")}.
`;
}

async function job(param: string) {
  const id = parseJobParam(param);
  if (!id) return null;
  const j = await getJob(id, (await getEntitlements(null)));
  if (!j) return null;
  const desc = j.descriptionHtml ? j.descriptionHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 6000) : j.descriptionPreview;
  const facts = [
    ["Company", j.company.name],
    ["Status", j.status],
    ["Location", remoteLabel(j)],
    ["Salary", formatSalary(j)],
    ["Level", j.experienceLevel],
    ["Type", j.employmentType],
    ["Skills", j.skills?.join(", ")],
    ["Last verified", j.lastSeenAt ? new Date(j.lastSeenAt).toISOString() : null],
    ["Apply", j.applyUrl ?? `Premium required (${absUrl("/pricing")})`],
  ].filter(([, v]) => v) as [string, string][];
  return `# ${j.title} at ${j.company.name}

${facts.map(([k, v]) => `- ${k}: ${v}`).join("\n")}

## Description

${desc}

Canonical page: ${absUrl(jobPath(j))}
`;
}

async function company(slug: string) {
  const c = await getCompany(decodeURIComponent(slug), await getEntitlements(null));
  if (!c) return null;
  const facts = [
    ["Website", c.website],
    ["HQ", [c.hqCity, c.hqCountry].filter(Boolean).join(", ")],
    ["Industry", c.industry],
    ["Team size", c.teamSize ? String(c.teamSize) : null],
    ["Founded", c.foundedYear ? String(c.foundedYear) : null],
    ["Batch", c.batch],
    ["Open remote roles", c.remoteJobs > 0 ? `${nf(c.remoteJobs)} - ${absUrl(`/jobs/company/${c.slug}`)}` : "None right now"],
  ].filter(([, v]) => v) as [string, string][];
  return `# ${c.name}

${c.oneLiner ?? ""}

${facts.map(([k, v]) => `- ${k}: ${v}`).join("\n")}

${c.description ? `## About\n\n${c.description}\n` : ""}
Canonical page: ${absUrl(`/startups/company/${c.slug}`)}
`.replace(/\n{3,}/g, "\n\n");
}
