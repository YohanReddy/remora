import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db, t } from "@/db";

const today = () => new Date().toISOString().slice(0, 10);

/** Fire-and-forget view counter + recently-viewed + DAU. Call inside `after()`. */
export async function trackView(entityType: "job" | "company", entityId: number, userId: string | null, h?: Headers) {
  const day = today();
  await db
    .insert(t.entityViews)
    .values({ entityType, entityId, day, count: 1 })
    .onConflictDoUpdate({ target: [t.entityViews.entityType, t.entityViews.entityId, t.entityViews.day], set: { count: sql`${t.entityViews.count} + 1` } });
  if (userId && entityType === "job") {
    await db
      .insert(t.recentViews)
      .values({ userId, jobId: entityId })
      .onConflictDoUpdate({ target: [t.recentViews.userId, t.recentViews.jobId], set: { viewedAt: new Date() } });
  }
  await trackActive(userId, h);
}

export async function trackActive(userId: string | null, h?: Headers) {
  const hh = h ?? (await headers());
  const ua = hh.get("user-agent") ?? "";
  if (/bot|crawl|spider|slurp|preview/i.test(ua)) return;
  const visitor = userId ?? createHash("sha256").update(`${hh.get("cf-connecting-ip") ?? hh.get("x-forwarded-for")?.split(",")[0] ?? ""}|${ua}|${today()}`).digest("hex").slice(0, 24);
  await db.insert(t.dailyActive).values({ day: today(), visitor }).onConflictDoNothing();
}
