import { createHash } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { z } from "zod";
import { db, t } from "@/db";
import { getCompany, logoFor, searchCompanies } from "@/lib/companies";
import { getEntitlements } from "@/lib/entitlements";
import { formatSalary, remoteLabel } from "@/lib/format";
import { getJob, jobPath, searchJobs } from "@/lib/jobs";
import { MCP_VERSION, WEBMCP_TOOLS } from "@/lib/discovery";
import { absUrl } from "@/lib/site";

export const maxDuration = 60;

type Ctx = { http?: { authInfo?: { clientId?: string } } };
const userOf = (ctx: unknown) => {
  const id = (ctx as Ctx)?.http?.authInfo?.clientId;
  return id && id !== "anonymous" ? id : null;
};
const text = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });

async function bumpUsage(userId: string, metric: string, by: number) {
  const day = new Date().toISOString().slice(0, 10);
  const [r] = await db
    .insert(t.usageCounters)
    .values({ userId, metric, day, count: by })
    .onConflictDoUpdate({ target: [t.usageCounters.userId, t.usageCounters.metric, t.usageCounters.day], set: { count: sql`${t.usageCounters.count} + ${by}` } })
    .returning({ count: t.usageCounters.count });
  return r.count;
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_jobs",
      {
        title: "Search remote jobs",
        description: "Search active remote jobs read from company career pages. Free: 5 results. Premium: 15 per page, with apply links.",
        inputSchema: z.object({
          query: z.string().max(120).optional().describe("Keywords, e.g. 'senior rust engineer'"),
          country: z.string().length(2).optional().describe("ISO 3166 alpha-2 country the applicant lives in, e.g. IN"),
          category: z.string().optional().describe("engineering, design, product, data, ai-ml, devops, marketing, sales, ..."),
          worldwide: z.boolean().optional(),
          page: z.number().int().min(1).max(50).optional(),
        }),
      },
      async ({ query, country, category, worldwide, page }, ctx) => {
        const userId = userOf(ctx);
        const ent = await getEntitlements(userId);
        const per = ent.features.mcpJobsPerSearch || 5;
        const p = ent.premium ? (page ?? 1) : 1;
        const res = await searchJobs({ q: query, country: country?.toUpperCase(), category, worldwide }, p, per);
        return text({
          total: res.total,
          page: p,
          plan: ent.premium ? "premium" : "free",
          jobs: res.jobs.map((j) => ({ id: j.publicId, title: j.title, company: j.company.name, location: remoteLabel(j), salary: formatSalary(j), posted: j.postedAt ?? j.firstSeenAt, url: absUrl(jobPath(j)) })),
          ...(ent.premium ? {} : { note: `Free MCP access returns ${per} results. Premium unlocks pagination, apply links and founder data: ${absUrl("/pricing")}` }),
        });
      },
    );

    server.registerTool(
      "get_job_details",
      { title: "Get job details", description: "Full details for a job id returned by search_jobs. Apply link and full description require Premium.", inputSchema: z.object({ id: z.string().regex(/^[0-9a-f]{12}$/) }) },
      async ({ id }, ctx) => {
        const ent = await getEntitlements(userOf(ctx));
        const j = await getJob(id, ent);
        if (!j) return text({ error: "Job not found" });
        return text({ id: j.publicId, title: j.title, company: j.company.name, status: j.status, location: remoteLabel(j), countries: j.countries, salary: formatSalary(j), level: j.experienceLevel, type: j.employmentType, skills: j.skills, lastVerified: j.lastSeenAt, description: j.descriptionHtml ? j.descriptionHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 6000) : j.descriptionPreview, applyUrl: j.applyUrl ?? (ent.premium ? null : "Premium required"), url: absUrl(jobPath(j)) });
      },
    );

    server.registerTool(
      "search_startups",
      {
        title: "Search startups",
        description: "Search the startup database by name/keywords, country, industry and hiring status.",
        inputSchema: z.object({ query: z.string().max(100).optional(), country: z.string().length(2).optional(), industry: z.string().optional().describe("ai, fintech, b2b, healthcare, consumer, education, ..."), hiring: z.boolean().optional(), page: z.number().int().min(1).max(50).optional() }),
      },
      async ({ query, country, industry, hiring, page }, ctx) => {
        const ent = await getEntitlements(userOf(ctx));
        const per = ent.features.mcpCompaniesPerSearch || 6;
        const res = await searchCompanies({ q: query, country: country?.toUpperCase(), industry, hiring }, ent.premium ? (page ?? 1) : 1, per);
        return text({ total: res.total, companies: res.companies.map((c) => ({ slug: c.slug, name: c.name, oneLiner: c.oneLiner, city: c.hqCity, country: c.countryCode, teamSize: c.teamSize, remoteJobs: c.remoteJobs, logo: logoFor(c), url: absUrl(`/startups/company/${c.slug}`) })) });
      },
    );

    server.registerTool(
      "get_company_details",
      { title: "Get company details", description: "Company profile by slug. Premium includes careers page, LinkedIn and founders.", inputSchema: z.object({ slug: z.string().max(120) }) },
      async ({ slug }, ctx) => {
        const ent = await getEntitlements(userOf(ctx));
        const c = await getCompany(slug, { features: { ...ent.features, founderEmails: false } });
        if (!c) return text({ error: "Company not found" });
        return text({ name: c.name, oneLiner: c.oneLiner, description: c.description, website: c.website, hq: [c.hqCity, c.hqCountry].filter(Boolean).join(", "), teamSize: c.teamSize, founded: c.foundedYear, stage: c.stage, batch: c.batch, remoteJobs: c.remoteJobs, careersUrl: c.careersUrl, linkedinUrl: c.linkedinUrl, founders: c.founders.map((f) => ({ name: f.name, title: f.title, linkedinUrl: f.linkedinUrl })), url: absUrl(`/startups/company/${c.slug}`) });
      },
    );

    server.registerTool(
      "search_founders",
      { title: "Get founder contacts", description: "Founders and published/verified contact details for up to 10 company slugs. Premium only; counts toward a daily company limit.", inputSchema: z.object({ slugs: z.array(z.string().max(120)).min(1).max(10) }) },
      async ({ slugs }, ctx) => {
        const userId = userOf(ctx);
        const ent = await getEntitlements(userId);
        if (!userId || !ent.features.founderEmails) return text({ error: `Founder contacts require Premium and an API key: ${absUrl("/pricing")}` });
        const used = await bumpUsage(userId, "mcp_founder_companies", slugs.length);
        if (used > ent.features.mcpFounderCompaniesPerDay) return text({ error: `Daily limit of ${ent.features.mcpFounderCompaniesPerDay} companies reached. Resets at 00:00 UTC.` });
        const out = [];
        for (const slug of slugs) {
          const c = await getCompany(slug, ent);
          if (c) out.push({ company: c.name, slug, founders: c.founders.map((f) => ({ name: f.name, title: f.title, linkedinUrl: f.linkedinUrl, email: f.email, emailStatus: f.emailStatus ?? (f.email ? "unverified" : null) })) });
        }
        return text({ results: out, note: "Only publicly published contacts are included. Respect anti-spam laws and the person's preferences." });
      },
    );
  },
  { serverInfo: { name: "remora", version: MCP_VERSION }, experimental_webMcp: { tools: WEBMCP_TOOLS } },
);

/** API keys: `Authorization: Bearer rmr_...`. Missing key → anonymous free tier. */
const verify = async (_req: Request, token?: string) => {
  if (!token) return { token: "", clientId: "anonymous", scopes: [] };
  const hash = createHash("sha256").update(token).digest("hex");
  const key = await db.query.apiKeys.findFirst({ where: and(eq(t.apiKeys.keyHash, hash), isNull(t.apiKeys.revokedAt)) });
  if (!key) return undefined;
  db.update(t.apiKeys).set({ lastUsedAt: new Date() }).where(eq(t.apiKeys.id, key.id)).catch(() => {});
  return { token, clientId: key.userId, scopes: ["read"] };
};

const authed = withMcpAuth(handler, verify, { required: false });
export { authed as GET, authed as POST };
