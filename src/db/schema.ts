import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
const ts = (name: string) => timestamp(name, { withTimezone: true });
const now = (name: string) => ts(name).notNull().defaultNow();

/* ───────────────────────── Auth (Better Auth) ───────────────────────── */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("user"), // user | admin
  country: text("country"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

/** Users who opted out of product-update campaigns. Alerts and sign-in mail are separate and unaffected. */
export const emailOptouts = pgTable("email_optouts", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  createdAt: now("created_at"),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: ts("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

/* ───────────────────────── Billing ───────────────────────── */

export const plans = pgTable("plans", {
  id: text("id").primaryKey(), // free | week | month | quarter
  name: text("name").notNull(),
  interval: text("interval").notNull(), // none | week | month | quarter
  priceUsdCents: integer("price_usd_cents").notNull().default(0),
  priceInrPaise: integer("price_inr_paise").notNull().default(0),
  // Provider product ids, e.g. {"dodo":{"USD":"pdt_..","INR":"pdt_.."}}
  providerProducts: jsonb("provider_products").$type<Record<string, Record<string, string>>>().notNull().default({}),
  features: jsonb("features").$type<import("@/lib/entitlements").Features>().notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  highlight: boolean("highlight").notNull().default(false),
});

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    planId: text("plan_id").notNull().references(() => plans.id),
    provider: text("provider").notNull(),
    providerSubscriptionId: text("provider_subscription_id").notNull(),
    providerCustomerId: text("provider_customer_id"),
    status: text("status").notNull(), // pending | active | on_hold | cancelled | expired | failed
    currency: text("currency"),
    currentPeriodEnd: ts("current_period_end"),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    /** When the subscription first went on_hold; the failed-renewal grace period counts from here. */
    onHoldSince: ts("on_hold_since"),
    /** Set by a full refund or an open dispute. Provider syncs never clear it; only the matching resolution does. */
    accessRevokedAt: ts("access_revoked_at"),
    accessRevokedReason: text("access_revoked_reason"), // refund | dispute
    accessRevokedPaymentId: text("access_revoked_payment_id"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [uniqueIndex("subs_provider_id_uq").on(t.provider, t.providerSubscriptionId), index("subs_user_idx").on(t.userId)],
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    subscriptionId: integer("subscription_id").references(() => subscriptions.id, { onDelete: "set null" }),
    provider: text("provider").notNull(),
    providerPaymentId: text("provider_payment_id").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull(),
    status: text("status").notNull(), // succeeded | failed | processing | refunded | chargeback
    refundedCents: integer("refunded_cents").notNull().default(0),
    createdAt: now("created_at"),
  },
  (t) => [uniqueIndex("payments_provider_id_uq").on(t.provider, t.providerPaymentId), index("payments_user_idx").on(t.userId)],
);

export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(), // provider:webhook-id (idempotency)
  provider: text("provider").notNull(),
  type: text("type").notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("received"), // received | processed | error
  error: text("error"),
  receivedAt: now("received_at"),
  processedAt: ts("processed_at"),
});

/* ───────────────────────── Companies / startups ───────────────────────── */

export const companies = pgTable(
  "companies",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    domain: text("domain"),
    website: text("website"),
    logoUrl: text("logo_url"),
    oneLiner: text("one_liner"),
    description: text("description"),
    industry: text("industry"),
    subindustry: text("subindustry"),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    hqCity: text("hq_city"),
    hqRegion: text("hq_region"),
    hqCountry: text("hq_country"),
    countryCode: text("country_code"),
    locationRaw: text("location_raw"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    geoPrecision: text("geo_precision"), // city | country
    foundedYear: integer("founded_year"),
    teamSize: integer("team_size"),
    stage: text("stage"),
    fundingTotalUsd: integer("funding_total_usd"),
    investors: text("investors").array().notNull().default(sql`'{}'::text[]`),
    accelerator: text("accelerator"),
    batch: text("batch"),
    linkedinUrl: text("linkedin_url"),
    twitterUrl: text("twitter_url"),
    careersUrl: text("careers_url"),
    atsType: text("ats_type"),
    atsToken: text("ats_token"),
    isHiring: boolean("is_hiring").notNull().default(false),
    openJobs: integer("open_jobs").notNull().default(0),
    remoteJobs: integer("remote_jobs").notNull().default(0),
    status: text("status").notNull().default("active"), // active | inactive | acquired | review (held board, hidden)
    source: text("source").notNull(),
    sourceRef: text("source_ref"),
    atsCheckedAt: ts("ats_checked_at"),
    foundersCheckedAt: ts("founders_checked_at"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
    lastVerifiedAt: ts("last_verified_at"),
    search: tsvector("search").generatedAlwaysAs(
      (): SQL =>
        sql`setweight(to_tsvector('english', coalesce(${companies.name}, '')), 'A') || setweight(to_tsvector('english', coalesce(${companies.oneLiner}, '') || ' ' || coalesce(${companies.industry}, '')), 'B') || setweight(to_tsvector('english', coalesce(${companies.description}, '')), 'C')`,
    ),
  },
  (t) => [
    uniqueIndex("companies_domain_uq").on(t.domain),
    index("companies_search_idx").using("gin", t.search),
    index("companies_country_idx").on(t.countryCode),
    index("companies_industry_idx").on(t.industry),
    index("companies_hiring_idx").on(t.isHiring, t.openJobs),
    index("companies_created_idx").on(t.createdAt),
  ],
);

export const founders = pgTable(
  "founders",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    title: text("title"),
    bio: text("bio"),
    linkedinUrl: text("linkedin_url"),
    twitterUrl: text("twitter_url"),
    email: text("email"),
    // verified = confirmed deliverable; published = listed publicly by the company; unverified = anything else.
    emailStatus: text("email_status"),
    source: text("source").notNull(),
    sourceUrl: text("source_url"),
    removedAt: ts("removed_at"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [index("founders_company_idx").on(t.companyId), uniqueIndex("founders_company_name_uq").on(t.companyId, t.name)],
);

/**
 * Founders found by the import pipeline (src/ingest/founders.ts), waiting for an admin.
 * Nothing here is shown to members: approving a row copies it into `founders`.
 */
export const founderCandidates = pgTable(
  "founder_candidates",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    title: text("title"),
    linkedinUrl: text("linkedin_url"),
    twitterUrl: text("twitter_url"),
    // Only an address the company itself publishes on the page we read; never guessed.
    email: text("email"),
    source: text("source").notNull(), // yc | website
    sourceUrl: text("source_url").notNull(),
    evidence: text("evidence"), // the text we matched, so a reviewer can judge it without opening the page
    status: text("status").notNull().default("pending"), // pending | approved | rejected
    reviewedAt: ts("reviewed_at"),
    createdAt: now("created_at"),
  },
  (t) => [index("founder_candidates_status_idx").on(t.status, t.companyId), uniqueIndex("founder_candidates_company_name_uq").on(t.companyId, t.name)],
);

/* ───────────────────────── Jobs ───────────────────────── */

export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    publicId: text("public_id").notNull().unique(), // short stable hash for URLs
    companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    sourceId: integer("source_id").references(() => sources.id, { onDelete: "set null" }),
    source: text("source").notNull(), // a SOURCE_TYPES value (src/lib/source-types.ts)
    sourceJobId: text("source_job_id").notNull(),
    fingerprint: text("fingerprint").notNull(), // company + normalized title + location (cross-source dedupe)
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    descriptionHtml: text("description_html"), // sanitized; plain text is derived from it when needed
    contentHash: text("content_hash"), // hash of title/department/category/description: unchanged rows skip rewriting large columns
    applyUrl: text("apply_url").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    locationRaw: text("location_raw"),
    countries: text("countries").array().notNull().default(sql`'{}'::text[]`), // ISO2
    remoteType: text("remote_type").notNull(), // remote | hybrid | onsite
    remoteScope: text("remote_scope"), // worldwide | countries | region | null
    remoteRegions: text("remote_regions").array().notNull().default(sql`'{}'::text[]`),
    employmentType: text("employment_type"), // full_time | part_time | contract | internship | temporary
    experienceLevel: text("experience_level"), // intern | junior | mid | senior | lead | executive
    department: text("department"),
    category: text("category"), // engineering | design | product | data | ...
    skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    salaryCurrency: text("salary_currency"),
    salaryPeriod: text("salary_period"), // year | month | hour
    salaryUsdMin: integer("salary_usd_min"), // annualized USD for filtering
    status: text("status").notNull().default("active"), // active | expired
    postedAt: ts("posted_at"),
    firstSeenAt: now("first_seen_at"),
    lastSeenAt: now("last_seen_at"),
    expiredAt: ts("expired_at"),
    updatedAt: now("updated_at"),
    // Written by ingestion only when content changes (a generated column would be recomputed, and its
    // large value rewritten, on every refresh). See jobSearchVector in src/ingest/publish.ts.
    search: tsvector("search"),
  },
  (t) => [
    uniqueIndex("jobs_source_uq").on(t.source, t.sourceJobId),
    index("jobs_fingerprint_idx").on(t.fingerprint),
    index("jobs_search_idx").using("gin", t.search),
    index("jobs_status_posted_idx").on(t.status, t.postedAt),
    index("jobs_company_idx").on(t.companyId, t.status),
    index("jobs_countries_idx").using("gin", t.countries),
    index("jobs_skills_idx").using("gin", t.skills),
    index("jobs_category_idx").on(t.category, t.status),
    index("jobs_remote_idx").on(t.remoteType, t.remoteScope),
  ],
);

/* ───────────────────────── Ingestion ───────────────────────── */

export const sources = pgTable(
  "sources",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(), // a SOURCE_TYPES value (src/lib/source-types.ts)
    token: text("token").notNull(),
    companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(true),
    lastRunAt: ts("last_run_at"),
    lastSuccessAt: ts("last_success_at"),
    lastJobCount: integer("last_job_count").notNull().default(0),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    totalRuns: integer("total_runs").notNull().default(0),
    totalFailures: integer("total_failures").notNull().default(0),
    lastError: text("last_error"),
    // Set when the board import's quality gate held this board (src/ingest/board-import.ts). Disabled until reviewed;
    // "rejected: …" once an admin turns it down.
    holdReason: text("hold_reason"),
    createdAt: now("created_at"),
  },
  (t) => [uniqueIndex("sources_type_token_uq").on(t.type, t.token), index("sources_due_idx").on(t.enabled, t.lastRunAt)],
);

export const ingestionRuns = pgTable(
  "ingestion_runs",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(), // jobs | startups | discovery | geocode | alerts
    status: text("status").notNull().default("running"), // running | success | partial | failed
    startedAt: now("started_at"),
    finishedAt: ts("finished_at"),
    sourcesTotal: integer("sources_total").notNull().default(0),
    sourcesFailed: integer("sources_failed").notNull().default(0),
    fetched: integer("fetched").notNull().default(0),
    inserted: integer("inserted").notNull().default(0),
    updated: integer("updated").notNull().default(0),
    expired: integer("expired").notNull().default(0),
    rejected: integer("rejected").notNull().default(0),
    notes: text("notes"),
  },
  (t) => [index("runs_started_idx").on(t.startedAt)],
);

export const ingestionErrors = pgTable(
  "ingestion_errors",
  {
    id: serial("id").primaryKey(),
    runId: integer("run_id").references(() => ingestionRuns.id, { onDelete: "cascade" }),
    sourceId: integer("source_id").references(() => sources.id, { onDelete: "cascade" }),
    stage: text("stage").notNull(), // fetch | parse | validate | publish
    message: text("message").notNull(),
    payload: jsonb("payload"),
    createdAt: now("created_at"),
  },
  (t) => [index("ing_errors_created_idx").on(t.createdAt)],
);

export const geocache = pgTable("geocache", {
  query: text("query").primaryKey(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  countryCode: text("country_code"),
  city: text("city"),
  createdAt: now("created_at"),
});

/* ───────────────────────── User features ───────────────────────── */

export const savedJobs = pgTable(
  "saved_jobs",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    jobId: integer("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.jobId] })],
);

export const savedCompanies = pgTable(
  "saved_companies",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    companyId: integer("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    createdAt: now("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.companyId] })],
);

export const recentViews = pgTable(
  "recent_views",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    jobId: integer("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    viewedAt: now("viewed_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.jobId] }), index("recent_views_user_idx").on(t.userId, t.viewedAt)],
);

export type JobQuery = {
  q?: string;
  category?: string;
  country?: string; // ISO2 the applicant lives in
  worldwide?: boolean;
  level?: string;
  type?: string;
  department?: string;
  skill?: string;
  minSalary?: number;
  posted?: string; // 24h | 7d | 30d
  company?: string; // slug
  region?: string; // src/lib/taxonomy.ts REGIONS slug: open to anyone in the region (or worldwide)
  segment?: string; // src/lib/taxonomy.ts SEGMENTS slug: kind of company (YC, early-stage, fintech...)
  remote?: string; // legacy: ignored, Remora lists remote roles only
  sort?: string;
};

export const alerts = pgTable(
  "alerts",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    query: jsonb("query").$type<JobQuery>().notNull(),
    companyIds: integer("company_ids").array().notNull().default(sql`'{}'::int[]`),
    frequency: text("frequency").notNull().default("daily"), // daily | weekly | instant
    active: boolean("active").notNull().default(true),
    unsubscribeToken: text("unsubscribe_token").notNull().unique(),
    lastSentAt: ts("last_sent_at"),
    lastJobIdSent: integer("last_job_id_sent").notNull().default(0),
    createdAt: now("created_at"),
  },
  (t) => [index("alerts_user_idx").on(t.userId), index("alerts_due_idx").on(t.active, t.frequency)],
);

export const savedSearches = pgTable("saved_searches", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  query: jsonb("query").$type<JobQuery>().notNull(),
  createdAt: now("created_at"),
});

export const resumeChecks = pgTable(
  "resume_checks",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    usedAi: boolean("used_ai").notNull().default(false),
    result: jsonb("result").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [index("resume_checks_user_idx").on(t.userId, t.createdAt)],
);

/**
 * "What's your resume worth?" results. The resume itself is never stored: only the inferred profile,
 * the price and the band it came from. Anyone can be valued; only signed-in owners can go on the board.
 */
export const resumeValuations = pgTable(
  "resume_valuations",
  {
    id: serial("id").primaryKey(),
    publicId: text("public_id").notNull().unique(), // share link id
    claimHash: text("claim_hash").notNull(), // sha256 of the token the uploader's browser holds
    visitor: text("visitor").notNull(), // user id or hashed IP, for rate limits
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    displayName: text("display_name"), // "Jane D.", set when joining the board
    headline: text("headline").notNull(), // inferred current title
    category: text("category"),
    level: text("level"),
    years: integer("years"),
    country: text("country"), // ISO2
    score: integer("score").notNull(),
    valueUsd: integer("value_usd").notNull(),
    result: jsonb("result").notNull(), // band + fixes, for the share page
    onBoard: boolean("on_board").notNull().default(false),
    joinedAt: ts("joined_at"),
    createdAt: now("created_at"),
  },
  (t) => [index("resume_valuations_board_idx").on(t.onBoard, t.joinedAt), index("resume_valuations_user_idx").on(t.userId), index("resume_valuations_visitor_idx").on(t.visitor, t.createdAt)],
);

/* ───────────────────────── Analytics / ops ───────────────────────── */

export const searchLogs = pgTable(
  "search_logs",
  {
    id: serial("id").primaryKey(),
    q: text("q").notNull(),
    filters: jsonb("filters"),
    results: integer("results"),
    userId: text("user_id"),
    createdAt: now("created_at"),
  },
  (t) => [index("search_logs_created_idx").on(t.createdAt)],
);

export const entityViews = pgTable(
  "entity_views",
  {
    entityType: text("entity_type").notNull(), // job | company
    entityId: integer("entity_id").notNull(),
    day: date("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.entityType, t.entityId, t.day] }), index("entity_views_day_idx").on(t.day)],
);

export const dailyActive = pgTable(
  "daily_active",
  {
    day: date("day").notNull(),
    visitor: text("visitor").notNull(), // user id or hashed anon id
  },
  (t) => [primaryKey({ columns: [t.day, t.visitor] })],
);

export const removalRequests = pgTable("removal_requests", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(), // founder_removal | correction | company_missing
  email: text("email").notNull(),
  companySlug: text("company_slug"),
  founderName: text("founder_name"),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"), // open | done | rejected
  createdAt: now("created_at"),
  resolvedAt: ts("resolved_at"),
});

export const apiKeys = pgTable("api_keys", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(),
  keyHash: text("key_hash").notNull().unique(),
  lastUsedAt: ts("last_used_at"),
  revokedAt: ts("revoked_at"),
  createdAt: now("created_at"),
});

export const usageCounters = pgTable(
  "usage_counters",
  {
    userId: text("user_id").notNull(),
    metric: text("metric").notNull(), // mcp_founder_companies | resume_checks | ...
    day: date("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.metric, t.day] })],
);

export const siteConfig = pgTable("site_config", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: now("updated_at"),
});
