# Deploying Remora to Cloudflare Workers

Remora builds with [vinext](https://github.com/cloudflare/vinext) (Next.js on Vite) and runs as one Cloudflare
Worker. Postgres stays on Neon, reached through Hyperdrive. The scheduled jobs keep running on GitHub Actions
(`.github/workflows/scheduled.yml`) and are not affected.

| Piece | Where |
|---|---|
| Worker entry | `src/worker.ts`: vinext's handler behind the edge cache |
| Edge cache for signed-out pages | `src/lib/edge-cache.ts` (was `Vercel-CDN-Cache-Control` in `next.config.ts`) |
| Worker config: bindings, secrets, flags | `cloudflare.config.ts` |
| Build and deploy | `pnpm build:vinext`, `pnpm deploy:vinext` |
| Local run as a Worker | `.dev.vars` (same keys as `.env.local`), then `pnpm build:vinext && pnpm start:vinext` |

## One-time setup

1. **Plan.** Turn on Workers Paid ($5/month) in the dashboard (Workers & Pages → Plans). The free plan's 10 ms CPU
   limit per request is too low for server rendering.
2. **Log in.** Run `npx cf auth login`.
3. **Hyperdrive.** In the dashboard, open Hyperdrive → Create configuration. Use Neon's *direct* connection
   string, not the `-pooler` one, because Hyperdrive does the pooling. **Turn caching off**: Hyperdrive caches reads
   for 60 seconds by default, which would show stale data right after a write (saved jobs, account changes).
   Copy the configuration ID.
4. **Secrets.** Set each name in `SECRETS` in `cloudflare.config.ts` with
   `npx cf workers secrets update <NAME>`, using the same values as on Vercel. Set `BETTER_AUTH_URL` to
   `https://www.remora.works`. `DATABASE_URL` is only a fallback when there's no Hyperdrive binding; set it to the
   Neon URL anyway.
5. **Deploy.** Build with the public settings and the Hyperdrive ID:

   ```bash
   NEXT_PUBLIC_SITE_URL=https://www.remora.works HYPERDRIVE_ID=<id> pnpm deploy:vinext
   ```

   Check the site on its `*.workers.dev` address first. The edge cache doesn't run there, because the Cache API
   only works on a custom domain, so every page renders fresh.
6. **Switch the domain.** The zone is already on Cloudflare. In DNS, remove the `www` record that points to Vercel.
   Then add `www.remora.works` as a custom domain in Workers & Pages → remora → Settings → Domains & Routes. Add a
   redirect rule from `remora.works` to `https://www.remora.works` (Vercel did this before).
7. **After the switch.** Watch Workers → remora → Metrics (CPU time, errors) for a day. Leave the Vercel project in
   place until then, so switching back only means pointing `www` at Vercel again.

## What changed from Vercel

- **Database connections.** A Worker can't use a connection opened during another request, so `src/db/index.ts`
  opens one client per request, keyed by vinext's execution context. Scripts and GitHub Actions jobs still share one
  client.
- **CDN cache.** Signed-out pages are cached per country (and HTML vs Markdown) for an hour, detail pages for a
  day, sitemaps for 6 hours and preview images for a day, the same as before. Signed-in requests always render.
  Bots are turned away before the cache is checked. Responses carry `X-Edge-Cache: HIT|MISS`.
- **Data cache.** `unstable_cache` (`src/lib/shared-cache.ts`) is stored in Workers KV.
- **Analytics.** Vercel Analytics only renders on Vercel, so funnel events stop being collected. Cloudflare Web
  Analytics (free, page views only) can be turned on for the zone in the dashboard.
- **`maxDuration`** route settings are ignored. Workers Paid allows 30 seconds of CPU per request by default.
