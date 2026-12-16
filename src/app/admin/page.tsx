import { sql } from "drizzle-orm";
import { db } from "@/db";
import { H, Stat, Table } from "@/components/admin-ui";
import { nf, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

type Row = Record<string, number | string | null>;
const q = async <T extends Row>(s: ReturnType<typeof sql>) => (await db.execute<T>(s)) as unknown as T[];

export default async function AdminHome() {
  const [[d], [b], searches, topJobs, topCompanies, dau, signups] = await Promise.all([
    q<{ total: number; active: number; today: number; expired: number; companies: number; newCompanies: number; sources: number; failing: number; freshest: string | null; stale: number; alerts: number }>(sql`
      select (select count(*)::int from jobs) total,
             (select count(*)::int from jobs where status='active') active,
             (select count(*)::int from jobs where first_seen_at > now() - interval '24 hours') today,
             (select count(*)::int from jobs where expired_at > now() - interval '24 hours') expired,
             (select count(*)::int from companies) companies,
             (select count(*)::int from companies where created_at > now() - interval '7 days') "newCompanies",
             (select count(*)::int from sources where enabled) sources,
             (select count(*)::int from sources where enabled and consecutive_failures > 0) failing,
             (select max(last_success_at)::text from sources) freshest,
             (select count(*)::int from sources where enabled and (last_success_at is null or last_success_at < now() - interval '24 hours')) stale,
             (select count(*)::int from alerts where active) alerts`),
    q<{ users: number; users7: number; premium: number; mrr: number; churned30: number; active30ago: number; conv30: number; revenue30: number }>(sql`
      select (select count(*)::int from "user" where role <> 'admin') users,
             (select count(*)::int from "user" where role <> 'admin' and created_at > now() - interval '7 days') users7,
             (select count(distinct user_id)::int from subscriptions s0 where status in ('active','cancelled','on_hold') and current_period_end > now() and access_revoked_at is null and not exists (select 1 from "user" au where au.id = s0.user_id and au.role = 'admin')) premium,
             (select coalesce(sum(case p.interval when 'week' then p.price_usd_cents*52/12.0 when 'quarter' then p.price_usd_cents/3.0 else p.price_usd_cents end),0)::int
                from subscriptions s join plans p on p.id=s.plan_id where s.status='active' and not s.cancel_at_period_end and s.current_period_end > now() and s.access_revoked_at is null and not exists (select 1 from "user" au where au.id = s.user_id and au.role = 'admin')) mrr,
             (select count(*)::int from subscriptions s1 where status in ('expired','cancelled','failed') and updated_at > now() - interval '30 days' and not exists (select 1 from "user" au where au.id = s1.user_id and au.role = 'admin')) churned30,
             (select count(*)::int from subscriptions s2 where created_at < now() - interval '30 days' and not exists (select 1 from "user" au where au.id = s2.user_id and au.role = 'admin')) active30ago,
             (select count(*)::int from subscriptions s3 where created_at > now() - interval '30 days' and not exists (select 1 from "user" au where au.id = s3.user_id and au.role = 'admin')) conv30,
             (select coalesce(sum(amount_cents - refunded_cents),0)::int from payments p0 where status='succeeded' and created_at > now() - interval '30 days' and currency='USD' and not exists (select 1 from "user" au where au.id = p0.user_id and au.role = 'admin')) revenue30`),
    q<{ q: string; n: number; avg: number }>(sql`select q, count(*)::int n, avg(results)::int avg from search_logs where created_at > now() - interval '30 days' group by q order by n desc limit 15`),
    q<{ title: string; company: string; n: number }>(sql`select j.title, c.name company, sum(v.count)::int n from entity_views v join jobs j on j.id=v.entity_id join companies c on c.id=j.company_id where v.entity_type='job' and v.day > now() - interval '30 days' group by 1,2 order by n desc limit 10`),
    q<{ name: string; n: number }>(sql`select c.name, sum(v.count)::int n from entity_views v join companies c on c.id=v.entity_id where v.entity_type='company' and v.day > now() - interval '30 days' group by 1 order by n desc limit 10`),
    q<{ day: string; n: number }>(sql`select day::text, count(*)::int n from daily_active where day > now() - interval '14 days' group by 1 order by 1 desc`),
    q<{ day: string; n: number }>(sql`select created_at::date::text as day, count(*)::int n from "user" where role <> 'admin' and created_at > now() - interval '14 days' group by 1 order by 1 desc`),
  ]);
  const churn = b.active30ago ? Math.round((b.churned30 / b.active30ago) * 100) : 0;
  return (
    <div>
      <h1 className="text-xl font-semibold">Overview</h1>
      <H>Business</H>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        <Stat label="MRR (USD plans)" value={`$${nf(Math.round(b.mrr / 100))}`} />
        <Stat label="Premium members" value={nf(b.premium)} />
        <Stat label="Revenue 30d (USD)" value={`$${nf(Math.round(b.revenue30 / 100))}`} />
        <Stat label="New subs 30d" value={nf(b.conv30)} sub={b.users ? `${((b.premium / b.users) * 100).toFixed(1)}% of users premium` : ""} />
        <Stat label="Churn 30d" value={`${churn}%`} sub={`${b.churned30} ended`} />
        <Stat label="Users" value={nf(b.users)} sub={`+${b.users7} this week`} />
        <Stat label="DAU (today)" value={nf(dau[0]?.n ?? 0)} />
      </div>
      <H>Data</H>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
        <Stat label="Active jobs" value={nf(d.active)} sub={`${nf(d.total)} total`} />
        <Stat label="New jobs 24h" value={nf(d.today)} />
        <Stat label="Expired 24h" value={nf(d.expired)} />
        <Stat label="Companies" value={nf(d.companies)} sub={`+${d.newCompanies} this week`} />
        <Stat label="Sources" value={nf(d.sources)} sub={`${d.failing} failing · ${d.stale} stale >24h`} />
        <Stat label="Freshness" value={d.freshest ? timeAgo(d.freshest) : "-"} sub={`${d.alerts} active alerts`} />
      </div>
      <div className="mt-2 grid gap-6 lg:grid-cols-2">
        <div><H>Top searches (30d)</H><Table head={["Query", "Searches", "Avg results"]} rows={searches.map((s) => [s.q, s.n, s.avg])} /></div>
        <div><H>Most viewed jobs (30d)</H><Table head={["Job", "Company", "Views"]} rows={topJobs.map((j) => [j.title, j.company, j.n])} /></div>
        <div><H>Most viewed companies (30d)</H><Table head={["Company", "Views"]} rows={topCompanies.map((c) => [c.name, c.n])} /></div>
        <div><H>Daily actives & signups (14d)</H><Table head={["Day", "Active visitors", "Signups"]} rows={dau.map((r) => [r.day, r.n, signups.find((s) => s.day === r.day)?.n ?? 0])} /></div>
      </div>
    </div>
  );
}
