# Where to post Remora, and what to say

One image everywhere: `docs/launch/remote-jobs-open-to-you.png`.
One message everywhere: **"remote" usually means "remote, but US only". Remora shows the
remote jobs you can actually apply to from where you live, and it's free.**

Numbers are from the 20 Dec 2026 crawl. Re-run them if you post later (query in `reddit.md`).

> Reddit rules below aren't verified (Reddit is blocked from Claude's browser). Read
> each sub's rules before posting. Every link is a plain link: no pricing, no premium.

---

## The schedule (2 weeks, a few posts a day max)

| Day | Where | What |
|---|---|---|
| 1 (Tue) | r/dataisbeautiful | Chart post ([OC]), then the source comment |
| 1 | X, LinkedIn, Bluesky, Threads | Chart + caption |
| 2 | Hacker News | Show HN |
| 3 | r/SideProject, r/IMadeThis | Builder post |
| 4 | Indie Hackers | Build story |
| 5 | Dev.to / Hashnode | Long-form "how I built it" |
| 6 (Sat) | r/webdev | Showoff Saturday |
| 7 | r/mcp + MCP directories | MCP server |
| 8–12 | Country subs, one or two a day | Country version of the chart (below) |
| 9 | Product Hunt | Launch (Tue–Thu is best) |
| 10–14 | Facebook groups, Discord/Slack, newsletters | Short post / pitch email |
| Every week | r/startups weekly thread, r/forhire etc. via comments only | Answer people asking "where do I find remote jobs that accept X?" |

Don't paste the same text everywhere on the same day. Reddit and LinkedIn both flag it.

---

## Reddit

### r/dataisbeautiful
Title and source comment: see `reddit.md` (already written).

### r/SideProject, r/IMadeThis, r/alphaandbetausers

**Title:** I got tired of "remote" jobs that turn out to be US-only, so I built a board that only shows the ones you can apply to from your country

**Body:**
> Every remote job board I tried had the same problem: you click a "remote" role, read the
> whole thing, and the last line says "must be based in the US."
>
> So I crawled company career pages directly (Greenhouse, Lever, Ashby, Workable and a
> few more). 33,637 remote roles right now. Then I parsed where each one actually
> accepts people from. If you live in the US, 20,464 are open to you. In India, 1,316.
> In Nigeria, 992. (Chart attached.)
>
> Remora shows you only the ones open to your country, links straight to the company's
> own apply page, and re-checks every board every 6 hours so closed roles disappear.
> It's free.
>
> https://www.remora.works
>
> Would love feedback, especially from people outside the US: does the "open to you"
> filter match what you see?

### r/webdev (Showoff Saturday only)

**Title:** [Showoff Saturday] A remote job board that crawls 3,000+ company career pages and works out which roles you can apply to from your country

**Body:**
> Built with Next.js 16 on Cloudflare Workers + Postgres (Neon via Hyperdrive).
> The interesting part is the location parser: turning "Remote (US/Canada)", "EMEA",
> "LATAM only", "Remote – Poland or Romania" into a list of countries, so you can ask
> "which of these 33k jobs accept someone in Brazil?" (1,226).
>
> Free: https://www.remora.works. Happy to talk about the crawler or the parser.

### r/mcp

**Title:** MCP server for remote jobs that filters by where you can actually work from

**Body:**
> Remora crawls company job boards directly (33k+ remote roles) and exposes them over
> MCP, so you can ask Claude or Cursor things like "senior backend roles I can apply to
> from Germany, posted this week."
> Free: https://www.remora.works/mcp. Feedback on the tool design welcome.

### r/startups (weekly "Share your startup" thread only), r/indiehackers

> **Remora**: free remote job board that only shows roles you can apply to from your
> country. Reads 3,000+ company career pages directly, re-checked every 6h.
> 20,464 remote jobs accept people in the US; 1,316 accept people in India.
> https://www.remora.works. Looking for feedback from non-US job seekers.

### Country subs (the best ones for actual users)

These readers are exactly who the chart is about. Use the country version of the title
and link to their country page. **Most of these subs are strict on promotion.** Read the
rules, look for a weekly/self-promo thread, or message the mods first.

| Sub | Title | Link |
|---|---|---|
| r/developersIndia | Only 1,316 of 33,637 "remote" jobs actually accept people living in India. Here's the list. | remora.works/jobs/country/india |
| r/IndianWorkplace, r/india | same as above | same |
| r/phcareers, r/buhaydigital | 863 of 33,637 remote jobs accept people living in the Philippines | remora.works/jobs/country/philippines |
| r/Nigeria, r/naijatech | 992 of 33,637 remote jobs accept people living in Nigeria | remora.works/jobs/country/nigeria |
| r/PakistaniTech, r/pakistan | 652 of 33,637 remote jobs accept people living in Pakistan | remora.works/jobs/country/pakistan |
| r/bangladesh | 609 of 33,637 remote jobs accept people living in Bangladesh | remora.works/jobs/country/bangladesh |
| r/brdev, r/brasil | 1.226 de 33.637 vagas remotas aceitam quem mora no Brasil | remora.works/jobs/country/brazil |
| r/devsarg, r/argentina | 1.007 de 33.637 trabajos remotos aceptan gente que vive en Argentina | remora.works/jobs/country/argentina |
| r/Colombia | 1.110 de 33.637 trabajos remotos aceptan gente que vive en Colombia | remora.works/jobs/country/colombia |
| r/mexico, r/MexicoFinanciero | 1,660 de 33,637 trabajos remotos aceptan gente que vive en México | remora.works/jobs/country/mexico |
| r/Kenya | 966 of 33,637 remote jobs accept people living in Kenya | remora.works/jobs/country/kenya |
| r/southafrica | 958 of 33,637 remote jobs accept people living in South Africa | remora.works/jobs/country/south-africa |
| r/Egypt | 1,011 of 33,637 remote jobs accept people living in Egypt | remora.works/jobs/country/egypt |
| r/cscareerquestionsEU | Of 33,637 remote jobs, 3,446 accept the UK, 2,722 Germany, 2,191 Poland. US: 20,464. | remora.works/jobs |
| r/cscareerquestionsCAD | 3,072 of 33,637 remote jobs accept people living in Canada | remora.works/jobs/country/canada |
| r/AusFinance, r/auscorp | 850 of 33,637 remote jobs accept people living in Australia | remora.works/jobs/country/australia |

**Body for any country post** (swap the country and numbers):
> I crawl company career pages directly (Greenhouse, Lever, Ashby, etc.). Right now
> there are 33,637 jobs marked remote. Only 1,316 of them accept people living in
> India. Most "remote" roles are really US-only, and you only find out at the bottom of
> the posting.
>
> I put all the ones you can actually apply to from India in one place, free, links go
> straight to the company: remora.works/jobs/country/india
>
> (Chart for other countries attached.) If a listing is wrong about eligibility, tell me
> and I'll fix the parser.

Check each country slug opens before posting (lowercase, hyphens).

---

## X / Twitter (thread, chart on the first post)

> 1/ "Remote" mostly means "remote, if you live in the US."
>
> I crawled 3,000+ company career pages. Of 33,637 remote jobs:
> 🇺🇸 20,464 accept people in the US
> 🇬🇧 3,446 the UK
> 🇮🇳 1,316 India
> 🇳🇬 992 Nigeria
> 🇧🇩 609 Bangladesh

> 2/ Most of these say "remote" in the title and "US only" in the last paragraph.
> You read the whole thing to find out you can't apply.

> 3/ So I built Remora: it only shows the remote jobs open to your country, links
> straight to the company's apply page, re-checks every board every 6 hours. Free.
> https://www.remora.works

> 4/ Reply with your country and I'll send you the link to your list.

Pin it. Reply to every country reply with `remora.works/jobs/country/<name>`.

## LinkedIn

> "Remote" doesn't mean what most job seekers think it means.
>
> I crawled the career pages of 3,000+ companies and looked at every job marked
> remote: 33,637 of them. Then I checked who's actually allowed to apply.
>
> 🇺🇸 Live in the US: 20,464 jobs
> 🇬🇧 UK: 3,446
> 🇩🇪 Germany: 2,722
> 🇮🇳 India: 1,316
> 🇳🇬 Nigeria: 992
> 🇧🇩 Bangladesh: 609
>
> Same "remote" label. Up to 30× fewer real options depending on where you live, and
> you usually only find out in the last line of the posting.
>
> I built Remora to fix that: it shows only the remote roles you can apply to from your
> country, straight from the company's own job board. Free.
>
> Link in the first comment.
>
> #remotework #jobsearch #hiring

First comment: `https://www.remora.works`. LinkedIn pushes posts down when the link is
in the body, so keep it in the comment.

## Bluesky / Threads / Mastodon

> Of 33,637 jobs labeled "remote", 20,464 accept people living in the US. 1,316 accept
> people in India. 609 in Bangladesh.
>
> I built a free board that only shows the ones you can actually apply to from your
> country: remora.works

## Hacker News

**Title:** Show HN: Remora – remote jobs filtered by which countries can actually apply

**Text:**
> Most "remote" postings are restricted to a country or region, usually in the last
> paragraph. Remora reads company job boards directly (Greenhouse, Lever, Ashby,
> Workable, Recruitee, SmartRecruiters, Personio), keeps the remote roles, and parses
> each location string ("Remote – US/Canada", "EMEA", "LATAM only") into the countries
> that can apply.
>
> Of 33,637 remote roles today, 20,464 accept US residents and 1,316 accept residents of
> India. Boards are re-checked every 6 hours; closed roles drop off.
>
> Stack: Next.js on Cloudflare Workers, Postgres. There's also an MCP server.
> It's free. I'd love feedback on the location parsing: it's the hard part.

Link: https://www.remora.works. Post on a weekday morning US time, answer every comment.

## Product Hunt

- **Tagline:** Remote jobs you can actually apply to from your country
- **Description:** Most "remote" jobs are quietly US-only. Remora reads 3,000+ company
  career pages directly and shows only the roles open to where you live. 33k+ live
  roles, re-checked every 6 hours, apply links straight to the company. Free.
- **First comment (maker):** the story of clicking "remote" jobs only to hit "US only",
  plus the chart and the numbers above.
- **Gallery:** chart first, then the jobs page filtered to a country, then a job page.

## Indie Hackers / Dev.to / Hashnode (long form)

**Title:** I crawled 3,000+ career pages to find out what "remote" really means

Outline: the problem (US-only "remote") → how the crawler finds each company's job board
→ parsing locations into countries (examples of messy strings) → the chart → what Remora
does with it → link. End with: "It's free. Tell me what's broken."

## Facebook groups, Discord and Slack communities

Search for "remote jobs", "digital nomads", "work from home <country>", and country tech
communities. Read the rules, post once, no cross-posting:

> Tired of "remote" jobs that turn out to be US-only? I built a free board that only
> shows remote jobs open to your country, pulled straight from company career pages:
> remora.works/jobs/country/<your-country>

## MCP directories

Submit https://www.remora.works/mcp to Smithery, mcp.so, Glama and the official MCP
registry. One-liner: "Search 33k+ live remote jobs from company career pages, filtered by
the countries that can apply."

## Newsletters (email the editor, one short paragraph)

Remote-work, job-search and country-tech newsletters. Pitch the data, not the product:

> Subject: Data: 33,637 "remote" jobs, 1,316 open to people in India
>
> Hi <name>, I crawl company career pages directly and found that of 33,637 jobs marked
> remote, 20,464 accept US residents but only 1,316 accept people in India (chart
> attached, free to use with credit). Thought your readers might find it useful. The full
> per-country lists are free at remora.works. <your name>

---

## Replying (where most users come from)

- "What about <country>?" → `remora.works/jobs/country/<country>` plus their number.
- "This listing says remote but isn't open to me" → thank them, fix it, reply when fixed.
- "Is it free?" → "Yes."
- Criticism of the method → agree where it's fair ("Not stated" roles are excluded, the
  parser misses some), and say what you'll change.
