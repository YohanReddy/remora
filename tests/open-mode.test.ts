import { describe, expect, it } from "vitest";
import { FREE_FALLBACK, openFeatures } from "@/lib/entitlements";

describe("open mode", () => {
  it("unlocks the job-seeker features", () => {
    const f = openFeatures(FREE_FALLBACK, true);
    expect(f.applyLinks && f.fullDescriptions && f.advancedFilters && f.fullCompanyProfiles).toBe(true);
    expect(f.maxAlerts).toBeGreaterThan(FREE_FALLBACK.maxAlerts);
  });

  it("never opens founder data, founder emails or AI resume review", () => {
    for (const signedIn of [true, false]) {
      const f = openFeatures(FREE_FALLBACK, signedIn);
      expect(f.founders).toBe(false);
      expect(f.founderEmails).toBe(false);
      expect(f.resumeAi).toBe(false);
      expect(f.mcpFounderCompaniesPerDay).toBe(0);
    }
  });

  it("keeps account-bound features closed for signed-out visitors", () => {
    const f = openFeatures(FREE_FALLBACK, false);
    expect(f.maxAlerts).toBe(FREE_FALLBACK.maxAlerts);
    expect(f.savedSearches).toBe(0);
  });

  it("keeps the apply link and full description behind a free account", () => {
    const f = openFeatures(FREE_FALLBACK, false);
    expect(f.applyLinks).toBe(false);
    expect(f.fullDescriptions).toBe(false);
  });
});
