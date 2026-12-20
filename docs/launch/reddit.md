# Reddit launch plan for Remora

> **Not verified.** Reddit is blocked from Claude's browser, so the rule notes below
> come from general knowledge of these subs and may be out of date. Before posting,
> open each sub's sidebar, "Rules" tab and any pinned "self-promo / weekly thread" post.

## Where it fits

| Sub | Self-promo? | How to post |
|---|---|---|
| r/SideProject | Allowed, it's the point of the sub | Normal post, the draft below |
| r/mcp | Allowed for MCP servers | Post the MCP server |
| r/alphaandbetausers | Allowed | Ask for feedback |
| r/IMadeThis | Allowed | Short show-and-tell |
| r/indiehackers | Allowed with a story | Build story + numbers |
| r/SaaS | Usually allowed if you add value | Build story, not an ad |
| r/webdev | **Showoff Saturday only** | Post on a Saturday |
| r/startups | **Weekly "Share your startup" thread only** | Comment in the thread |
| r/dataisbeautiful | Allowed as [OC] data, no ads | Chart from the crawl; name Remora as the source in a comment |
| r/RemoteJobs, r/remotejs | Unclear, small subs | Read rules; if unsure, message the mods first |

## Likely banned (don't post a link)

r/remotework, r/digitalnomad, r/cscareerquestions, r/forhire (only [Hiring]/[For Hire]
posts), r/UXDesign, r/WorkOnline, r/Entrepreneur. These usually remove self-promo and
can ban the account. If you want in, message the mods and ask first, or only answer
questions in comments when someone asks where to find remote jobs.

## House rules for every post

- Say plainly: it's free, no paywall, I built it, I'm looking for feedback.
- No "sign up", no pricing, no premium.
- One link, in the body. Reply to every comment.
- Don't paste the same text into many subs on the same day. Spread it over 1–2 weeks;
  Reddit flags cross-posted promo.
- Use an account with some real comment history. Brand-new accounts get auto-removed.

---

## Drafts

### r/SideProject / r/IMadeThis

**Title:** I built a remote job board that reads 3,800+ company career pages directly, so no reposts or dead listings

Most remote job boards scrape each other, so by the time you see a role it's been
reposted three times and might already be closed.

So I built Remora. It reads company job boards directly (Greenhouse, Lever, Ashby,
Workable and a few more), keeps only remote roles, and re-checks every board every
6 hours. When a company takes a role down, it's gone from Remora too. Apply links go
straight to the company.

Right now: ~34k remote roles from ~3.9k companies. It's free.

https://www.remora.works

Would love feedback, especially on search/filters and anything that feels broken.

### r/mcp

**Title:** MCP server for remote jobs: search 34k live roles straight from company career pages

I run a remote job board that crawls company ATS boards directly (Greenhouse, Lever,
Ashby, etc.) and exposes it as an MCP server, so you can ask Claude/Cursor things like
"remote senior backend roles at Series A startups in Europe posted this week."

Free, no key needed: https://www.remora.works/mcp

Feedback on the tool design welcome.

### r/webdev (Showoff Saturday)

**Title:** [Showoff Saturday] A remote job board that crawls 3,800 career pages every 6h, built on Next.js 16 + Cloudflare Workers + Postgres

Short build notes: how the crawler finds a company's ATS, dedupes roles, decides what
counts as "remote", and runs on Workers + Neon via Hyperdrive.
Free to use: https://www.remora.works. Happy to answer anything about the stack.

### r/dataisbeautiful ([OC]): the one chart to post

**Image:** `docs/launch/remote-jobs-open-to-you.png`

**Title:** [OC] "Remote" jobs aren't remote for most of the world: of 33,637 remote roles, 20,464 accept people living in the US, 1,316 accept people living in India

**Source comment (post right away, the sub requires it):**

> **Source:** my own crawl of public company job boards (Greenhouse, Lever, Ashby,
> Workable, Recruitee, SmartRecruiters, Personio), 20 Dec 2026. Only roles the company
> marks as remote: 33,637 from 3,055 companies.
>
> **Method:** each role's location text is parsed into where applicants may live. A role
> counts as open to a country if it's worldwide, names that country, or names a region
> that includes it (e.g. "EMEA", "LATAM"). 1,921 roles that say just "Remote" with no
> location are left out of every bar, since you can't tell.
>
> **Tools:** Postgres, matplotlib.
>
> I built this because I kept clicking "remote" jobs only to hit "US only" at the bottom.
> The crawler powers remora.works, a free board that filters to roles you can actually
> apply to from your country, e.g. remora.works/jobs/country/india

**Why this one:** every reader checks their own country, and the comment answers the
question the chart raises ("which jobs can I apply to?") with a page that does exactly
that. Same rule as the site, so the India page shows the same 1,316.

**Reply ready for "what about my country?":** `remora.works/jobs/country/<name>`
(lowercase, hyphens: `united-kingdom`, `nigeria`, `philippines`). Re-run the counts
before posting if it's been more than a few days:

```sql
select count(*) from jobs where status='active' and remote_type='remote'
  and (remote_scope='worldwide' or 'IN' = any(countries));
```

Rebuild the image: `uv run --with matplotlib python docs/launch/charts/make_charts.py`

### r/startups (weekly thread comment only)

Remora: a free remote job board that reads startups' own career pages, 4,400 startups
mapped, roles re-checked every 6h. https://www.remora.works. Looking for feedback.

