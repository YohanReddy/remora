import { desc, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { H, Table } from "@/components/admin-ui";
import { AddSourceForm, RunButtons, SourceActions } from "@/components/admin-forms";
import { ADAPTERS, type SourceType } from "@/ingest/adapters";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminData({ searchParams }: PageProps<"/admin/data">) {
  const sp = await searchParams;
  const filter =
    sp.filter === "failing" ? sql`(consecutive_failures > 0 or not enabled) and hold_reason is null`
    : sp.filter === "held" ? sql`hold_reason is not null and hold_reason not like 'rejected:%'`
    : sql`true`;
  const [sources, runs, errors, health] = await Promise.all([
    db.execute<{ id: number; type: string; token: string; name: string; enabled: boolean; last_success_at: string | null; last_job_count: number; consecutive_failures: number; total_runs: number; total_failures: number; last_error: string | null; hold_reason: string | null; remote: number }>(sql`
      select s.id, s.type, s.token, c.name, s.enabled, s.last_success_at, s.last_job_count, s.consecutive_failures, s.total_runs, s.total_failures, s.last_error, s.hold_reason, c.remote_jobs remote
      from sources s left join companies c on c.id = s.company_id where ${filter} order by s.consecutive_failures desc, s.last_success_at asc nulls first limit 300`),
    db.select().from(t.ingestionRuns).orderBy(desc(t.ingestionRuns.startedAt)).limit(25),
    db.select().from(t.ingestionErrors).orderBy(desc(t.ingestionErrors.createdAt)).limit(30),
    db.execute<{ type: string; n: number; ok: number; jobs: number }>(sql`select s.type, count(*)::int n, count(*) filter (where consecutive_failures = 0 and last_success_at is not null)::int ok, coalesce(sum(c.remote_jobs),0)::int jobs from sources s left join companies c on c.id=s.company_id where s.enabled group by 1`),
  ]);
  return (
    <div>
      <h1 className="text-xl font-semibold">Data & ingestion</h1>
      <H>Source health by adapter</H>
      <Table head={["Adapter", "Enabled sources", "Healthy", "Success rate", "Active jobs"]} rows={health.map((h) => [h.type, h.n, h.ok, `${h.n ? Math.round((h.ok / h.n) * 100) : 0}%`, h.jobs])} />
      <H>Run now</H>
      <RunButtons />
      <H>Add a job board</H>
      <AddSourceForm />
      <H>Recent runs</H>
      <Table head={["Kind", "Status", "Started", "Duration", "Sources (failed)", "Fetched", "New", "Updated", "Expired", "Rejected", "Notes"]} rows={runs.map((r) => [r.kind, r.status, timeAgo(r.startedAt), r.finishedAt ? `${Math.round((r.finishedAt.getTime() - r.startedAt.getTime()) / 1000)}s` : "…", `${r.sourcesTotal} (${r.sourcesFailed})`, r.fetched, r.inserted, r.updated, r.expired, r.rejected, <span key="n" className="text-xs text-muted-foreground">{r.notes}</span>])} />
      <H>Recent errors</H>
      <Table head={["When", "Stage", "Source", "Message"]} rows={errors.map((e) => [timeAgo(e.createdAt), e.stage, e.sourceId ?? "-", <span key="m" className="text-xs">{e.message}</span>])} />
      <H>
        Sources ({sources.length}) · <a href="/admin/data?filter=failing" className="text-sm font-normal underline">failing only</a> · <a href="/admin/data?filter=held" className="text-sm font-normal underline">held for review</a> · <a href="/admin/data" className="text-sm font-normal underline">all</a>
      </H>
      <Table head={["Company", "Adapter / token", "Status", "Last success", "Postings", "Remote", "Runs (fail)", "Hold reason / last error", ""]} rows={sources.map((s) => [s.name, <a key="b" href={ADAPTERS[s.type as SourceType]?.boardUrl(s.token)} target="_blank" rel="noreferrer" className="underline">{`${s.type}/${s.token}`}</a>, s.hold_reason ? (s.hold_reason.startsWith("rejected:") ? "rejected" : "held") : s.enabled ? (s.consecutive_failures ? `failing ×${s.consecutive_failures}` : "ok") : "disabled", s.last_success_at ? timeAgo(s.last_success_at) : "never", s.last_job_count, s.remote, `${s.total_runs} (${s.total_failures})`, <span key="e" className="text-xs text-muted-foreground">{(s.hold_reason ?? s.last_error)?.slice(0, 80)}</span>, <SourceActions key="a" id={s.id} enabled={s.enabled} held={!!s.hold_reason && !s.hold_reason.startsWith("rejected:")} />])} />
    </div>
  );
}
