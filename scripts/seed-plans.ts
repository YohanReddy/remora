/**
 * Idempotent: inserts default plans if missing. Prices/features live in the DB afterwards
 * (edit in /admin/plans). Run: pnpm db:seed
 */
import { db, t } from "@/db";
import type { Features } from "@/lib/entitlements";

const premium: Features = {
  fullDescriptions: true,
  applyLinks: true,
  advancedFilters: true,
  fullCompanyProfiles: true,
  founders: true,
  founderEmails: true,
  savedSearches: 25,
  maxAlerts: 20,
  companyAlerts: true,
  resumeChecksPerMonth: 50,
  resumeAi: true,
  mcpJobsPerSearch: 15,
  mcpCompaniesPerSearch: 20,
  mcpFounderCompaniesPerDay: 50,
};

const free: Features = {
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

async function main() {
  await db
    .insert(t.plans)
    .values([
      { id: "free", name: "Free", interval: "none", features: free, sortOrder: 0 },
      { id: "week", name: "1 week", interval: "week", priceUsdCents: 600, priceInrPaise: 29900, features: premium, sortOrder: 1 },
      { id: "month", name: "1 month", interval: "month", priceUsdCents: 1900, priceInrPaise: 99900, features: premium, sortOrder: 2, highlight: true },
      { id: "quarter", name: "3 months", interval: "quarter", priceUsdCents: 3900, priceInrPaise: 219900, features: premium, sortOrder: 3 },
    ])
    .onConflictDoNothing();
  console.log("plans seeded");
  process.exit(0);
}
main();
