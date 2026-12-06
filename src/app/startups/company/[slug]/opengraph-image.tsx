import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { nf } from "@/lib/format";
import { countryName } from "@/lib/geo";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Startup profile on Remora";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const c = await db.query.companies.findFirst({
    where: eq(t.companies.slug, (await params).slug),
    columns: { name: true, oneLiner: true, hqCity: true, countryCode: true, industry: true, foundedYear: true, teamSize: true, remoteJobs: true },
  });
  if (!c) return ogImage({ eyebrow: "Startup", title: "Explore startups worldwide." });
  const where = [c.hqCity, c.countryCode && countryName(c.countryCode)].filter(Boolean).join(", ");
  return ogImage({
    eyebrow: c.industry ?? "Startup",
    badge: c.name,
    title: c.name,
    subtitle: c.oneLiner,
    live: c.remoteJobs ? `Hiring · ${nf(c.remoteJobs)} remote roles` : null,
    facts: [where, c.foundedYear ? `Founded ${c.foundedYear}` : null, c.teamSize ? `${nf(c.teamSize)} people` : null],
  });
}
