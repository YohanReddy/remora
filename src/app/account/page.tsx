import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { JobCard } from "@/components/job-card";
import { getJobsByIds } from "@/lib/jobs";
import { getViewer, requireUser } from "@/lib/session";

export default async function AccountPage() {
  const user = await requireUser();
  const { ent } = await getViewer();
  const recent = await db.select({ id: t.recentViews.jobId }).from(t.recentViews).where(eq(t.recentViews.userId, user.id)).orderBy(desc(t.recentViews.viewedAt)).limit(10);
  const jobs = await getJobsByIds(recent.map((r) => r.id));
  const ordered = recent.map((r) => jobs.find((j) => j.id === r.id)).filter(Boolean) as typeof jobs;
  return (
    <div className="space-y-8">
      <div className="rounded-xl border p-5">
        <div className="text-lg font-semibold">{user.name || user.email}</div>
        <div className="text-sm text-muted-foreground">{user.email}</div>
        <div className="mt-3 text-sm">
          Plan: <span className="font-medium">{ent.premium ? "Premium" : "Free"}</span>
          {ent.periodEnd && <span className="text-muted-foreground"> · access until {ent.periodEnd.toLocaleDateString()}</span>}
          {!ent.premium && (
            <Link href="/pricing" className="ml-2 text-brand underline">
              Upgrade
            </Link>
          )}
        </div>
      </div>
      <section>
        <h2 className="mb-3 font-semibold">Recently viewed jobs</h2>
        {ordered.length ? <div className="space-y-2">{ordered.map((j) => <JobCard key={j.id} job={j} showSave={false} />)}</div> : <p className="text-sm text-muted-foreground">Jobs you open will show up here.</p>}
      </section>
    </div>
  );
}
