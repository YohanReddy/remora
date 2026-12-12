# Remora: hands-on QA report

**Date:** 12 Dec 2026 · **Build:** `main` @ `4fab4d1`, running locally (`pnpm dev`) against the same Neon database as production · **Tested as:** an anonymous visitor, a signed-in free user (temporary QA account, since deleted), an AI assistant (MCP), and on mobile (390 × 844).

> **Update:** items 1–16 in §5 are fixed on branch `qa-fixes`, one commit per fix. See [§7](#7-fixes-on-branch-qa-fixes).

Every screen is in [`screens/`](screens/): **98 screenshots**: `public/` (28 pages × desktop + mobile), `signed-in/` (13 pages × desktop + mobile), and `flows/` (step-by-step captures of real tasks: uploading a resume, saving a job, creating an alert, generating an API key, checkout).

---

## 1. Summary

Remora is a **remote job board that reads company career pages directly** (Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Recruitee, Personio), plus a startup directory and map, resume tools, email alerts, and an MCP server for AI assistants. The idea is strong and the product looks great. The design is distinctive, search is fast, the "I can work from" filter fixes a real problem with remote job boards, and the MCP server is ahead of competitors.

The main risks are **trust in the data and one crash**:

| # | Severity | Finding |
|---|---|---|
| 1 | 🔴 **Critical** | **The dashboard crashes ("This page couldn't load") for any user who creates an alert or follows a company.** These are the two actions the dashboard asks users to take. |
| 2 | 🔴 High | **10,116 SmartRecruiters jobs (34% of that source, ~15% of all active jobs) have no description.** Their job pages show a blank body and no paywall, so they look broken. Confirmed on production. |
| 3 | 🟠 High | **"The hour they're posted" sits next to stale listings:** 9,180 active jobs are older than 6 months and 3,730 are older than 1 year. "Most relevant" puts a 4-month-old role first, and the MCP's top Rust result is from April 2024. |
| 4 | 🟠 High | **The "Startups" directory opens with AECOM, AbbVie, Sopra Steria, Bosch and Accenture Federal**, which are enterprises, not startups. |
| 5 | 🟠 Medium | **The resume parser misses bullets.** A resume with 7 bulleted, quantified lines scores "0 bullet points, 0 of 0 bullets include numbers". The same wrong advice appears in Resume worth and in the ATS check. |
| 6 | 🟡 Medium | Resume worth prices an India-based engineer at **$181K "adjusted for India"**, which is a US-level number. If users don't believe the number, they won't share it. |
| 7 | 🟡 Medium | Map "Go to a city" doesn't work for cities: the globe keeps auto-spinning and rotates past the place you asked for. |
| 8 | 🟡 Medium | A signed-out "Get alerts" click loses the search: it links to `/login?next=/jobs` without the query. |

Full list with fixes in **§5**.

---

## 2. Page-by-page walkthrough

### 2.1 Home `/`
![home](screens/public/01-home--desktop.png)

- **What I did:** typed "react", picked "From India", and pressed Search.
- **What worked:** autocomplete shows skills ("React", "React Native"), job titles and companies with counts. The location picker works and the search lands on `/jobs?q=react&country=IN` with 49 results. The live counters ("+417 today · swept 1m ago", "34,579 remote roles", "3,884 career pages") make it feel like a live board.
- **Issues:**
  - The "Newest on company boards" feed shows **"Backblaze External Website"** as a company name, and a Terac posting titled *"SMB Hiring Managers: Evaluating AI Agents for Junior Roles"*, which reads like a paid survey rather than a job. Both are prominent on the first screen.
  - The "From anywhere" select has ~100 countries in one flat list. A typeahead would help.
  - Autocomplete suggests raw ATS titles with internal prefixes such as `[ISO] Senior Front-end Software Engineer…` and `[FNG]`/`[VKS]`. Strip bracketed prefixes when normalizing titles.

### 2.2 Jobs `/jobs`, search, hubs, country and company pages
![jobs search](screens/public/03-jobs-search--desktop.png)

- **What worked:** filters are clear (work type, category, "I can work from", worldwide only, experience, employment type, posted date). Active filters show as removable chips. SEO hubs (`/jobs/remote-ai-engineer`, `/jobs/country/india`, `/jobs/company/rescale`) all render and load in 4–7 s in dev mode.
- **Issues:**
  - **Relevance ranking ignores age.** For "react, from India", result #1 is 4 months old and a Canonical posting is **3 years old**. Add a recency decay to "Most relevant", or default to "Newest".
  - **"Mid-level" is shown on almost everything.** It looks like a default, not something detected. Show nothing when the level is unknown.
  - Postings such as "Join Our Engineering Talent Network" and "expression of interest" aren't jobs. Tag or hide them.
  - Mobile: a **Filters** button opens the filters, which works well ([mobile](screens/public/02-jobs--mobile.png)).

### 2.3 Job detail `/job/[slug]`
![job detail](screens/public/07-job-detail--desktop.png)

- **What worked:** "Still open · verified on Discord's Greenhouse board 3h ago" is the most trustworthy line on the site. The sidebar facts (salary, level, type, posted, verified), similar roles and company card are all useful. For free users, the description fades into a clear Premium card.
- **Issues:**
  - 🔴 **Blank description** for SmartRecruiters jobs, for example [Staff Engineer (React Native) at Nagarro](screens/signed-in/38-job-detail-signed-in--desktop.png). There is no text and no paywall card (`descriptionTruncated` is false), so the page looks empty. 10,116 active jobs are affected. The SmartRecruiters list endpoint doesn't return descriptions, so the adapter needs a per-posting detail fetch (`/v1/companies/{id}/postings/{postingId}`).
  - The page says "first seen **Dec 12**" and "posted **Dec 4**". When the gap is large, say "we found this 8 days after it was posted" so users understand it.
  - "Similar remote roles" includes a **3-year-old** Nagarro posting.
  - Console: `Encountered a script tag while rendering React component` comes from `ThemeProvider` (next-themes). In dev it shows a full error overlay on some navigations.

### 2.4 Startups `/startups`, company, industry and country pages
![startups](screens/public/08-startups--desktop.png)

- **What worked:** quick filters (industry, country, size, stage, hiring remotely). Company profiles show HQ, team size, founding year, stage, YC batch, open roles, and a locked founders section.
- **Issues:**
  - 🟠 **Default sort "Most open roles" puts enterprises first:** AECOM (4,155 roles), AbbVie, Sopra Steria, Turner & Townsend, Bosch… Default to startups only (YC or ≤ 500 people), or rename the page "Companies".
  - Names like "Jobs for Humanity", "Bertelsmann-Jobs" and "R+V Allgemeine Versicherung AG" show that board names are being used as company names.
  - The rows show no one-liner, so users can't tell what a company does without opening it.
  - The [HireArt profile](screens/public/09-startup-company-hireart--desktop.png) ends with **"Last verified -."** and shows a React duplicate-key console error.

### 2.5 Map `/map`
![map](screens/public/12-map--desktop.png)

- **What worked:** the dotted halftone globe is beautiful. Clusters, filters and the "startups in view" list work. On mobile, the map stacks above the list ([mobile](screens/public/12-map--mobile.png)).
- **Issues:**
  - **"Go to a city or country" doesn't reach cities.** Typing "Bangalore" and pressing Enter rotates the globe toward India, but the idle auto-spin cancels the `flyTo` before it zooms in. Stop the spin on first interaction or search.
  - While loading, the side panel says **"0 startups in view"** for ~10 s, which reads as "no data". Show a skeleton instead.
  - The side list doesn't follow the globe: with Asia in view it still lists DoorDash, Deel and Stripe (San Francisco).
  - `/api/map/points` returned **429** during my mobile capture. The rate limit may be tight enough to hit a user who quickly changes filters.

### 2.6 Resume worth `/resume-worth`
![resume worth result](screens/flows/42-resume-worth-result--desktop.png)

I uploaded a fictional 7-year Senior Frontend Engineer resume (Bengaluru, React/TypeScript, 7 quantified bullets).

- **What worked:** no sign-up, a simple drop zone, and a strong result screen: a headline number, a p25 to p90 band, "priced against 24 live roles", and fixes priced in dollars ("Push it up, up to +$17K"). The CTA "40 open roles pay this" is the right way to turn the number into applications.
- **Issues:**
  - 🟠 **"0 bullet points detected", "0 of 0 bullets include numbers"**: the resume has 7 bullets with "45%", "30%", "1M", "200,000". The bullet detector misses `•` glyphs extracted from PDFs, so two of the five fixes give wrong advice.
  - ~~**172 words** is an under-count~~ *(corrected after fixing: 172 is the right count for this file. The bad "too short"/"no numbers" advice came from the bullet detector alone.)*
  - **$181K "adjusted for India"** is the US remote rate. If that's intended (remote roles that pay USD), say so: *"what US-paying remote roles offer; local market ≈ ₹X"*. Otherwise the adjustment isn't being applied.
  - The leaderboard is empty ("Nobody has joined this week yet"). An empty leaderboard looks inactive. Hide it until it has ~5 entries, or seed it.

### 2.7 ATS check `/resume-checker` (sign-in required)
![ATS result](screens/flows/59-ats-check-result--desktop.png)

- **What worked:** with a job description pasted, you get an overall score, ATS readability, job match, matched and missing skills, and a section-by-section checklist. "2 of 3 checks left this month" is clear.
- **Issues:**
  - **Job match 100 with "missing skills: none"**, although the JD asks for Jest, Playwright, Storybook and WCAG and the skills list didn't detect Jest or Playwright. The skill dictionary is too small, so the match score is too generous.
  - The same bullet error as in Resume worth.
  - The nav calls it a **"free ATS check"** and the hero says "FREE ATS CHECK", but signed-out visitors hit a sign-in wall ([screen](screens/public/14-resume-checker--desktop.png)). Resume worth needs no sign-up. Either allow one anonymous check or label it "Free with an account".

### 2.8 Pricing `/pricing`
![pricing](screens/public/15-pricing--desktop.png)

- **What worked:** "Search free. Pay when you're applying." is a good pitch. The week/month/quarter plans fit how people actually job-hunt, and there's an INR toggle, a clear free-vs-Premium table and a short FAQ.
- **Issues:**
  - Locally (`DODO_ENVIRONMENT=test_mode`), "Get 1 month" returns *"Checkout isn't available yet - payments are being configured."* ([screen](screens/flows/63-checkout-click--desktop.png)). That's expected for local, and production does not show the "setup mode" note. Do one real test-mode purchase end to end before launch.
  - The "1 month: Works out to $19/mo" line adds nothing. Show the saving versus weekly instead ("save 27%").

### 2.9 Sign in `/login` and auth guards
![login](screens/public/23-login--desktop.png)

- `/dashboard`, `/account` and `/admin` correctly redirect to `/login?next=…`, and a signed-in non-admin opening `/admin` is sent to `/dashboard`. ✅
- Magic link plus Google is the right low-friction choice.

### 2.10 Dashboard "Sonar" `/dashboard`
| Empty state | After creating an alert |
|---|---|
| ![](screens/signed-in/30-dashboard--desktop.png) | ![](screens/flows/56-dashboard-with-alert-and-saves--desktop.png) |

- **What worked:** the sonar metaphor is memorable and the empty state explains the next step ("Save any search as an alert and it appears here as a blip"). Saved-job and followed-company counters and "Recently viewed" are useful.
- 🔴 **Crash:** after creating one alert (or following one company), `/dashboard` throws:
  ```
  TypeError: The "string" argument must be of type string … Received an instance of Date
    at countJobsSince (src/lib/jobs.ts:175) / jobsSeenSince (src/lib/jobs.ts:187)
  ```
  `postedOrSeen` is a raw ``sql`coalesce(...)` `` expression, so `gte(postedOrSeen, since)` passes a JS `Date` to postgres-js without a column type to encode it. The same pattern is at `src/lib/jobs.ts:202` (followed companies). The fix is one line: pass `since.toISOString()`, or wrap with `sql\`${postedOrSeen} >= ${since.toISOString()}::timestamptz\``. Signed-in visitors to `/` are redirected to `/dashboard`, so **these users can't open the home page either**.
- "Recently viewed" shows **"8d ago"** for a job viewed seconds earlier. That's the posting age, but it reads as the view time.
- Mobile: radar labels overlap ("Product 1,471Operations 1,692"), "Marketing" is clipped at the edge, and the placeholder is cut off ("Drop a new search into the wate") ([mobile](screens/signed-in/30-dashboard--mobile.png)).

### 2.11 Account `/account/*`
| Profile | Alerts | Saved | Settings (API key) |
|---|---|---|---|
| ![](screens/signed-in/31-account--desktop.png) | ![](screens/flows/54-alerts-with-item--desktop.png) | ![](screens/flows/51-saved-jobs-with-item--desktop.png) | ![](screens/flows/62-settings-create-key--desktop.png) |

- **What worked:** saving a job and seeing it under Saved jobs, creating an alert (name, daily or weekly) with a toggle and delete, following a company, and generating an MCP key ("Copy this key now – it won't be shown again") all worked.
- **Issues:**
  - The profile can't be edited: there's no name, no **country** (which would pre-fill "I can work from"), and no email preferences.
  - "To export or delete your account, email us." Self-serve delete is expected, and GDPR/DPDP require it to be easy.
  - Account pages render **two nested `<main>` landmarks**, which is an accessibility problem.
  - The free plan's limit of one alert is shown only after creation ("1 / 1"). Show it in the alert dialog.

### 2.12 MCP `/mcp`, API docs `/docs`, `llms.txt`
![mcp](screens/public/16-mcp--desktop.png)

- I tested the server live: `initialize` works and `search_jobs {query:"rust", country:"IN"}` returned 53 matches, 5 shown on the free tier, with a clear upgrade note. Copy-paste setup for Claude Code and Cursor is provided.
- This is a **real differentiator**. Most job boards have no agent access.
- The issue is the data, not the server: result #1 is a posting from **2024-04-04**.

### 2.13 About, Contact, Corrections, Privacy, Terms, 404
All render on desktop and mobile ([about](screens/public/18-about--desktop.png), [corrections](screens/public/20-corrections--desktop.png), [404](screens/public/27-not-found--desktop.png)). The Corrections page and "Report an issue" on every job are good trust signals. Unknown URLs return a proper **404** status.

---

## 3. User stories and case studies

**Case 1: Priya, frontend engineer in Bengaluru, wants a USD-paying remote job**
> *As a developer outside the US, I want to see only remote jobs I'm legally allowed to take from India, so I don't waste applications on "Remote (US only)" roles.*

She types "react", picks **From India**, and gets 49 roles that accept India or worldwide applicants (§2.2). This is Remora's sharpest value: most boards label US-only roles as "Remote". She uploads her resume to **Resume worth**, sees "$181K", clicks "40 open roles pay this", saves two jobs and creates a daily alert.
**Where it breaks today:** the next time she signs in, the dashboard crashes (§2.10). Several of her results are months or years old, and one job page is blank (§2.3).

**Case 2: Marcus, laid off, applying hard for 3 weeks**
> *As an active job seeker, I want to pay only for the weeks I'm applying, and apply on the company's own site before the role gets 2,000 applicants.*

The **$6/week** plan and direct apply links fit this person well, and "Verified 3h ago" tells him the role is still open. Alerts emailed each morning bring him back.
**Improve:** an "applied" status on saved jobs, and a "new since your last visit" badge (the dashboard query that crashes is exactly the feature he needs).

**Case 3: Sana, looking for an early-stage startup**
> *As someone who wants a seed or Series A startup, I want to filter by stage and size and contact the founder directly.*

Startups, the map and Premium founder contacts are built for her. **Where it breaks:** the directory opens with AECOM and AbbVie (§2.4), so she may conclude it isn't for her. A "Startups only (≤ 200 people)" default would fix that.

**Case 4: Dev, uses Claude as a job-search assistant**
> *As a heavy AI-assistant user, I want to ask "find senior Rust jobs I can do from India, posted this week" and get live results.*

The MCP server already does this (§2.12). It's a good acquisition channel: every Claude or Cursor user who adds it sees "Premium unlocks apply links" in tool output. Fix the freshness so the agent doesn't recommend a 2024 posting.

**Case 5: A founder whose company is listed**
> *As a founder, I want my company profile and jobs to be accurate, and to correct or remove founder info.*

"Report an issue" and `/corrections` cover this. **Improve:** the "Last verified -." placeholder, and later a "claim this company" flow, which could become a paid employer product.

---

## 4. What makes Remora useful

1. **Source-of-truth data**: jobs come from company ATS boards, not reposts. Each job is verified and links to the original posting.
2. **"I can work from" filtering** solves the biggest frustration with remote job boards.
3. **Freshness signals** ("swept 2m ago", "verified 3h ago", automatic expiry), as long as the stale backlog is cleaned up.
4. **Resume worth** is a strong viral hook: free, no sign-up, a shareable number, and it ends with "roles that pay this".
5. **Pricing that fits a job hunt** (weekly, monthly, quarterly, with INR pricing).
6. **MCP server and `llms.txt`/Markdown pages** give an agent-first channel that competitors don't have.
7. **Distinctive brand**: the coral sea chart, halftone globe and sonar dashboard are memorable.

---

## 5. Improvements, prioritized

### Fix now (bugs)
1. **Dashboard crash:** in `src/lib/jobs.ts:173, 185, 202`, stop passing a `Date` into the raw `coalesce` comparison. Add a test that creates an alert and a follow, then renders `getHomeData`.
2. **Empty SmartRecruiters descriptions:** fetch the posting detail. Meanwhile, when the body is empty, show "Description is on Nagarro's page" with the paywall card instead of a blank area.
3. **Resume parser:** detect `•`, `▪`, `–`, `*` and lines that start with a verb after PDF extraction as bullets. Re-check the word count.
4. **Map flyTo:** cancel auto-rotate on search, drag or zoom.
5. **Alerts link:** `href={"/login?next=" + encodeURIComponent(currentUrl)}`.
6. **next-themes `<script>` console error** (upgrade, or use its suppression approach for React 19.3). Also fix the duplicate React key on company pages, the nested `<main>`, and "Last verified -.".

### Data quality (this is the product)
7. **Staleness policy:** treat `posted_at` > 120 days as "old". Down-rank, label ("Posted 2023 · still listed"), or hide by default (3,730 active jobs are over a year old).
8. **Startup definition:** add an `is_startup` flag (YC, Crunchbase stage, headcount ≤ 500) and use it as the default on `/startups` and `/map`.
9. **Title and company cleanup:** strip `[ISO]`/`[FNG]`-style prefixes. Map board names ("Backblaze External Website", "Bertelsmann-Jobs") to the real brand. Tag talent-network, expression-of-interest and survey postings.
10. Show **unknown level as blank** instead of "Mid-level".

### UX improvements
11. Rank "Most relevant" with a **recency decay**.
12. **Mobile nav:** 8 pills in a horizontal scroller hide ATS check, Pricing and Alerts. Use a menu sheet, or show 4 pills plus "More".
13. Mobile sonar: avoid label collisions, or switch to a list under 480 px.
14. Account: editable name and **country** (pre-fill filters), self-serve **delete/export**, email preferences.
15. Show the free limit in the alert dialog. Offer "Upgrade for 20 alerts" when the user is at 1/1.
16. Skeleton instead of "0 startups in view" while the map loads.

### New features worth adding
17. **Application tracker:** saved → applied → interviewing → offer, with reminders. It brings Premium users back every day.
18. **"New since last visit" badges** on search results (the dashboard already computes this).
19. **Salary insights per role and country** (you already have 20k salaries): `/salaries/frontend-engineer/india` would be strong SEO and connects to Resume worth.
20. **Timezone-overlap filter** ("must overlap 4h with IST"). Remote seekers outside the US care about this a lot.
21. **Visa and contractor flags** (EOR, contractor OK, visa sponsorship), parsed from descriptions.
22. **Resume-to-jobs match:** "Jobs that match your resume" using the parsed profile from Resume worth (ask for consent to keep it).
23. **Employer side:** "claim your company" and a featured placement, as a second revenue line.
24. **Weekly "market pulse" email:** top hiring companies, salary moves, new startups. It reuses the counters already on the home page.

---

## 6. Test notes and housekeeping
- Load times in dev mode were 3–14 s per page (Turbopack, first compile). They are not representative of production.
- **Test data I created and removed:** a temporary user `qa-test@example.com` with a session, one saved job, one alert, one followed company and one MCP key. All were deleted (the user row cascades). **Left behind:** one anonymous `resume_valuations` row from the Resume worth test (keyed by hashed IP, not on the leaderboard).
- Config change made at your request: `devIndicators: false` in `next.config.ts`.
- I did not test: real payment (test mode is not configured locally), magic-link email delivery, Google OAuth, `/admin` as an admin, or alert email digests (cron).

---

## 7. Fixes on branch `qa-fixes`

Each fix is its own commit on top of `main`. After-fix screenshots are in [`screens/after-fixes/`](screens/after-fixes/).

| §5 item | Commit(s) |
|---|---|
| 1 Dashboard crash | `5e7b6b2` Fix dashboard crash for users with alerts or followed companies (+ test) |
| 2 Empty descriptions | `0b4d635` Fill in SmartRecruiters descriptions on large boards · `80bd718` Explain a missing job description |
| 3 Resume parser | `56b2c27` Count bullet points that PDF exporters draw as shapes · `ace6010` ATS job match notices what a JD asks for · `10a8db5` Resume worth says it prices remote roles in USD |
| 4 Map | `fd6c2c6` Place search lands, and says when it can't · `2ca2c5e` List startups on the visible side · `b420a46` Loading state |
| 5 Alerts link | `d5fb05d` Return to the same search after signing in |
| 6 Console error, keys, landmarks | `36c8400` Theme script · `b54f373` Tags once · `8c408b1` "Last verified" sentence · `624a241` Nested `<main>` |
| 7 + 11 Staleness, relevance | `537e359` Relevance weighed by age · `e57a139` "Posted long ago" note |
| 8 Startup definition | `ad99ce6` Large employers (ATS-only companies) hidden by default, with an "Include large employers" toggle |
| 9 Titles, names, talent pools | `ea369be` Title codes · `7e7b0f9` Board-name suffixes (+ `pnpm ingest clean-names`) · `c6b8c55` Talent-pool postings |
| 10 Unknown level | `5316ac1` Seniority blank when unstated |
| 12 Mobile nav | `920ea8b` More menu |
| 13 Mobile sonar | `9a0cc58` Blips listed under the radar |
| 14 Account | `825d5f3` Edit name and country · `52e53a7` Download data, delete account |
| 15 Alert limit | `27595fd` Limit shown in the dialog |
| Also | `618d8eb` Recently viewed shows view time · `faa6531` Leaderboard hidden until 5 entries · `7f730d8` Pricing shows the saving · `a8e5800` ATS check "free with an account" · `fadefbe` Dev indicator hidden |

**Still to do by hand**
- Existing rows only change when their boards are next ingested: levels, cleaned titles, talent-pool postings and SmartRecruiters descriptions.
- Company names are cleaned on import. For names already in the database, run `pnpm ingest clean-names` to preview the 22 renames, then `--apply`. This has not been run.
- Email preferences (part of item 14) and items 17–24 (new features) were not built.
- The map's occasional 429 came from the tile server, not Remora's API, so it was left alone.
