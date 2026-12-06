import { FREE_FALLBACK } from "@/lib/entitlements";
import { formatSalary, levelName, remoteLabel, typeName } from "@/lib/format";
import { getJob, parseJobParam } from "@/lib/jobs";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remote job on Remora";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const id = parseJobParam((await params).slug);
  const job = id ? await getJob(id, { features: FREE_FALLBACK }) : null;
  if (!job) return ogImage({ eyebrow: "Remote job", title: "This job is no longer listed", subtitle: "Browse open remote roles on Remora." });
  return ogImage({
    eyebrow: job.status === "active" ? "Remote job" : "Expired job",
    badge: job.company.name,
    title: job.title,
    subtitle: `at ${job.company.name}`,
    facts: [remoteLabel(job), formatSalary(job), levelName(job.experienceLevel), typeName(job.employmentType)],
  });
}
