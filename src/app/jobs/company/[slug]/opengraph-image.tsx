import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { nf } from "@/lib/format";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Company remote jobs on Remora";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const c = await db.query.companies.findFirst({ where: eq(t.companies.slug, (await params).slug), columns: { name: true, remoteJobs: true, oneLiner: true } });
  if (!c) return ogImage({ eyebrow: "Remote jobs", title: "Remote jobs, straight from the company." });
  return ogImage({ eyebrow: "Remote jobs", badge: c.name, title: `${c.name} remote jobs`, subtitle: c.oneLiner, live: c.remoteJobs ? `${nf(c.remoteJobs)} open now` : null, facts: [c.remoteJobs ? null : "No open roles right now", "From their own job board"] });
}
