import { and, asc, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { emailLayout, sendEmail } from "./email";
import { getEntitlements } from "./entitlements";
import { formatSalary, remoteLabel } from "./format";
import { jobPath, jobsSince } from "./jobs";
import { absUrl } from "./site";

/** Send due alert digests. Idempotent per alert via lastJobIdSent. */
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
        sql`(${t.alerts.lastSentAt} is null or (${t.alerts.frequency} = 'daily' and ${t.alerts.lastSentAt} < now() - interval '20 hours') or (${t.alerts.frequency} = 'weekly' and ${t.alerts.lastSentAt} < now() - interval '6 days 20 hours'))`,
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
    const unsub = absUrl(`/api/alerts/unsubscribe?token=${a.unsubscribeToken}`);
    const rows = jobs
      .map(
        (j) => `<tr><td style="padding:10px 0;border-top:1px solid #eee">
          <a href="${absUrl(jobPath(j))}?utm_source=alert" style="color:#0a0a0a;font-weight:600;font-size:14px;text-decoration:none">${escape(j.title)}</a>
          <div style="color:#525252;font-size:13px;margin-top:2px">${escape(j.company.name)} · ${escape(remoteLabel(j))}${formatSalary(j) ? ` · ${escape(formatSalary(j)!)}` : ""}</div></td></tr>`,
      )
      .join("");
    try {
      await sendEmail({
        to: email,
        subject: `${jobs.length}${jobs.length === 15 ? "+" : ""} new: ${a.name}`,
        html: emailLayout(
          `${jobs.length} new job${jobs.length > 1 ? "s" : ""} for “${escape(a.name)}”`,
          `<table width="100%" cellspacing="0" cellpadding="0">${rows}</table>
           <p style="margin-top:20px"><a href="${absUrl("/account/alerts")}" style="font-size:13px;color:#0a0a0a">Manage alerts</a> · <a href="${unsub}" style="font-size:13px;color:#737373">Unsubscribe</a></p>`,
        ),
        text: jobs.map((j) => `${j.title} - ${j.company.name}\n${absUrl(jobPath(j))}`).join("\n\n") + `\n\nUnsubscribe: ${unsub}`,
        headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      });
      await db.update(t.alerts).set({ lastSentAt: new Date(), lastJobIdSent: Math.max(...jobs.map((j) => j.id)) }).where(eq(t.alerts.id, a.id));
      sent++;
    } catch (e) {
      await db.insert(t.ingestionErrors).values({ runId: run.id, stage: "publish", message: `alert ${a.id}: ${(e as Error).message}`.slice(0, 500) });
    }
  }
  await db.update(t.ingestionRuns).set({ status: "success", finishedAt: new Date(), sourcesTotal: due.length, inserted: sent, rejected: skipped }).where(eq(t.ingestionRuns.id, run.id));
  return { due: due.length, sent, skipped };
}

function escape(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
