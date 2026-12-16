import Link from "next/link";
import { EmptyState } from "@/components/surface";
import { Card, CardContent } from "@/components/ui/card";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { AlertRowActions, DeleteSavedSearch } from "@/components/alert-actions";
import { describeQuery as describe, queryString as toQs } from "@/lib/job-query";
import { getViewer, requireUser } from "@/lib/session";

export default async function AlertsPage({ searchParams }: PageProps<"/account/alerts">) {
  const user = await requireUser("/account/alerts");
  const sp = await searchParams;
  const welcome = typeof sp.welcome === "string" ? sp.welcome : null;
  const back = typeof sp.back === "string" && sp.back.startsWith("/") && !sp.back.startsWith("//") ? sp.back : null;
  const { ent } = await getViewer();
  const [alerts, searches] = await Promise.all([
    db.select().from(t.alerts).where(eq(t.alerts.userId, user.id)).orderBy(desc(t.alerts.createdAt)),
    db.select().from(t.savedSearches).where(eq(t.savedSearches.userId, user.id)).orderBy(desc(t.savedSearches.createdAt)),
  ]);
  return (
    <div className="space-y-10">
      {welcome && (
        <Card className="bg-subtle">
          <CardContent>
            <div className="font-medium">
              {welcome === "created" ? "You're in. Your alert is on." : welcome === "full" ? "You're signed in." : "You're in."}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {welcome === "created"
                ? `Your first matches are on their way to ${user.email}, within the hour. After that, new roles arrive ${alerts[0]?.frequency === "weekly" ? "weekly" : "each morning"}. Edit or pause it below.`
                : welcome === "full"
                  ? "Your plan's alerts are all in use, so we didn't add another. Delete one below to make room."
                  : "We couldn't set up that alert. Create one from any search on the jobs page."}
              {back && (
                <>
                  {" "}
                  <Link href={back} className="font-medium text-foreground underline underline-offset-4">Back to where you were</Link>
                </>
              )}
            </p>
          </CardContent>
        </Card>
      )}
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
        {!ent.premium && <p className="mt-3 text-sm text-muted-foreground">Free accounts get {ent.features.maxAlerts} {ent.features.maxAlerts === 1 ? "alert" : "alerts"}. <Link href="/pricing" className="font-medium text-foreground underline underline-offset-4">Premium</Link> includes 20 alerts and company alerts.</p>}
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
