import { agentFrontMatter } from "@/lib/discovery";
import { searchCompanies } from "@/lib/companies";
import { formatSalary, remoteLabel } from "@/lib/format";
import { jobPath, searchJobs } from "@/lib/jobs";
import { absUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Search for Agents: `GET /.well-known/search?q=` → Markdown results across jobs and startups. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  const headers = { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400", "Access-Control-Allow-Origin": "*", "X-Robots-Tag": "noindex" };
  if (!q) {
    return new Response(`${agentFrontMatter()}# Search results for: (empty query)\n\nPass a query, e.g. \`${absUrl("/.well-known/search")}?q=senior+rust+engineer\`.\n`, { status: 400, headers });
  }
  const [jobs, companies] = await Promise.all([searchJobs({ q }, 1, 10), searchCompanies({ q }, 1, 5)]);
  const jobLines = jobs.jobs.map((j, i) => `${i + 1}. [${j.title} at ${j.company.name}](${absUrl(jobPath(j))}) - ${remoteLabel(j)}${formatSalary(j) ? ` · ${formatSalary(j)}` : ""}`);
  const companyLines = companies.companies.map((c, i) => `${i + 1}. [${c.name}](${absUrl(`/startups/company/${c.slug}`)})${c.oneLiner ? ` - ${c.oneLiner}` : ""}${c.remoteJobs ? ` (${c.remoteJobs} open remote roles)` : ""}`);
  const body = `${agentFrontMatter()}# Search results for: ${q}

${SITE_NAME} index of remote jobs (read from company career pages) and startups. Ranked by relevance.

## Remote jobs (${jobs.total} matches)

${jobLines.join("\n") || "No matching jobs."}

More: ${absUrl(`/jobs?q=${encodeURIComponent(q)}`)}

## Startups (${companies.total} matches)

${companyLines.join("\n") || "No matching startups."}

More: ${absUrl(`/startups?q=${encodeURIComponent(q)}`)}
`;
  return new Response(body, { headers });
}
