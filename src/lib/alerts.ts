import { randomBytes } from "node:crypto";
import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import type { JobQuery } from "@/db/schema";
import { emailLayout, sendEmail } from "./email";
import { getEntitlements } from "./entitlements";
import { formatSalary, remoteLabel } from "./format";
import { type JobCard, jobPath, jobsSeenSince, jobsSince } from "./jobs";
import { absUrl } from "./site";
import { trackFunnel } from "./funnel";

/**
 * Send due alert digests. Idempotent per alert via lastJobIdSent.
 * A new alert's first email belongs to runFirstAlerts (hourly) for its first 3 days.
 */
export async function runAlerts({ limit = 500, deadlineMs = 240_000 } = {}) {
  const started = Date.now();
  const [run] = await db.insert(t.ingestionRuns).values({ kind: "alerts" }).returning();
  const due = await db
    .select({ a: t.alerts, email: t.user.email, name: t.user.name })
    .from(t.alerts)
    .innerJoin(t.user, eq(t.user.id, t.alerts.userId))
    .where(
      and(
        eq(t.alerts.active, true),
        sql`((${t.alerts.lastSentAt} is null and ${t.alerts.createdAt} <= now() - interval '3 days') or (${t.alerts.frequency} = 'daily' and ${t.alerts.lastSentAt} < now() - interval '20 hours') or (${t.alerts.frequency} = 'weekly' and ${t.alerts.lastSentAt} < now() - interval '6 days 20 hours'))`,
      ),
    )
    .orderBy(asc(t.alerts.id))
    .limit(limit);

  let sent = 0;
  let skipped = 0;
  const perUser = new Map<string, number>();
  for (const { a, email } of due) {
    if (Date.now() - started > deadlineMs) break;
    // Re-check plan limits at send time (downgraded users keep only their allowed alerts).
    const ent = await getEntitlements(a.userId);
    const n = (perUser.get(a.userId) ?? 0) + 1;
    perUser.set(a.userId, n);
    if (n > ent.features.maxAlerts) {
      skipped++;
      continue;
    }
    const companyIds = ent.features.companyAlerts ? a.companyIds : [];
    const jobs = await jobsSince(a.query, a.lastJobIdSent, companyIds, 15);
    if (!jobs.length) {
      await db.update(t.alerts).set({ lastSentAt: new Date() }).where(eq(t.alerts.id, a.id));
      continue;
    }
    try {
      await sendEmail(alertEmail(a, email, jobs));
      await db.update(t.alerts).set({ lastSentAt: new Date(), lastJobIdSent: Math.max(...jobs.map((j) => j.id)) }).where(eq(t.alerts.id, a.id));
      sent++;
    } catch (e) {
      await db.insert(t.ingestionErrors).values({ runId: run.id, stage: "publish", message: `alert ${a.id}: ${(e as Error).message}`.slice(0, 500) });
    }
  }
  await db.update(t.ingestionRuns).set({ status: "success", finishedAt: new Date(), sourcesTotal: due.length, inserted: sent, rejected: skipped }).where(eq(t.ingestionRuns.id, run.id));
  return { due: due.length, sent, skipped };
}

type AlertRow = typeof t.alerts.$inferSelect;

/** The digest email. `first` is the welcome batch: recent open roles rather than ones posted since the last email. */
function alertEmail(a: AlertRow, to: string, jobs: JobCard[], first = false) {
  const unsub = absUrl(`/api/alerts/unsubscribe?token=${a.unsubscribeToken}`);
  const more = jobs.length === 15 ? "+" : "";
  const rows = jobs
    .map(
      (j) => `<tr><td style="padding:10px 0;border-top:1px solid #eee">
        <a href="${absUrl(jobPath(j))}?utm_source=alert" style="color:#0a0a0a;font-weight:600;font-size:14px;text-decoration:none">${escape(j.title)}</a>
        <div style="color:#525252;font-size:13px;margin-top:2px">${escape(j.company.name)} · ${escape(remoteLabel(j))}${formatSalary(j) ? ` · ${escape(formatSalary(j)!)}` : ""}</div></td></tr>`,
    )
    .join("");
  const cadence = a.frequency === "weekly" ? "once a week" : "each morning";
  return {
    to,
    subject: first ? `Your first ${jobs.length}${more} matches: ${a.name}` : `${jobs.length}${more} new: ${a.name}`,
    html: emailLayout(
      first ? `${jobs.length} open role${jobs.length > 1 ? "s" : ""} for “${escape(a.name)}”` : `${jobs.length} new job${jobs.length > 1 ? "s" : ""} for “${escape(a.name)}”`,
      `${first ? `<p style="margin:0 0 12px;color:#525252;font-size:14px">The newest matches on Remora right now. From here on you'll get only new ones, ${cadence}.</p>` : ""}
       <table width="100%" cellspacing="0" cellpadding="0">${rows}</table>
       <p style="margin-top:20px"><a href="${absUrl("/account/alerts")}" style="font-size:13px;color:#0a0a0a">Manage alerts</a> · <a href="${unsub}" style="font-size:13px;color:#737373">Unsubscribe</a></p>`,
    ),
    text: jobs.map((j) => `${j.title} - ${j.company.name}\n${absUrl(jobPath(j))}`).join("\n\n") + `\n\nUnsubscribe: ${unsub}`,
    headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/**
 * The first email for a new alert: the newest open roles that match (last 7 days, else last 30), so a new
 * account sees jobs within the hour instead of waiting for the next morning's digest. Sent right after
 * sign-up and retried by the hourly job until it goes out.
 *
 * Claims the alert by setting lastSentAt first, so the sign-up request and the hourly job never both send.
 * If there's nothing to send yet, or the send fails, the claim is released for the next try.
 */
export async function sendFirstAlert(alertId: number) {
  const [a] = await db
    .update(t.alerts)
    .set({ lastSentAt: new Date() })
    .where(and(eq(t.alerts.id, alertId), eq(t.alerts.active, true), isNull(t.alerts.lastSentAt)))
    .returning();
  if (!a) return "skipped" as const;
  const release = () => db.update(t.alerts).set({ lastSentAt: null }).where(eq(t.alerts.id, a.id));
  try {
    const [u] = await db.select({ email: t.user.email }).from(t.user).where(eq(t.user.id, a.userId));
    const ent = await getEntitlements(a.userId);
    const companyIds = ent.features.companyAlerts ? a.companyIds : [];
    let jobs = await jobsSeenSince(a.query, new Date(Date.now() - 7 * 86_400_000), companyIds, 15);
    if (!jobs.length) jobs = await jobsSeenSince(a.query, new Date(Date.now() - 30 * 86_400_000), companyIds, 15);
    if (!u || !jobs.length) {
      await release();
      return "empty" as const;
    }
    await sendEmail(alertEmail(a, u.email, jobs, true));
    // Jobs that arrived between creating the alert and now were just sent; don't repeat them in the next digest.
    await db.update(t.alerts).set({ lastJobIdSent: Math.max(a.lastJobIdSent, ...jobs.map((j) => j.id)) }).where(eq(t.alerts.id, a.id));
    return "sent" as const;
  } catch (e) {
    await release();
    throw e;
  }
}

/** Hourly: first emails for alerts made in the last 3 days that haven't had one (the sign-up send failed, or nothing matched yet). */
export async function runFirstAlerts() {
  const pending = await db
    .select({ id: t.alerts.id })
    .from(t.alerts)
    .where(and(eq(t.alerts.active, true), isNull(t.alerts.lastSentAt), sql`${t.alerts.createdAt} > now() - interval '3 days'`))
    .orderBy(asc(t.alerts.id))
    .limit(200);
  const out = { pending: pending.length, sent: 0, empty: 0, failed: 0 };
  for (const { id } of pending) {
    try {
      const r = await sendFirstAlert(id);
      if (r === "sent") out.sent++;
      else if (r === "empty") out.empty++;
    } catch (e) {
      out.failed++;
      console.error(`[first-alert] ${id}`, e);
    }
  }
  return out;
}

function escape(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

const querySchema = z
  .object({
    q: z.string().max(120).optional(),
    category: z.string().max(40).optional(),
    country: z.string().length(2).optional(),
    worldwide: z.boolean().optional(),
    level: z.string().max(20).optional(),
    type: z.string().max(20).optional(),
    department: z.string().max(60).optional(),
    skill: z.string().max(40).optional(),
    minSalary: z.number().int().positive().max(2_000_000).optional(),
    company: z.string().max(80).optional(),
    remote: z.string().max(10).optional(),
  })
  .strip();

export function cleanQuery(q: JobQuery): JobQuery {
  const parsed = querySchema.parse(q);
  return Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined && v !== "")) as JobQuery;
}

export type AlertInput = { name: string; query: JobQuery; companyIds?: number[]; frequency?: "daily" | "weekly" };

/** Create an alert within the user's plan. Shared by the in-app dialog and the sign-up flow. */
export async function addAlert(userId: string, input: AlertInput) {
  const ent = await getEntitlements(userId);
  const [{ n }] = await db.select({ n: count() }).from(t.alerts).where(eq(t.alerts.userId, userId));
  if (n >= ent.features.maxAlerts) return { error: "limit" as const, limit: ent.features.maxAlerts };
  if (input.companyIds?.length && !ent.features.companyAlerts) return { error: "premium" as const };
  let query: JobQuery;
  try {
    query = cleanQuery(input.query);
  } catch {
    return { error: "invalid" as const };
  }
  // Free plans can't build alerts on premium-only filters either.
  if (!ent.features.advancedFilters) {
    delete query.minSalary;
    delete query.skill;
    delete query.department;
  }
  const name = (input.name || query.q || "My alert").slice(0, 80);
  const [maxJob] = await db.execute<{ m: number | null }>(sql`select max(id)::int as m from jobs`);
  const [row] = await db.insert(t.alerts).values({
    userId,
    name,
    query,
    companyIds: (input.companyIds ?? []).slice(0, 50),
    frequency: input.frequency === "weekly" ? "weekly" : "daily",
    unsubscribeToken: randomBytes(18).toString("base64url"),
    // Only send jobs that appear after the alert is created.
    lastJobIdSent: maxJob?.m ?? 0,
  }).returning({ id: t.alerts.id });
  if (n === 0) await trackFunnel("First Alert", { premium: ent.premium, category: query.category ?? null, worldwide: !!query.worldwide });
  return { ok: true as const, id: row.id };
}
