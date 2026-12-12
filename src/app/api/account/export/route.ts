import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getSession } from "@/lib/session";

/** Everything Remora stores about the signed-in user, as a JSON download. */
export async function GET() {
  const s = await getSession();
  if (!s?.user) return Response.json({ error: "Sign in to export your data." }, { status: 401 });
  const id = s.user.id;
  const [[profile], alerts, savedSearches, savedJobs, savedCompanies, recentViews, apiKeys, subscriptions, payments, resumeChecks, resumeValuations] = await Promise.all([
    db.select({ id: t.user.id, name: t.user.name, email: t.user.email, country: t.user.country, createdAt: t.user.createdAt }).from(t.user).where(eq(t.user.id, id)),
    db.select().from(t.alerts).where(eq(t.alerts.userId, id)),
    db.select().from(t.savedSearches).where(eq(t.savedSearches.userId, id)),
    db.select().from(t.savedJobs).where(eq(t.savedJobs.userId, id)),
    db.select().from(t.savedCompanies).where(eq(t.savedCompanies.userId, id)),
    db.select().from(t.recentViews).where(eq(t.recentViews.userId, id)),
    // Never the key hash: name, prefix and dates are enough to recognise a key.
    db.select({ name: t.apiKeys.name, prefix: t.apiKeys.prefix, createdAt: t.apiKeys.createdAt, lastUsedAt: t.apiKeys.lastUsedAt, revokedAt: t.apiKeys.revokedAt }).from(t.apiKeys).where(eq(t.apiKeys.userId, id)),
    db.select().from(t.subscriptions).where(eq(t.subscriptions.userId, id)),
    db.select().from(t.payments).where(eq(t.payments.userId, id)),
    db.select().from(t.resumeChecks).where(eq(t.resumeChecks.userId, id)),
    db.select().from(t.resumeValuations).where(eq(t.resumeValuations.userId, id)),
  ]);
  const body = { exportedAt: new Date().toISOString(), profile, alerts, savedSearches, savedJobs, savedCompanies, recentViews, apiKeys, subscriptions, payments, resumeChecks, resumeValuations };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="remora-data-${new Date().toISOString().slice(0, 10)}.json"`, "cache-control": "no-store" },
  });
}
