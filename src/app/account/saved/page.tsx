import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { JobCard } from "@/components/job-card";
import { ListCard } from "@/components/surface";
import { getJobsByIds } from "@/lib/jobs";
import { requireUser } from "@/lib/session";

export default async function SavedJobs() {
  const user = await requireUser();
  const saved = await db.select({ id: t.savedJobs.jobId }).from(t.savedJobs).where(eq(t.savedJobs.userId, user.id)).orderBy(desc(t.savedJobs.createdAt));
  const jobs = await getJobsByIds(saved.map((s) => s.id));
  const statusRows = jobs.length ? await db.query.jobs.findMany({ where: (j, { inArray }) => inArray(j.id, jobs.map((x) => x.id)), columns: { id: true, status: true } }) : [];
  const expired = new Set(statusRows.filter((r) => r.status !== "active").map((r) => r.id));
  const ordered = saved.map((s) => jobs.find((j) => j.id === s.id)).filter(Boolean) as typeof jobs;
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-[-0.03em]">Saved jobs</h1>
      {ordered.length ? (
        <ListCard>
          {ordered.map((j) => (
            <div key={j.id} className={expired.has(j.id) ? "opacity-60" : ""}>
              {expired.has(j.id) && <div className="px-4 pt-3 font-mono text-[11px] text-muted-foreground">No longer listed by the company</div>}
              <JobCard job={j} saved />
            </div>
          ))}
        </ListCard>
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing saved yet. <Link href="/jobs" className="underline">Browse jobs</Link> and tap the bookmark.
        </p>
      )}
    </div>
  );
}
