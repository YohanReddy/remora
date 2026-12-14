import { describe, expect, it } from "vitest";
import { FREE_FALLBACK, subscriptionGrantsAccess } from "@/lib/entitlements";
import { enforceQuery } from "@/lib/jobs";

const now = new Date("2026-06-15T12:00:00Z");
const day = 86_400_000;
const sub = (status: string, endOffsetDays: number | null, updatedOffsetDays = 0) => ({
  status,
  currentPeriodEnd: endOffsetDays === null ? null : new Date(now.getTime() + endOffsetDays * day),
  updatedAt: new Date(now.getTime() + updatedOffsetDays * day),
});

describe("subscriptionGrantsAccess", () => {
  it("grants access to active subscriptions inside the period", () => {
    expect(subscriptionGrantsAccess(sub("active", 5), now)).toBe(true);
    expect(subscriptionGrantsAccess(sub("active", -1), now)).toBe(false);
  });
  it("keeps cancelled subscriptions until the period ends", () => {
    expect(subscriptionGrantsAccess(sub("cancelled", 3), now)).toBe(true);
    expect(subscriptionGrantsAccess(sub("cancelled", -0.01), now)).toBe(false);
  });
  it("gives on_hold (failed renewal) a short grace period only", () => {
    expect(subscriptionGrantsAccess(sub("on_hold", 0, -1), now)).toBe(true);
    expect(subscriptionGrantsAccess(sub("on_hold", 0, -5), now)).toBe(false);
  });
  it("counts the on_hold grace from when it went on hold, not the last sync", () => {
    const touched = { ...sub("on_hold", 0, 0), onHoldSince: new Date(now.getTime() - 5 * day) };
    expect(subscriptionGrantsAccess(touched, now)).toBe(false);
  });
  it("removes access after a full refund or an open dispute", () => {
    expect(subscriptionGrantsAccess({ ...sub("active", 20), accessRevokedAt: new Date(now.getTime() - day) }, now)).toBe(false);
    expect(subscriptionGrantsAccess({ ...sub("active", 20), accessRevokedAt: null }, now)).toBe(true);
  });
  it("never grants access for pending, failed, expired or missing period", () => {
    for (const s of ["pending", "failed", "expired"]) expect(subscriptionGrantsAccess(sub(s, 30), now)).toBe(false);
    expect(subscriptionGrantsAccess(sub("active", null), now)).toBe(false);
  });
});

describe("enforceQuery", () => {
  const q = { q: "rust", country: "IN", minSalary: 100000, skill: "rust", department: "Eng", sort: "salary" };
  it("strips premium filters for free users", () => {
    const { query, stripped } = enforceQuery(q, { features: FREE_FALLBACK });
    expect(query).toEqual({ q: "rust", country: "IN", sort: undefined });
    expect(stripped.sort()).toEqual(["department", "minSalary", "skill", "sort"]);
  });
  it("keeps everything for premium users", () => {
    const { query, stripped } = enforceQuery(q, { features: { ...FREE_FALLBACK, advancedFilters: true } });
    expect(query).toEqual(q);
    expect(stripped).toEqual([]);
  });
  it("does not mutate the input", () => {
    const input = { ...q };
    enforceQuery(input, { features: FREE_FALLBACK });
    expect(input).toEqual(q);
  });
});

describe("free plan defaults", () => {
  it("does not include premium-only features", () => {
    expect(FREE_FALLBACK.applyLinks).toBe(false);
    expect(FREE_FALLBACK.fullDescriptions).toBe(false);
    expect(FREE_FALLBACK.advancedFilters).toBe(false);
    expect(FREE_FALLBACK.mcpFounderCompaniesPerDay).toBe(0);
  });
});
