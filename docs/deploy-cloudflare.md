# Deploying Remora to Cloudflare Workers

Remora builds with [vinext](https://github.com/cloudflare/vinext) (Next.js on Vite) and runs as one Cloudflare
Worker, `remora`. Postgres stays on Neon, reached through Hyperdrive. The scheduled jobs keep running on GitHub
Actions (`.github/workflows/scheduled.yml`) and are not affected.

| Piece | Where |
|---|---|
| Worker entry | `src/worker.ts`: vinext's handler behind the edge cache |
| Edge cache for signed-out pages | `src/lib/edge-cache.ts` |
| Worker config: placement, bindings, secrets, logs | `cloudflare.config.ts` |
| Build and deploy | `pnpm build`, then `npx cf deploy --prebuilt` (or `pnpm run deploy` for both) |
| Local run as a Worker | `.dev.vars` (same keys as `.env.local`), `pnpm db:start`, then `pnpm build && pnpm start` |

Also reachable at https://remora.yohanreddy1.workers.dev

## Production (since 2026-12-15)

- **Domains:** `www.remora.works` and `remora.works` are Worker custom domains (`domains` in `cloudflare.config.ts`).
  The Worker redirects the bare domain to www (`src/worker.ts`).
- **Plan:** Workers **free**. Uncached renders use 50–800 ms CPU against a 10 ms limit; Cloudflare tolerated it at
  launch, but watch Workers → remora → Metrics for errors (1102 / `exceededCpu`) and the 100K requests/day cap
  (error 1027). If either shows up, turn on Workers Paid ($5/month).
- **Hyperdrive** `remora-neon` → Neon's direct endpoint, query caching off.
- **Secrets:** copied from Vercel's production env. `DATABASE_URL` must not contain `channel_binding=require`
  (postgres.js can't do channel binding inside a Worker).
- **Placement** `aws:us-east-2`, next to Neon.
- **Workers Logs** on.

Deploy:

```bash
NEXT_PUBLIC_SITE_URL=https://www.remora.works pnpm build && npx cf deploy --prebuilt
```

Change a secret: `npx cf workers secrets update <NAME>`.

### Rolling back to Vercel

Only while the Vercel project still exists. Remove the two custom domains from `cloudflare.config.ts` (or in the
dashboard), then recreate the old DNS records: `www` A `64.29.17.65` and A `216.198.79.1` (proxied), and
`remora.works` CNAME `e6add68324fb0e21.vercel-dns-017.com`. Redeploy Vercel from a commit before the move
(`88a9a97` or earlier); later commits build with Vite, not Next.

## What changed from Vercel

- **Database connections.** A Worker can't use a connection opened during another request, so `src/db/index.ts`
  opens one client per request, keyed by vinext's execution context. Through Hyperdrive that's cheap: the database
  check takes about 50 ms. Scripts and GitHub Actions jobs still share one client.
- **CDN cache.** Signed-out pages are cached per country (and HTML vs Markdown) for an hour, detail pages for a
  day, sitemaps for 6 hours and preview images for a day. Signed-in requests always render. Bots are turned away
  before the cache is checked. Responses carry `X-Edge-Cache: HIT|MISS`. Because the Worker is placed in
  us-east-2, one cache there serves every visitor.
- **Data cache.** `unstable_cache` (`src/lib/shared-cache.ts`) is stored in Workers KV.
- **Analytics.** Vercel Web Analytics is gone; `trackFunnel` / `<TrackEvent>` are no-ops until another tool is
  plugged in (`src/lib/funnel.ts`). Cloudflare Web Analytics (free, page views) can be turned on for the zone.
- **Client IP** comes from `cf-connecting-ip`.
- **`maxDuration`** route settings are ignored. Workers Paid allows 30 seconds of CPU per request by default.
