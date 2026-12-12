import Link from "next/link";
import { EmptyState } from "@/components/surface";
import { Card, CardContent } from "@/components/ui/card";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { AlertRowActions, DeleteSavedSearch } from "@/components/alert-actions";
import { categoryName, skillName } from "@/lib/format";
import { countryName } from "@/lib/geo";
import { getViewer, requireUser } from "@/lib/session";
import type { JobQuery } from "@/db/schema";

function describe(q: JobQuery) {
  return [q.q && `“${q.q}”`, q.category && categoryName(q.category), q.country && `from ${countryName(q.country)}`, q.worldwide && "worldwide", q.skill && skillName(q.skill), q.minSalary && `$${q.minSalary / 1000}k+`, q.level, q.company]
    .filter(Boolean)
    .join(" · ") || "All remote jobs";
}
function toQs(q: JobQuery) {
  return new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => [k, v === true ? "1" : String(v)])).toString();
}

export default async function AlertsPage() {
  const user = await requireUser();
  const { ent } = await getViewer();
  const [alerts, searches] = await Promise.all([
    db.select().from(t.alerts).where(eq(t.alerts.userId, user.id)).orderBy(desc(t.alerts.createdAt)),
    db.select().from(t.savedSearches).where(eq(t.savedSearches.userId, user.id)).orderBy(desc(t.savedSearches.createdAt)),
  ]);
  return (
    <div className="space-y-10">
      <section>
        <div className="mb-1 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-[-0.03em]">Job alerts</h1>
          <span className="text-sm text-muted-foreground">
            {alerts.length} / {ent.features.maxAlerts}
          </span>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Create an alert from any search on the <Link href="/jobs" className="underline">jobs page</Link>. Digests are emailed in the morning (UTC).
        </p>
        <div className="flex flex-col gap-2">
          {alerts.map((a) => (
            <Card key={a.id}>
            <CardContent className="flex items-center gap-4">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{a.name}</div>
                <div className="truncate text-sm text-muted-foreground">
                  {describe(a.query)} · {a.frequency}
                  {a.lastSentAt ? ` · last sent ${a.lastSentAt.toLocaleDateString()}` : ""}
                </div>
              </div>
              <Link href={`/jobs?${toQs(a.query)}`} className="text-sm underline">View</Link>
              <AlertRowActions id={a.id} active={a.active} />
            </CardContent>
            </Card>
          ))}
          {!alerts.length && <EmptyState>No alerts yet.</EmptyState>}
        </div>
        {!ent.premium && <p className="mt-3 text-sm text-muted-foreground">Free accounts get 1 alert. <Link href="/pricing" className="font-medium text-foreground underline underline-offset-4">Premium</Link> includes 20 alerts and company alerts.</p>}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Saved searches</h2>
        {ent.features.savedSearches === 0 ? (
          <p className="text-sm text-muted-foreground">Saved searches are part of <Link href="/pricing" className="font-medium text-foreground underline underline-offset-4">Premium</Link>.</p>
        ) : searches.length ? (
          <div className="flex flex-col gap-2">
            {searches.map((s) => (
              <Card key={s.id} size="sm">
              <CardContent className="flex items-center gap-4">
                <Link href={`/jobs?${toQs(s.query)}`} className="min-w-0 flex-1">
                  <div className="font-medium">{s.name}</div>
                  <div className="truncate text-sm text-muted-foreground">{describe(s.query)}</div>
                </Link>
                <DeleteSavedSearch id={s.id} />
              </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Use “Save search” on the jobs page.</p>
        )}
      </section>
    </div>
  );
}
