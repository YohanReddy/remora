# Deploying Remora to Cloudflare Workers

Remora builds with [vinext](https://github.com/cloudflare/vinext) (Next.js on Vite) and runs as one Cloudflare
Worker, `remora`. Postgres stays on Neon, reached through Hyperdrive. The scheduled jobs keep running on GitHub
Actions (`.github/workflows/scheduled.yml`) and are not affected.

| Piece | Where |
|---|---|
| Worker entry | `src/worker.ts`: vinext's handler behind the edge cache |
| Edge cache for signed-out pages | `src/lib/edge-cache.ts` |
| Worker config: placement, bindings, secrets, logs | `cloudflare.config.ts` |
| Build and deploy | `pnpm build:vinext`, then `npx cf deploy --prebuilt` (or `pnpm deploy:vinext` for both) |
| Local run as a Worker | `.dev.vars` (same keys as `.env.local`), `pnpm db:start`, then `pnpm build:vinext && pnpm start:vinext` |

Test address: https://remora.yohanreddy1.workers.dev

## Already set up (2026-12-15)

- **Worker** `remora`, deployed to workers.dev, with Workers Logs on.
- **Hyperdrive** `remora-neon` (ID in `cloudflare.config.ts`) pointing at Neon's direct (non-pooler) endpoint, with
  query caching **off**, so reads right after a write are never stale.
- **Secrets**, from `.env.local`: `BETTER_AUTH_URL` is the workers.dev address, and `DODO_ENVIRONMENT` is
  `test_mode`. **Change both before switching the domain.** `DATABASE_URL` is only a fallback when Hyperdrive isn't
  bound. It must not contain `channel_binding=require`, because postgres.js can't do channel binding inside a
  Worker and every query would fail.
- **Placement** `aws:us-east-2`, next to Neon. Without it, a page rendered near a visitor in India took 2.6–5.4 s,
  because every query crossed the world. With placement and Hyperdrive, it takes about 1–1.7 s from India, and
  most of that is network latency.

## Measured CPU time (workers.dev, 2026-12-15)

- Cache hits: 0–3 ms.
- Uncached renders: 50–370 ms, typically 100–200 ms.

The free plan allows **10 ms** per request. Cloudflare served the over-limit renders during testing, but the plan
doesn't guarantee that, so expect errors under load. Use **Workers Paid ($5/month)** before serving real
traffic. It includes 30M CPU ms a month (about 150K–300K uncached renders), then $0.02 per million ms.

## Going live

1. **Plan.** Turn on Workers Paid (Workers & Pages → Plans).
2. **Production secrets.** Set `BETTER_AUTH_URL=https://www.remora.works` and the live Dodo mode and keys, with
   `npx cf workers secrets update <NAME>`. Use the same values Vercel has.
3. **Build for the real domain** and deploy:

   ```bash
   NEXT_PUBLIC_SITE_URL=https://www.remora.works pnpm build:vinext && npx cf deploy --prebuilt
   ```

4. **Switch the domain.** The zone is already on Cloudflare. In DNS, remove the `www` record that points to Vercel,
   then add `www.remora.works` as a custom domain in Workers & Pages → remora → Settings → Domains & Routes. Add a
   redirect rule from `remora.works` to `https://www.remora.works` (Vercel did this before). Add the new origin to
   Google OAuth if it asks; the redirect URI on www doesn't change.
5. **Watch** Workers → remora → Metrics (CPU time, errors) for a day. Keep the Vercel project until then, so
   switching back only means pointing `www` at Vercel again.
6. **Remove Vercel**: delete `vercel.json`, the `Vercel-CDN-Cache-Control` headers in `next.config.ts`,
   `@vercel/analytics` and the `VERCEL_*` fallbacks in `src/lib/site.ts`, and make the vinext scripts the default
   `dev`/`build`. Then delete the Vercel project.

## What changed from Vercel

- **Database connections.** A Worker can't use a connection opened during another request, so `src/db/index.ts`
  opens one client per request, keyed by vinext's execution context. Through Hyperdrive that's cheap: the database
  check takes about 50 ms. Scripts and GitHub Actions jobs still share one client.
- **CDN cache.** Signed-out pages are cached per country (and HTML vs Markdown) for an hour, detail pages for a
  day, sitemaps for 6 hours and preview images for a day. Signed-in requests always render. Bots are turned away
  before the cache is checked. Responses carry `X-Edge-Cache: HIT|MISS`. Because the Worker is placed in
  us-east-2, one cache there serves every visitor.
- **Data cache.** `unstable_cache` (`src/lib/shared-cache.ts`) is stored in Workers KV.
- **Analytics.** Vercel Analytics only renders on Vercel, so funnel events stop being collected. Cloudflare Web
  Analytics (free, page views only) can be turned on for the zone.
- **`maxDuration`** route settings are ignored. Workers Paid allows 30 seconds of CPU per request by default.
