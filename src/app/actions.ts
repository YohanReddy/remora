"use server";
import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, t } from "@/db";
import type { JobQuery } from "@/db/schema";
import { getEntitlements } from "@/lib/entitlements";
import { getSession } from "@/lib/session";
import { COUNTRY_BY_CODE } from "@/lib/geo";
import { addAlert, cleanQuery, sendFirstAlert, type AlertInput } from "@/lib/alerts";
import { CATEGORY_BY_SLUG } from "@/lib/taxonomy";
import { queryFromParams, WORLDWIDE } from "@/lib/job-query";
import { after } from "next/server";
import { COUNTRY_COOKIE } from "@/lib/visitor";

async function uid() {
  const s = await getSession();
  return s?.user?.id ?? null;
}

export async function toggleSaveJob(jobId: number) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  const existing = await db.query.savedJobs.findFirst({ where: and(eq(t.savedJobs.userId, userId), eq(t.savedJobs.jobId, jobId)) });
  if (existing) await db.delete(t.savedJobs).where(and(eq(t.savedJobs.userId, userId), eq(t.savedJobs.jobId, jobId)));
  else await db.insert(t.savedJobs).values({ userId, jobId }).onConflictDoNothing();
  revalidatePath("/account/saved");
  return { saved: !existing };
}

export async function toggleSaveCompany(companyId: number) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  const existing = await db.query.savedCompanies.findFirst({ where: and(eq(t.savedCompanies.userId, userId), eq(t.savedCompanies.companyId, companyId)) });
  if (existing) await db.delete(t.savedCompanies).where(and(eq(t.savedCompanies.userId, userId), eq(t.savedCompanies.companyId, companyId)));
  else await db.insert(t.savedCompanies).values({ userId, companyId }).onConflictDoNothing();
  revalidatePath("/account/companies");
  return { saved: !existing };
}

export async function createAlert(input: AlertInput) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  const r = await addAlert(userId, input);
  if ("ok" in r) revalidatePath("/account/alerts");
  return r;
}

/**
 * The welcome step after sign-up: the two answers (role, where you can work from) become the first alert,
 * and its first matches are emailed right away. Other filters from the page they signed up on (a company,
 * a level) carry over from `preset`.
 */
export async function startFirstAlert(_: unknown, form: FormData) {
  const userId = await uid();
  if (!userId) return { error: "Your sign-in expired. Sign in again." };
  const role = String(form.get("role") ?? "");
  const keyword = String(form.get("keyword") ?? "").trim().slice(0, 120);
  const where = String(form.get("where") ?? "").toUpperCase();
  const rawNext = String(form.get("next") ?? "");
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;

  const query = queryFromParams(new URLSearchParams(String(form.get("preset") ?? "")));
  delete query.category;
  delete query.q;
  delete query.country;
  delete query.worldwide;
  let roleLabel: string;
  if (role === "keyword") {
    if (!keyword) return { error: "Type a job title or skill, or pick a field." };
    query.q = keyword;
    roleLabel = `“${keyword}”`;
  } else if (role && role !== "any") {
    const cat = CATEGORY_BY_SLUG.get(role);
    if (!cat) return { error: "Pick a field." };
    query.category = cat.slug;
    roleLabel = cat.name;
  } else roleLabel = "All remote";

  const country = COUNTRY_BY_CODE.get(where) ?? null;
  if (country) query.country = country.code;
  else if (where === WORLDWIDE) query.worldwide = true;
  if (country) {
    // Same as the profile's "I can work from": search and job pages use it too.
    await db.update(t.user).set({ country: country.code, updatedAt: new Date() }).where(eq(t.user.id, userId));
    (await cookies()).set(COUNTRY_COOKIE, country.code, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }

  const name = `${roleLabel} jobs${country ? ` · open to ${country.name}` : where === WORLDWIDE ? " · worldwide" : ""}`;
  const r = await addAlert(userId, { name, query, frequency: form.get("freq") === "weekly" ? "weekly" : "daily" });
  if (r.error === "limit") redirect(`/account/alerts?welcome=full`);
  const id = r.id;
  if (!id) return { error: "We couldn't set up that alert. Try a different field." };
  // Within seconds normally; the hourly job retries if this doesn't get through.
  after(() => sendFirstAlert(id).catch((e) => console.error("[first-alert]", e)));
  revalidatePath("/account/alerts");
  const to = new URLSearchParams({ welcome: "created" });
  if (next) to.set("back", next);
  redirect(`/account/alerts?${to}`);
}

export async function setAlertActive(id: number, active: boolean) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  await db.update(t.alerts).set({ active }).where(and(eq(t.alerts.id, id), eq(t.alerts.userId, userId)));
  revalidatePath("/account/alerts");
  return { ok: true as const };
}

export async function deleteAlert(id: number) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  await db.delete(t.alerts).where(and(eq(t.alerts.id, id), eq(t.alerts.userId, userId)));
  revalidatePath("/account/alerts");
  return { ok: true as const };
}

export async function saveSearch(name: string, query: JobQuery) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  const ent = await getEntitlements(userId);
  const [{ n }] = await db.select({ n: count() }).from(t.savedSearches).where(eq(t.savedSearches.userId, userId));
  if (n >= ent.features.savedSearches) return { error: ent.features.savedSearches === 0 ? ("premium" as const) : ("limit" as const) };
  await db.insert(t.savedSearches).values({ userId, name: (name || query.q || "Saved search").slice(0, 80), query: cleanQuery(query) });
  revalidatePath("/account/alerts");
  return { ok: true as const };
}

export async function deleteSavedSearch(id: number) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  await db.delete(t.savedSearches).where(and(eq(t.savedSearches.id, id), eq(t.savedSearches.userId, userId)));
  revalidatePath("/account/alerts");
  return { ok: true as const };
}

export async function createApiKey(name: string) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  const [{ n }] = await db.select({ n: count() }).from(t.apiKeys).where(and(eq(t.apiKeys.userId, userId), isNull(t.apiKeys.revokedAt)));
  if (n >= 5) return { error: "limit" as const };
  const secret = `rmr_${randomBytes(24).toString("base64url")}`;
  await db.insert(t.apiKeys).values({
    userId,
    name: (name || "MCP key").slice(0, 60),
    prefix: secret.slice(0, 10),
    keyHash: createHash("sha256").update(secret).digest("hex"),
  });
  revalidatePath("/account/settings");
  return { key: secret }; // shown once
}

export async function revokeApiKey(id: number) {
  const userId = await uid();
  if (!userId) return { error: "auth" as const };
  await db.update(t.apiKeys).set({ revokedAt: new Date() }).where(and(eq(t.apiKeys.id, id), eq(t.apiKeys.userId, userId)));
  revalidatePath("/account/settings");
  return { ok: true as const };
}

const removalSchema = z.object({
  kind: z.enum(["founder_removal", "correction", "company_missing"]),
  email: z.string().email().max(200),
  companySlug: z.string().max(120).optional(),
  founderName: z.string().max(120).optional(),
  message: z.string().min(5).max(3000),
  website: z.string().max(0).optional(), // honeypot
});

export async function submitRemovalRequest(_: unknown, form: FormData) {
  const parsed = removalSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => v !== "")));
  if (!parsed.success) return { ok: false, error: "Please fill in a valid email and a short message." };
  const { website: _w, ...data } = parsed.data;
  void _w;
  await db.insert(t.removalRequests).values(data);
  return { ok: true, error: null };
}

const profileSchema = z.object({ name: z.string().trim().min(1, "Enter your name.").max(80) });

/** Name and the country you can work from. The country also becomes the "I can work from" default on search. */
export async function updateProfile(_: unknown, form: FormData) {
  const userId = await uid();
  if (!userId) return { ok: false, error: "Sign in again." };
  const parsed = profileSchema.safeParse({ name: form.get("name") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const raw = String(form.get("country") ?? "").trim().toUpperCase();
  const country = COUNTRY_BY_CODE.has(raw) ? raw : null; // "Anywhere" clears it
  await db.update(t.user).set({ name: parsed.data.name, country, updatedAt: new Date() }).where(eq(t.user.id, userId));
  const jar = await cookies();
  if (country) jar.set(COUNTRY_COOKIE, country, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  else jar.delete(COUNTRY_COOKIE);
  revalidatePath("/", "layout");
  return { ok: true, error: null };
}

/** Delete the account and everything tied to it. Refused while a subscription would keep renewing. */
export async function deleteAccount(_: unknown, form: FormData) {
  const s = await getSession();
  if (!s?.user) return { ok: false, error: "Sign in again." };
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== s.user.email.toLowerCase()) return { ok: false, error: "Type your email address exactly to confirm." };
  const [renewing] = await db
    .select({ id: t.subscriptions.id })
    .from(t.subscriptions)
    .where(and(eq(t.subscriptions.userId, s.user.id), inArray(t.subscriptions.status, ["active", "on_hold"]), eq(t.subscriptions.cancelAtPeriodEnd, false)))
    .limit(1);
  if (renewing) return { ok: false, error: "Cancel your subscription under Subscription first, so you aren't charged again." };
  // Everything else references the user with ON DELETE CASCADE (payments keep a null user for accounting).
  await db.delete(t.user).where(eq(t.user.id, s.user.id));
  // The session rows are gone, but Better Auth's signed cookie cache would still vouch for the user for a few
  // minutes. Drop every auth cookie so the browser is signed out now.
  const jar = await cookies();
  for (const c of jar.getAll())
    if (/^(__Secure-)?better-auth\./.test(c.name)) jar.set(c.name, "", { path: "/", maxAge: 0, secure: c.name.startsWith("__Secure-") });
  redirect("/?account=deleted");
}
