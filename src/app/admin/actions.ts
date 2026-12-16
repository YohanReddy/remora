"use server";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, t } from "@/db";
import type { SourceType } from "@/ingest/adapters";
import { reviewHeldSource } from "@/ingest/board-import";
import { runJobIngestion } from "@/ingest/run";
import { addSource, importYc, runDiscovery, runGeocode } from "@/ingest/startups";
import { runAlerts } from "@/lib/alerts";
import { emailButton, emailLayout, emailParagraph, escapeHtml, mail, sendEmail, unsubscribeHeaders, unsubscribeUrl } from "@/lib/email";
import type { Features } from "@/lib/entitlements";
import { requireAdmin } from "@/lib/session";
import { SOURCE_TYPES } from "@/lib/source-types";

export async function adminAddSource(_: unknown, form: FormData) {
  await requireAdmin();
  const type = String(form.get("type")) as SourceType;
  const token = String(form.get("token") ?? "").trim();
  if (!(SOURCE_TYPES as readonly string[]).includes(type) || !/^[\w.-]{1,80}$/.test(token)) return { msg: "Invalid type or token" };
  try {
    const r = await addSource(type, token, { name: String(form.get("name") || "") || undefined, domain: String(form.get("domain") || "") || null });
    if (r.source) await runJobIngestion({ sourceIds: [r.source.id] });
    revalidatePath("/admin/data");
    return { msg: `Added ${r.company.name}: ${r.postings} postings found` };
  } catch (e) {
    return { msg: `Failed: ${(e as Error).message}` };
  }
}

export async function adminRun(kind: "jobs" | "discover" | "yc" | "geocode" | "alerts", sourceId?: number) {
  await requireAdmin();
  const r =
    kind === "jobs" ? await runJobIngestion(sourceId ? { sourceIds: [sourceId] } : { limit: 100 })
    : kind === "discover" ? await runDiscovery({ limit: 40 })
    : kind === "yc" ? await importYc()
    : kind === "geocode" ? await runGeocode({ limit: 30 })
    : await runAlerts();
  revalidatePath("/admin/data");
  return JSON.stringify(r);
}

export async function adminToggleSource(id: number, enabled: boolean) {
  await requireAdmin();
  const src = await db.query.sources.findFirst({ where: eq(t.sources.id, id) });
  // Enabling a board the import gate held is an approval: it also unhides the company.
  if (enabled && src?.holdReason && !src.holdReason.startsWith("rejected:")) await reviewHeldSource(id, true);
  else await db.update(t.sources).set({ enabled, consecutiveFailures: 0 }).where(eq(t.sources.id, id));
  revalidatePath("/admin/data");
}

export async function adminReviewSource(id: number, approve: boolean) {
  await requireAdmin();
  await reviewHeldSource(id, approve);
  if (approve) await runJobIngestion({ sourceIds: [id] });
  revalidatePath("/admin/data");
}

export async function adminSetRole(userId: string, role: "user" | "admin") {
  await requireAdmin();
  await db.update(t.user).set({ role }).where(eq(t.user.id, userId));
  revalidatePath("/admin/users");
}

const planSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  priceUsdCents: z.coerce.number().int().min(0),
  priceInrPaise: z.coerce.number().int().min(0),
  dodoUsd: z.string().optional(),
  dodoInr: z.string().optional(),
  features: z.string(),
  active: z.string().optional(),
  highlight: z.string().optional(),
});

export async function adminSavePlan(_: unknown, form: FormData) {
  await requireAdmin();
  const p = planSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { msg: "Invalid plan" };
  let features: Features;
  try {
    features = JSON.parse(p.data.features);
  } catch {
    return { msg: "Features must be valid JSON" };
  }
  const providerProducts: Record<string, Record<string, string>> = { dodo: {} };
  if (p.data.dodoUsd) providerProducts.dodo.USD = p.data.dodoUsd.trim();
  if (p.data.dodoInr) providerProducts.dodo.INR = p.data.dodoInr.trim();
  await db
    .update(t.plans)
    .set({ name: p.data.name, priceUsdCents: p.data.priceUsdCents, priceInrPaise: p.data.priceInrPaise, providerProducts, features, active: !!p.data.active, highlight: !!p.data.highlight })
    .where(eq(t.plans.id, p.data.id));
  revalidatePath("/admin/plans");
  revalidatePath("/pricing");
  return { msg: `Saved ${p.data.name}` };
}

const founderSchema = z.object({
  companyId: z.coerce.number().int(),
  name: z.string().min(2).max(120),
  title: z.string().max(120).optional(),
  linkedinUrl: z.string().url().optional().or(z.literal("")),
  twitterUrl: z.string().url().optional().or(z.literal("")),
  email: z.string().email().optional().or(z.literal("")),
  emailStatus: z.enum(["verified", "published", "unverified"]).optional(),
  sourceUrl: z.string().url().max(500),
});

/** Founder data must cite a public source URL. Emails default to "unverified" unless proven otherwise. */
export async function adminAddFounder(_: unknown, form: FormData) {
  await requireAdmin();
  const f = founderSchema.safeParse(Object.fromEntries(form));
  if (!f.success) return { msg: f.error.issues.map((i) => `${i.path}: ${i.message}`).join("; ") };
  const d = f.data;
  await db
    .insert(t.founders)
    .values({ companyId: d.companyId, name: d.name, title: d.title || null, linkedinUrl: d.linkedinUrl || null, twitterUrl: d.twitterUrl || null, email: d.email || null, emailStatus: d.email ? (d.emailStatus ?? "unverified") : null, source: "manual", sourceUrl: d.sourceUrl })
    .onConflictDoUpdate({ target: [t.founders.companyId, t.founders.name], set: { title: d.title || null, linkedinUrl: d.linkedinUrl || null, email: d.email || null, emailStatus: d.email ? (d.emailStatus ?? "unverified") : null, sourceUrl: d.sourceUrl, removedAt: null, updatedAt: new Date() } });
  revalidatePath("/admin/content");
  return { msg: `Saved ${d.name}` };
}

export async function adminRemoveFounder(id: number) {
  await requireAdmin();
  await db.update(t.founders).set({ removedAt: new Date(), email: null, linkedinUrl: null, twitterUrl: null }).where(eq(t.founders.id, id));
  revalidatePath("/admin/content");
}

/**
 * Approve queued founders (founder_candidates → founders). A name that was removed before is never re-added:
 * its candidate is rejected instead. Emails from the import were published on the company's own page.
 */
export async function adminReviewFounders(ids: number[], approve: boolean) {
  await requireAdmin();
  if (!ids.length) return { msg: "Nothing selected" };
  const rows = await db.select().from(t.founderCandidates).where(and(inArray(t.founderCandidates.id, ids), eq(t.founderCandidates.status, "pending")));
  if (!approve) {
    await db.update(t.founderCandidates).set({ status: "rejected", reviewedAt: new Date() }).where(inArray(t.founderCandidates.id, rows.map((r) => r.id)));
    revalidatePath("/admin/founders");
    return { msg: `Rejected ${rows.length}` };
  }
  let added = 0;
  let blocked = 0;
  for (const r of rows) {
    const existing = await db.query.founders.findFirst({ where: and(eq(t.founders.companyId, r.companyId), eq(t.founders.name, r.name)) });
    if (existing?.removedAt) {
      blocked++;
      await db.update(t.founderCandidates).set({ status: "rejected", reviewedAt: new Date() }).where(eq(t.founderCandidates.id, r.id));
      continue;
    }
    if (!existing) {
      await db.insert(t.founders).values({ companyId: r.companyId, name: r.name, title: r.title, linkedinUrl: r.linkedinUrl, twitterUrl: r.twitterUrl, email: r.email, emailStatus: r.email ? "published" : null, source: r.source, sourceUrl: r.sourceUrl }).onConflictDoNothing();
      added++;
    }
    await db.update(t.founderCandidates).set({ status: "approved", reviewedAt: new Date() }).where(eq(t.founderCandidates.id, r.id));
  }
  revalidatePath("/admin/founders");
  revalidatePath("/admin/content");
  return { msg: `Added ${added} founder${added === 1 ? "" : "s"}${blocked ? `; ${blocked} skipped because they were removed before` : ""}` };
}

export async function adminResolveRequest(id: number, status: "done" | "rejected") {
  await requireAdmin();
  await db.update(t.removalRequests).set({ status, resolvedAt: new Date() }).where(eq(t.removalRequests.id, id));
  revalidatePath("/admin/content");
}

export async function adminExpireJob(id: number) {
  await requireAdmin();
  await db.update(t.jobs).set({ status: "expired", expiredAt: new Date() }).where(eq(t.jobs.id, id));
  revalidatePath("/admin/content");
}

export async function adminSendCampaign(_: unknown, form: FormData) {
  await requireAdmin();
  const audience = String(form.get("audience"));
  const subject = String(form.get("subject") ?? "").slice(0, 150);
  const body = String(form.get("body") ?? "").slice(0, 10000);
  const confirm = String(form.get("confirm") ?? "");
  if (!subject || body.length < 10) return { msg: "Subject and body required" };
  const premiumIds = (await db.execute<{ user_id: string }>(sql`select distinct user_id from subscriptions where status in ('active','cancelled','on_hold') and current_period_end > now() and access_revoked_at is null`)).map((r) => r.user_id);
  const optedOut = new Set((await db.select({ id: t.emailOptouts.userId }).from(t.emailOptouts)).map((r) => r.id));
  const users = await db.select({ id: t.user.id, email: t.user.email }).from(t.user).where(ne(t.user.role, "admin"));
  const list = users.filter((u) => !optedOut.has(u.id)).filter((u) => (audience === "premium" ? premiumIds.includes(u.id) : audience === "free" ? !premiumIds.includes(u.id) : true));
  if (confirm !== `SEND ${list.length}`) return { msg: `This will email ${list.length} users${optedOut.size ? ` (${optedOut.size} opted out are skipped)` : ""}. Type "SEND ${list.length}" to confirm.` };
  // Optional call to action: a line starting "button: Label | https://…" at the end of the body becomes the one primary button.
  const m = body.match(/\n*button:\s*(.+?)\s*\|\s*(https?:\/\/\S+)\s*$/i);
  const text = m ? body.slice(0, m.index).trim() : body;
  const paragraphs = text.split(/\n{2,}/).map((p) => emailParagraph(escapeHtml(p).replace(/\n/g, "<br>"))).join("");
  const cta = m ? `<div style="margin-top:22px">${emailButton(m[2], escapeHtml(m[1]))}</div>` : "";
  let sent = 0;
  for (const u of list) {
    try {
      const unsub = unsubscribeUrl(u.id);
      await sendEmail({
        to: u.email,
        subject,
        html: emailLayout(
          escapeHtml(subject),
          paragraphs + cta,
          `You're getting this because you have a Remora account.<br><a href="${unsub}" style="color:${mail.muted}">Unsubscribe from product updates</a><br>Remora · Remote jobs and startups, from the source.`,
        ),
        text: `${text}${m ? `\n\n${m[1]}: ${m[2]}` : ""}\n\nUnsubscribe from product updates: ${unsub}`,
        headers: unsubscribeHeaders(unsub),
      });
      sent++;
    } catch {}
  }
  return { msg: `Sent to ${sent}/${list.length}` };
}

export async function adminBulkExpire(ids: number[]) {
  await requireAdmin();
  if (ids.length) await db.update(t.jobs).set({ status: "expired", expiredAt: new Date() }).where(inArray(t.jobs.id, ids));
}
