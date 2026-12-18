import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { cache } from "react";
import { db, t } from "@/db";

/**
 * Feature flags and limits attached to a plan. Stored in `plans.features` (jsonb),
 * editable in admin, never hardcoded per-user. This type is the contract.
 */
export type Features = {
  fullDescriptions: boolean;
  applyLinks: boolean;
  advancedFilters: boolean; // salary, skill, department, level filters
  fullCompanyProfiles: boolean; // careers page, LinkedIn, address, funding detail
  founders: boolean; // founder names + LinkedIn
  founderEmails: boolean;
  savedSearches: number;
  maxAlerts: number;
  companyAlerts: boolean;
  resumeChecksPerMonth: number;
  resumeAi: boolean;
  mcpJobsPerSearch: number;
  mcpCompaniesPerSearch: number;
  mcpFounderCompaniesPerDay: number;
};

export const FREE_FALLBACK: Features = {
  fullDescriptions: false,
  applyLinks: false,
  advancedFilters: false,
  fullCompanyProfiles: false,
  founders: false,
  founderEmails: false,
  savedSearches: 0,
  maxAlerts: 1,
  companyAlerts: false,
  resumeChecksPerMonth: 3,
  resumeAi: false,
  mcpJobsPerSearch: 5,
  mcpCompaniesPerSearch: 6,
  mcpFounderCompaniesPerDay: 0,
};

/**
 * Open mode: job-seeker features are unlocked for everyone while we work out what to charge for.
 * On by default; set `OPEN_MODE=0` to bring the free-plan paywall back. Founder data, founder emails,
 * AI resume review and deep MCP/API access stay gated either way. Paid plans are unaffected (the plan
 * features are merged on top, so a subscriber never gets less than the open tier).
 */
export const OPEN_MODE = process.env.OPEN_MODE !== "0";

/** What open mode grants on top of the free plan. Signed-out visitors get filters; the apply link and full description need a free account. */
export function openFeatures(base: Features, signedIn: boolean): Features {
  return {
    ...base,
    fullDescriptions: signedIn || base.fullDescriptions,
    applyLinks: signedIn || base.applyLinks,
    advancedFilters: true,
    fullCompanyProfiles: true,
    savedSearches: signedIn ? Math.max(base.savedSearches, 10) : base.savedSearches,
    maxAlerts: signedIn ? Math.max(base.maxAlerts, 5) : base.maxAlerts,
    companyAlerts: signedIn ? true : base.companyAlerts,
    resumeChecksPerMonth: signedIn ? Math.max(base.resumeChecksPerMonth, 20) : base.resumeChecksPerMonth,
    mcpJobsPerSearch: Math.max(base.mcpJobsPerSearch, 15),
    mcpCompaniesPerSearch: Math.max(base.mcpCompaniesPerSearch, 15),
    // founders, founderEmails, resumeAi, mcpFounderCompaniesPerDay stay as the plan says
  };
}

/** Subscription statuses that grant access (until currentPeriodEnd). */
export const ACCESS_STATUSES = ["active", "cancelled", "on_hold"] as const;
/** Grace period for on_hold (failed renewal) before access is removed. */
const ON_HOLD_GRACE_MS = 3 * 24 * 3600 * 1000;

export type SubLike = { status: string; currentPeriodEnd: Date | null; updatedAt: Date; onHoldSince?: Date | null; accessRevokedAt?: Date | null };

/** Pure access decision – unit tested. */
export function subscriptionGrantsAccess(sub: SubLike, now = new Date()): boolean {
  if (!sub.currentPeriodEnd || sub.accessRevokedAt) return false;
  const end = sub.currentPeriodEnd.getTime();
  switch (sub.status) {
    case "active":
      return end > now.getTime();
    case "cancelled": // cancelled at period end: keep access until period end
      return end > now.getTime();
    case "on_hold": // renewal failed: short grace window from the moment it went on hold
      return (sub.onHoldSince ?? sub.updatedAt).getTime() + ON_HOLD_GRACE_MS > now.getTime() && end + ON_HOLD_GRACE_MS > now.getTime();
    default:
      return false;
  }
}

export type Entitlements = {
  planId: string;
  premium: boolean;
  features: Features;
  periodEnd: Date | null;
};

export const getEntitlements = cache(async (userId: string | null | undefined): Promise<Entitlements> => {
  const freePlan = await db.query.plans.findFirst({ where: eq(t.plans.id, "free") });
  const planFeatures: Features = { ...FREE_FALLBACK, ...(freePlan?.features ?? {}) };
  const free: Entitlements = {
    planId: "free",
    premium: false,
    features: OPEN_MODE ? openFeatures(planFeatures, !!userId) : planFeatures,
    periodEnd: null,
  };
  if (!userId) return { ...free, features: { ...free.features, maxAlerts: 0, resumeChecksPerMonth: 0 } };

  const subs = await db
    .select({ sub: t.subscriptions, plan: t.plans })
    .from(t.subscriptions)
    .innerJoin(t.plans, eq(t.plans.id, t.subscriptions.planId))
    .where(and(eq(t.subscriptions.userId, userId), inArray(t.subscriptions.status, [...ACCESS_STATUSES]), isNull(t.subscriptions.accessRevokedAt)))
    .orderBy(desc(t.subscriptions.currentPeriodEnd));

  const active = subs.find((s) => subscriptionGrantsAccess(s.sub));
  if (!active) return free;
  return {
    planId: active.plan.id,
    premium: true,
    features: { ...free.features, ...active.plan.features },
    periodEnd: active.sub.currentPeriodEnd,
  };
});
