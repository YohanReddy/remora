# RemJobs research → Remora plan (2026-12-06)

Sources read: remjobs.works (home, /pricing, /mcp, /startups, /map, a job page, robots.txt, sitemap.xml) and trustmrr.com/startup/remjobs.
**Not accessible:** x.com/punyakrit_22 (HTTP 402) and twstalker.com (HTTP 403). So none of the founder's own X posts were read. Anything about "founder strategy" below comes from TrustMRR and the site itself.

## 1. What RemJobs is (verified)

| Area | RemJobs | Remora (this build) |
|---|---|---|
| Job board | Says 1.28M open roles in 224 countries (~77k remote). Filters: role (24), workplace, location, remote region, type, level, startup stage, posted window. Sorts by newest or highest pay. | Remote-first board. Filters: keyword, category, country / worldwide, salary floor, level, type, department, skill, posted window. Sort by newest or salary. |
| Job detail | Title, company, location, workplace, team, salary, posted date, description (cut off for free users), similar roles. | Same fields, plus last-verified date, skills, JobPosting JSON-LD, share/copy, and save. |
| Apply links | Member-only ("Unlock to apply"). | Member-only. Enforced on the server: the apply URL is never sent to free users. |
| Startup DB | Says 338k startups in 178 countries. Industry, country/city, YC batch, accelerator, stage. | Startup directory with filters for industry, country, size, stage/funding, and hiring now. |
| Map | Startups shown by city, with a "Hiring now" list. | MapLibre map with clustering and filters. Clicking a startup opens its profile. |
| Founders | Founder names, LinkedIn, and emails tagged *verified / published / likely*. All member-only. Removal requests by email. | Founder records with an `email_status` provenance field. Emails are never invented. Members-only. Public removal form. |
| Alerts | Free daily email of matching roles. | Daily digests (free: 1 alert; premium: 20 alerts plus company alerts). Instant/weekly frequency is supported in the data model. |
| Resume checker | ATS checker: 5 free checks with an account, unlimited for members. | PDF upload. Deterministic ATS analysis (costs nothing) plus an optional AI pass with a token cap. Free: 3/month. Premium: 50/month. |
| Tools / SEO | Take-home-pay calculator, resume-skills pages, salary checker, and job hubs by country, city, role, and accelerator. The sitemap lists only 91 static URLs. | Hubs for role, skill, country, company, and startup industry/country. Only pages with at least N live records are indexed and listed in the sitemap. |
| MCP | /mcp. Free: 5 jobs per search, 6 companies. Members: 15 jobs/page, 20 companies/page, founder emails for up to 50 companies/day. | `/api/mcp`, Streamable HTTP with an API key. The same free/member limits are enforced on the server. |
| Ads | Homepage "Featured" slot, $45 for 30 days. | Not built yet. It's a later revenue add-on. |

## 2. Pricing (live on 2026-12-06)

- remjobs.works/pricing: **$6/week, $20/month, $40/3 months**. All three plans unlock the same features.
- TrustMRR shows older or alternative prices: $5/wk, $15/mo, $79/yr, and an Africa tier ($2.50/wk, $7/mo).
- Free tier (no account): search, filters, public company profiles, map.
- Free tier with an account adds: the first part of each description, a daily alert email, and 5 resume checks.
- **Paid only:** apply links, full descriptions, founders, founder emails, company LinkedIn, careers page, office address, full company lists, and unlimited resume checks.

Remora launch pricing (stored in the `plans` table and editable in admin, not hardcoded): **$6/week · $19/month · $39/quarter**, with INR prices of ₹299 · ₹999 · ₹2,199.

## 3. Business metrics (TrustMRR, Dodo-verified badge)

- MRR $609, 34 active subscriptions, $413 in the last 30 days, $472 all-time. Founded Sept 2026, solo founder, bootstrapped.
- Stack (self-reported): Next.js, Cloudflare, **Dodo Payments**.
- Channels: X and LinkedIn. Domain Rating 8, so SEO is not yet a real channel for them.

## 4. Data sources

- The site itself says job boards are read from **public Greenhouse, Lever and Ashby boards**, plus company websites, startup directories, accelerator portfolios (YC is named), and public founder mentions.
- Remora uses these documented public JSON APIs. None of them need auth or scraping:
  - Greenhouse: `boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true`
  - Lever: `api.lever.co/v0/postings/{site}?mode=json`
  - Ashby: `api.ashbyhq.com/posting-api/job-board/{name}?includeCompensation=true`
  - Startups: YC directory via the open `yc-oss/api` JSON dataset (name, site, logo, batch, location, industry, team size, hiring flag).
- ATS discovery: probe the three public APIs using slug candidates derived from each company's name and domain.

## 5. Not independently verifiable

- RemJobs' job count (1.28M), startup count (338k), and user estimate (159k). The founder email verification method (SMTP probing is implied by "mail server accepted").
- The internal architecture beyond "Next.js + Cloudflare + Dodo".
- Founder X posts, launch tactics, MCP launch details, and pricing history.
- Whether TrustMRR's MRR reconciles with the plan mix.

## 6. Domain

Checked with the Vercel registrar on 2026-12-06:

- Available: `remora.jobs` ($159/yr), `remora.careers` ($29.99 first year, then $66/yr), `remoraremote.com` ($11.90/yr).
- Taken: remora.work, remorajobs.com, getremora.com, remora.so, remora.app, remora.dev, joinremora.com, useremora.com, remorahq.com.
- **Recommendation:** `remora.jobs`. It's exact-match, short, and the TLD signals the category. If cost matters more, pick `remoraremote.com`.

## 7. Prioritized checklist

1. [x] Schema, local Postgres (PGlite server), auth (magic link + Google)
2. [x] Ingestion: Greenhouse/Lever/Ashby adapters, normalize, dedupe, safe publish, expiry, source health
3. [x] YC startup import, geocoding, ATS discovery
4. [x] Jobs search/filter/detail, company pages
5. [x] Startup directory, founders, map
6. [x] Plans/entitlements, Dodo checkout + webhooks, billing page, server-side gating
7. [x] Saved jobs/companies, recently viewed, alerts + daily digest cron, saved searches
8. [x] Resume checker
9. [x] Programmatic SEO hubs, sitemap, robots, OG, JSON-LD
10. [x] Admin dashboard (stats, sources, runs, users, subs, plans, removal requests)
11. [x] MCP endpoint with API keys and limits
12. [x] Tests (vitest), README with env + deployment
13. [ ] Production: provision Postgres (Neon), Resend, Dodo, Google OAuth; deploy to Vercel; buy domain
