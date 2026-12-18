import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db, t } from "@/db";
import { isAutomated } from "./bots";

const today = () => new Date().toISOString().slice(0, 10);


/** Fire-and-forget view counter + recently-viewed. Call inside `after()`. Bots are not counted. */
export async function trackView(entityType: "job" | "company", entityId: number, userId: string | null, h?: Headers) {
  const hh = h ?? (await headers());
  if (isAutomated(hh)) return;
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
  // Signed-in users are real accounts, so count them here. Anonymous visitors are counted only by
  // the in-browser ping (/api/active), which crawlers that don't run JavaScript never send.
  if (userId) await trackActive(userId, hh);
}

/** Mark a visitor active today: the user id, or a daily hash of IP + user-agent for anonymous visitors. */
export async function trackActive(userId: string | null, h?: Headers) {
  const hh = h ?? (await headers());
  if (isAutomated(hh)) return;
  const ua = hh.get("user-agent") ?? "";
  const visitor = userId ?? createHash("sha256").update(`${hh.get("cf-connecting-ip") ?? hh.get("x-forwarded-for")?.split(",")[0] ?? ""}|${ua}|${today()}`).digest("hex").slice(0, 24);
  await db.insert(t.dailyActive).values({ day: today(), visitor }).onConflictDoNothing();
}
