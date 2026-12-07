# Remora

Remote jobs and startups, read directly from company career pages. Includes a remote job board, a startup database and map, founder profiles, email job alerts, a resume checker, Premium subscriptions, an MCP server for AI assistants, and an admin panel.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind + shadcn/ui · Postgres + Drizzle · Better Auth · Dodo Payments · Resend · MapLibre · Vercel.

Research, the feature comparison and the build checklist are in [docs/RESEARCH.md](docs/RESEARCH.md).

---

## Local development

Requirements: Node 22+, pnpm.

```bash
pnpm install
cp .env.example .env.local      # then set BETTER_AUTH_SECRET and CRON_SECRET to random strings
pnpm db:start                    # embedded Postgres (PGlite) on :5433; leave it running
pnpm db:push                     # create tables
pnpm db:seed                     # create Free / Week / Month / Quarter plans
pnpm ingest yc                   # import startups (open YC directory, ~6k companies)
pnpm ingest seed                 # register the starter Greenhouse/Lever/Ashby boards
pnpm ingest jobs-all             # fetch every board now
pnpm ingest geocode 400          # place company HQs on the map (1 req/s, cached)
pnpm dev
```

Other ingestion commands: `pnpm ingest discover 60` (look for more ATS boards among imported startups), `pnpm ingest jobs 150` (refresh boards that are due), `pnpm ingest rediscover 300 <ISO time>` (recheck companies without a board against the newer systems: Workable, Recruitee, Personio, SmartRecruiters; pass the same cutoff to every batch of one pass). These run the same code as the scheduled jobs.

**Signing in locally:** without `RESEND_API_KEY`, magic links are printed to the dev server console. To use the admin panel, put your email in `ADMIN_EMAILS`, sign in, then open `/admin`.

**Checks:**

```bash
pnpm test        # Vitest: ingestion, publishing guards, access control, payments/webhooks, resume scoring
pnpm typecheck
pnpm lint
pnpm build
```

PGlite runs locally only. It accepts one connection at a time, so the local pool uses `max: 1`. Production uses ordinary Postgres.

---

## How data collection works

```
company boards ──► adapters (greenhouse / lever / ashby / workable / recruitee / smartrecruiters / personio)
                    │  public job-board feeds (JSON; Personio XML); retries, timeouts, polite User-Agent
                    ▼
                 normalize ── title/level/category/skills, location → countries/regions,
                    │         remote/hybrid/onsite, salary (structured or "$120k–$160k"), sanitized HTML
                    ▼
                 validate ─── zod: id, title, apply URL; bad postings → ingestion_errors, never block the board
                    ▼
                 publish (one transaction per board)
                    ├─ upsert by (source, source_job_id); cross-board dedupe by fingerprint
                    ├─ expire jobs not returned this run …
                    └─ … unless the anomaly guard fires (0 postings, or a drop >70% on large boards):
                       then nothing is expired and the run is logged as suspicious
```

- A failed fetch or a failed transaction leaves the previous data untouched.
- A board that returns 404 three times in a row is disabled and its jobs are expired.
- Jobs not seen for 7 days are expired, even if their board can't be reached. Their descriptions are cut to a short excerpt 7 days after expiry.
- Only remote and hybrid roles are stored (`INGEST_INCLUDE_ONSITE=true` keeps onsite roles too).
- Health for each source is tracked: last success, consecutive failures, counts and last error. See **Admin → Data & ingestion**, which also has buttons to run each job and a form to add a board.

### Schedules ([vercel.json](vercel.json))

| Schedule | Cadence | What it does |
|---|---|---|
| `hourly` | every hour | runs three steps back to back: (1) refreshes the boards that are due; each board is re-read every `INGEST_REFRESH_HOURS` (default 6), within a 2.5-minute budget; (2) checks 30 imported startups for public ATS boards, verifying each match by company name or domain; (3) geocodes up to 20 new HQ cities through Nominatim (≤1 req/s, cached) |
| `import-startups` | daily 03:15 UTC | refreshes the YC directory import |
| `alert-digests` | daily 07:00 UTC | emails new matching jobs to each active alert |
| `maintenance` | daily 04:30 UTC | stale-job sweep, expires lapsed subscriptions, prunes logs |

These are `path` schedules that send a GET with `Authorization: Bearer $CRON_SECRET`. Each route rejects any request without that header.

The frequent work is grouped into one hourly run on purpose: a scale-to-zero database (Neon) then wakes once an hour instead of every few minutes, which keeps compute well inside free-tier hours.

### Storage

Remora is built to fit in a 1 GB free database. With about 6,400 jobs it takes ~120 MB.

- Each description is stored once, as sanitized HTML. Plain text is derived from it when needed.
- Each job stores a hash of its content. When a refresh finds a job unchanged, the existing description and search data are kept rather than rewritten. Only the small tracking columns change, so autovacuum reclaims the old versions.
- `scripts/db-tune.ts` (run by `pnpm db:push`) sets `fillfactor = 70` on `jobs`, so most routine updates happen in place.
- Seven days after a job expires, maintenance replaces its description with a short excerpt and drops its search data.

---

## Premium and payments

- Plans, prices and features live in the `plans` table. Edit them in **Admin → Plans**; nothing is hardcoded.
- Access is decided only by server-side subscription state, through `getEntitlements(userId)` in [src/lib/entitlements.ts](src/lib/entitlements.ts):
  - `active`: Premium.
  - `cancelled`: Premium until the end of the paid period.
  - `on_hold` (renewal failed): a 3-day grace period.
  - Anything else: Free.
- Returning from checkout never unlocks anything. The account page polls until the **webhook** has arrived.
- Webhooks (`/api/webhooks/dodo`):
  - The signature is verified (Standard Webhooks).
  - Each event is stored once in `webhook_events` (idempotent).
  - The subscription is **re-fetched from the Dodo API** before it is saved, so out-of-order events can't corrupt state.
- Free users never receive Premium data:
  - Apply URLs and full descriptions are removed on the server.
  - Advanced filters (salary, skill, department, sort by salary) are stripped from queries on the server.
- Users can cancel at the end of the period on `/account/billing`, which also shows payment history and a link to the Dodo customer portal.

---

## Environment variables

All of them are listed with comments in [.env.example](.env.example).

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Postgres 15+. Use the **pooled** URL in production. |
| `NEXT_PUBLIC_SITE_URL` | yes | e.g. `https://www.remora.works`. Used for canonical URLs, sitemaps, emails and OAuth. |
| `NEXT_PUBLIC_SITE_NAME` | no | default `Remora` |
| `BETTER_AUTH_SECRET` | yes | 32+ random characters |
| `BETTER_AUTH_URL` | yes | same as the site URL |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | The Google button appears only when both are set. |
| `ADMIN_EMAILS` | yes | comma-separated |
| `RESEND_API_KEY` / `EMAIL_FROM` | yes in prod | Without them, emails are only logged to the console. |
| `DODO_ENVIRONMENT` | yes | `test_mode` or `live_mode` |
| `DODO_API_KEY` / `DODO_WEBHOOK_SECRET` | yes for payments | Checkout is shown as unavailable until they are set. |
| `AI_GATEWAY_API_KEY` / `RESUME_AI_MODEL` | no | Premium AI resume review. The deterministic checker always works. |
| `CRON_SECRET` | yes | 16+ random characters |
| `INGEST_USER_AGENT` | no | generic bot identifier; no personal data |
| `INGEST_INCLUDE_ONSITE` | no | default `false` |
| `INGEST_REFRESH_HOURS` | no | hours between re-reads of each board; default 6 |
| `DB_POOL_MAX` | no | default 5 per function instance |

---

## Deploying to Vercel

1. **Project:** import the repository into Vercel (framework: Next.js). The Pro plan is recommended: Hobby is for non-commercial use, and it limits schedules to 15-minute jitter.
2. **Database:** add **Neon Postgres** from the Vercel Marketplace (Storage → Neon). It sets `DATABASE_URL` for you. Then create the schema and plans from your machine:
   ```bash
   vercel env pull .env.production.local
   node --env-file=.env.production.local node_modules/drizzle-kit/bin.cjs migrate   # applies drizzle/*.sql
   pnpm exec tsx --env-file=.env.production.local scripts/db-tune.ts
   pnpm exec tsx --env-file=.env.production.local scripts/seed-plans.ts
   pnpm exec tsx --env-file=.env.production.local scripts/ingest.ts yc
   pnpm exec tsx --env-file=.env.production.local scripts/ingest.ts seed
   pnpm exec tsx --env-file=.env.production.local scripts/ingest.ts jobs-all
   ```
   After that, the schedules keep the data fresh. For later schema changes: edit `src/db/schema.ts`, run `pnpm db:generate` to add a migration under `drizzle/`, commit it, and apply it with the `migrate` command above. `pnpm db:push` is for the local database only.
3. **Auth:** set `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL` and `ADMIN_EMAILS`. For Google sign-in, create an OAuth client (Web) with redirect URI `https://YOUR_DOMAIN/api/auth/callback/google`.
4. **Email:** create a Resend account, verify your sending domain (DNS records), then set `RESEND_API_KEY` and `EMAIL_FROM`.
5. **Payments (Dodo):**
   - Create a Dodo Payments account and complete business verification (required for live mode).
   - Create **subscription products** for Week, Month and Quarter, in USD and (optionally) INR.
   - Paste the product IDs into **Admin → Plans**.
   - Add a webhook endpoint `https://YOUR_DOMAIN/api/webhooks/dodo` subscribed to `subscription.*`, `payment.*` and `refund.*`.
   - Set `DODO_API_KEY`, `DODO_WEBHOOK_SECRET` and `DODO_ENVIRONMENT`.
   - Test the whole flow in `test_mode` first.
6. **Schedules:** set `CRON_SECRET`. The schedules in `vercel.json` are activated by the production deployment.
7. **Domain:** add it under Project → Domains and update `NEXT_PUBLIC_SITE_URL` and `BETTER_AUTH_URL`.
8. **Optional:** add `AI_GATEWAY_API_KEY` for the Premium AI resume review.

---

## What is not operational yet

These features are built, but they need accounts or data that only the owner can provide:

- **Payments:** need Dodo credentials and product IDs. Until then, pricing shows checkout as unavailable.
- **Email** (magic links in production, alert digests, campaigns): needs Resend. Locally, everything is logged to the console.
- **Google sign-in:** needs OAuth credentials. Email magic link works without them.
- **AI resume review:** needs an AI Gateway key. The deterministic analysis works without it.
- **Founder data starts empty.** We found no source that permits bulk reuse of founder contact data, so none is scraped. Admins add founders by hand in **Admin → Companies & founders**, and every entry needs a public source URL and an email verification status. Founders can request removal at `/corrections`.
- **Job coverage** grows as the hourly run finds more public ATS boards. Admins can also add boards by hand.

## Project layout

```
src/app/            pages, API routes, admin (/admin), metadata routes (sitemap, robots, OG)
src/ingest/         adapters, normalize, publish (safe upsert/expiry), run, startup import/discovery/geocoding
src/lib/            jobs/companies queries, entitlements, payments (provider abstraction + Dodo), alerts, resume, SEO
src/db/schema.ts    all tables
scripts/            ingest CLI, plan seed, maplibre worker copy
tests/              vitest
```
