<a href="https://www.remora.works">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
    <img alt="Remora — Remote jobs, the hour they're posted." src="docs/readme/banner.png">
  </picture>
</a>

<p align="center">
  <b>A remote job board that reads company career pages directly.</b><br>
  No reposts, no aggregator spam. Every listing goes straight to the company's own job board.
</p>

<p align="center">
  <a href="https://www.remora.works"><b>remora.works</b></a> ·
  <a href="https://www.remora.works/jobs">Jobs</a> ·
  <a href="https://www.remora.works/startups">Startups</a> ·
  <a href="https://www.remora.works/map">Map</a> ·
  <a href="https://www.remora.works/resume-worth">Resume worth</a> ·
  <a href="https://www.remora.works/mcp">MCP</a>
</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js_16-000?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React_19-149eca?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Postgres + Drizzle" src="https://img.shields.io/badge/Postgres_+_Drizzle-4169e1?style=flat-square&logo=postgresql&logoColor=white">
  <img alt="Tailwind" src="https://img.shields.io/badge/Tailwind-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white">
  <img alt="MCP server" src="https://img.shields.io/badge/MCP_server-cf5331?style=flat-square">
  <img alt="Vercel" src="https://img.shields.io/badge/Vercel-000?style=flat-square&logo=vercel&logoColor=white">
</p>

<br>

<a href="https://www.remora.works">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/home-dark.webp">
    <img alt="Remora home page: a live feed of the newest remote roles over a halftone sea-chart hero" src="docs/readme/home.webp">
  </picture>
</a>

<br>

<table>
  <tr>
    <td align="center"><h2>34,229</h2><sub>remote roles open</sub></td>
    <td align="center"><h2>3,884</h2><sub>career pages read directly</sub></td>
    <td align="center"><h2>4,428</h2><sub>startups mapped</sub></td>
    <td align="center"><h2>7</h2><sub>ATS platforms crawled</sub></td>
    <td align="center"><h2>6h</h2><sub>between re-checks of every board</sub></td>
  </tr>
</table>

<sub>Counts from a crawl in December 2026. The site shows live numbers.</sub>

## Why Remora

Most remote job boards repost each other. By the time a role reaches you it's been scraped three times, the apply link goes through two redirects, and half the time the role closed last month.

Remora skips all that. It finds a company's public job board on **Greenhouse, Lever, Ashby, Workable, Recruitee, SmartRecruiters or Personio**, reads it every few hours, and keeps only the remote and hybrid roles. When a company takes a role down, Remora takes it down too.

<img alt="Hiring leaderboard, live counts and a halftone histogram of open roles by category" src="docs/readme/home-data.webp">

## What's inside

<table>
  <tr>
    <td width="50%" valign="top">
      <img alt="Jobs board" src="docs/readme/jobs.webp"><br>
      <b>Job board</b><br>
      <sub>Search 34k remote roles by skill, salary, level, the country you can work from, or worldwide-only. Salaries are parsed from structured fields and from text like "$120k–$160k".</sub>
    </td>
    <td width="50%" valign="top">
      <img alt="Job detail" src="docs/readme/job.webp"><br>
      <b>Every listing verified</b><br>
      <sub>Each page shows when the role was last seen on the company's own board. Missing for 7 days means it's gone.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img alt="Startup map" src="docs/readme/map.webp"><br>
      <b>Startup map</b><br>
      <sub>A dotted globe of 4,000+ startups, clustered by HQ and filtered by industry, size, stage and whether they're hiring remotely right now.</sub>
    </td>
    <td width="50%" valign="top">
      <img alt="Startup directory" src="docs/readme/startups.webp"><br>
      <b>Startup directory</b><br>
      <sub>The open YC company directory joined with live job data, ranked by who has the most open roles.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img alt="What's your resume worth" src="docs/readme/resume-worth.webp"><br>
      <b>What's your resume worth?</b><br>
      <sub>Drop in a PDF and get a salary range priced against 20,000+ salaries on live job posts for your field, level and country. Read in memory, never stored.</sub>
    </td>
    <td width="50%" valign="top">
      <img alt="ATS resume check" src="docs/readme/resume-checker.webp"><br>
      <b>ATS check</b><br>
      <sub>See how applicant tracking systems parse your resume, what's missing for a specific role, and what to fix first. Optional AI review on Premium.</sub>
    </td>
  </tr>
</table>

Plus **email alerts** for saved searches, **saved jobs and companies**, founder profiles with public sources, **Premium** plans (weekly, monthly, quarterly) and a full **admin panel** for ingestion health, plans and campaigns.

## Ask your AI for a job

<img align="right" width="420" alt="Remora MCP server page" src="docs/readme/mcp.webp">

Remora runs a [Model Context Protocol](https://modelcontextprotocol.io) server, so Claude, Cursor and other assistants can search live remote jobs for you.

```bash
claude mcp add --transport http remora https://www.remora.works/mcp
```

| Tool | What it does |
|---|---|
| `search_jobs` | search remote roles by query, skill, country, salary |
| `get_job_details` | full posting plus apply link |
| `search_startups` | find startups by industry, location, size |
| `get_company_details` | company profile and open roles |
| `search_founders` | founders behind a set of companies |

Works without a key on the free tier. Add an API key from your account to use Premium limits. There's also `/llms.txt` and a markdown version of every page for agents.

<br clear="right">

## How the crawl works

```mermaid
flowchart LR
    A[Company job boards<br/>Greenhouse · Lever · Ashby<br/>Workable · Recruitee<br/>SmartRecruiters · Personio] --> B[Adapters<br/>retries · timeouts]
    B --> C[Normalize<br/>level · skills · salary<br/>countries · remote?]
    C --> D[Validate<br/>zod]
    D --> E{Anomaly guard}
    E -- looks normal --> F[(Publish<br/>upsert · dedupe · expire)]
    E -- 0 jobs or −70% --> G[Keep old data<br/>flag as suspicious]
```

- **One transaction per board.** A failed fetch never wipes the previous data.
- **Dedupe across boards** by content fingerprint, so the same role posted twice shows once.
- **Self-healing:** a board that 404s three times is disabled; jobs not seen for 7 days expire.
- **Built for a 1 GB free database.** ~6,400 jobs take ~120 MB thanks to content hashing, in-place updates and excerpting expired descriptions.
- **One hourly run** does refresh, discovery and geocoding back to back, so a scale-to-zero database wakes once an hour instead of every few minutes.

## Quick start

Requires Node 22+ and pnpm.

```bash
pnpm install
cp .env.example .env.local      # set BETTER_AUTH_SECRET and CRON_SECRET to random strings
pnpm db:start                    # embedded Postgres (PGlite) on :5433; leave it running
pnpm db:push && pnpm db:seed     # tables + Free / Week / Month / Quarter plans
pnpm ingest yc                   # import ~6k startups from the open YC directory
pnpm ingest seed                 # register the starter ATS boards
pnpm ingest jobs-all             # fetch every board now
pnpm dev                         # → http://localhost:3000
```

Magic links print to the console when `RESEND_API_KEY` isn't set. Put your email in `ADMIN_EMAILS` to open `/admin`.

```bash
pnpm test && pnpm typecheck && pnpm lint && pnpm build
```

## Stack

| Layer | Tech |
|---|---|
| **App** | Next.js 16 (App Router), React 19, TypeScript |
| **UI** | Tailwind, shadcn/ui, MapLibre, `@vercel/og` for every OG image |
| **Data** | Postgres (Neon in prod, PGlite locally) + Drizzle |
| **Auth** | Better Auth: email magic links + Google |
| **Payments** | Dodo Payments, webhook-driven entitlements |
| **Email** | Resend |
| **AI** | AI SDK via Vercel AI Gateway (resume review) |
| **Agents** | MCP server via `mcp-handler`, `llms.txt`, markdown routes |
| **Infra** | Vercel Functions + GitHub Actions scheduled jobs |

---

## Operator's manual

Everything you need to run, deploy and maintain Remora.

<details>
<summary><b>More ingestion commands</b></summary>

<br>

```bash
pnpm ingest geocode 400                     # place company HQs on the map (1 req/s, cached)
pnpm ingest discover 60                     # look for more ATS boards among imported startups
pnpm ingest jobs 150                        # refresh boards that are due
pnpm ingest rediscover 300 <ISO time>       # recheck companies without a board against newer systems
```

`rediscover` checks Workable, Recruitee, Personio and SmartRecruiters; pass the same cutoff to every batch of one pass. These run the same code as the scheduled jobs.

PGlite runs locally only. It accepts one connection at a time, so the local pool uses `max: 1`. Production uses ordinary Postgres.

</details>

<details>
<summary><b>Data collection in detail</b></summary>

<br>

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

**Storage**

- Each description is stored once, as sanitized HTML. Plain text is derived from it when needed.
- Each job stores a hash of its content. When a refresh finds a job unchanged, the existing description and search data are kept rather than rewritten. Only the small tracking columns change, so autovacuum reclaims the old versions.
- `scripts/db-tune.ts` (run by `pnpm db:push`) sets `fillfactor = 70` on `jobs`, so most routine updates happen in place.
- Seven days after a job expires, maintenance replaces its description with a short excerpt and drops its search data.

</details>

<details>
<summary><b>Schedules</b></summary>

<br>

Run by GitHub Actions ([.github/workflows/scheduled.yml](.github/workflows/scheduled.yml)), not Vercel, so their CPU time doesn't count against the hosting plan. The job code is [src/jobs/scheduled.ts](src/jobs/scheduled.ts); run one locally with `pnpm scheduled hourly`.

| Schedule | Cadence | What it does |
|---|---|---|
| `hourly` | every hour (:07) | runs three steps back to back: (1) refreshes the boards that are due; each board is re-read every `INGEST_REFRESH_HOURS` (default 6), within a 2.5-minute budget; (2) checks 30 imported startups for public ATS boards, verifying each match by company name or domain; (3) geocodes up to 20 new HQ cities through Nominatim (≤1 req/s, cached) |
| `startups` | daily 03:15 UTC | refreshes the YC directory import |
| `alerts` | daily 07:00 UTC | emails new matching jobs to each active alert |
| `maintenance` | daily 04:30 UTC | stale-job sweep, expires lapsed subscriptions, prunes logs |

The workflow needs the repository secrets `DATABASE_URL` and `RESEND_API_KEY`. Any job can be started by hand from the Actions tab. The `/api/cron/*` routes run the same jobs on request and reject any call without `Authorization: Bearer $CRON_SECRET`.

</details>

<details>
<summary><b>Premium and payments</b></summary>

<br>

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

</details>

<details>
<summary><b>Environment variables</b></summary>

<br>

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

</details>

<details>
<summary><b>Deploying to Vercel</b></summary>

<br>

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
6. **Schedules:** add `DATABASE_URL` and `RESEND_API_KEY` as GitHub Actions repository secrets; the workflow in `.github/workflows/scheduled.yml` runs the jobs. Set `CRON_SECRET` on Vercel only if you want to call the `/api/cron/*` routes by hand.
7. **Domain:** add it under Project → Domains and update `NEXT_PUBLIC_SITE_URL` and `BETTER_AUTH_URL`.
8. **Optional:** add `AI_GATEWAY_API_KEY` for the Premium AI resume review.

</details>

<details>
<summary><b>What needs owner credentials</b></summary>

<br>

These features are built, but they need accounts or data that only the owner can provide:

- **Payments:** need Dodo credentials and product IDs. Until then, pricing shows checkout as unavailable.
- **Email** (magic links in production, alert digests, campaigns): needs Resend. Locally, everything is logged to the console.
- **Google sign-in:** needs OAuth credentials. Email magic link works without them.
- **AI resume review:** needs an AI Gateway key. The deterministic analysis works without it.
- **Founder data starts empty.** We found no source that permits bulk reuse of founder contact data, so none is scraped. Admins add founders by hand in **Admin → Companies & founders**, and every entry needs a public source URL and an email verification status. Founders can request removal at `/corrections`.
- **Job coverage** grows as the hourly run finds more public ATS boards. Admins can also add boards by hand.

</details>

<details>
<summary><b>Project layout</b></summary>

<br>

```
src/app/            pages, API routes, admin (/admin), metadata routes (sitemap, robots, OG)
src/ingest/         adapters, normalize, publish (safe upsert/expiry), run, startup import/discovery/geocoding
src/lib/            jobs/companies queries, entitlements, payments (provider abstraction + Dodo), alerts, resume, SEO
src/db/schema.ts    all tables
scripts/            ingest CLI, plan seed, maplibre worker copy
tests/              vitest
```

Research, the feature comparison and the build checklist are in [docs/RESEARCH.md](docs/RESEARCH.md).

</details>

<br>

<p align="center">
  <a href="https://www.remora.works"><img width="44" alt="Remora" src="brand/remora-mark-180.png"></a><br>
  <sub>Remote jobs, read straight from the source.</sub>
</p>
