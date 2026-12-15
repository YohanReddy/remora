import { bindings, defineConfig, defineWorker } from "cf/config";

const SECRETS = [
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "ADMIN_EMAILS",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "DODO_ENVIRONMENT",
  "DODO_API_KEY",
  "DODO_WEBHOOK_SECRET",
  "AI_GATEWAY_API_KEY",
  "RESUME_AI_MODEL",
  "CRON_SECRET",
  "INGEST_USER_AGENT",
  "CONTACT_EMAIL",
] as const;

export default defineConfig({
  worker: defineWorker({
    name: "remora",
    // vinext's handler behind the edge cache for signed-out pages.
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-12-15",
    // postgres.js, Better Auth and the PDF parser need Node's APIs (net, crypto, Buffer).
    compatibilityFlags: ["nodejs_compat"],
    // Run next to Neon (AWS us-east-2): a page makes several database round trips, and from a far-away data center
    // each one costs ~250 ms. Cached pages are then also served from there, so one cache serves every visitor.
    placement: { region: "aws:us-east-2" },
    // www serves the site; the bare domain redirects to it (src/worker.ts).
    domains: ["www.remora.works", "remora.works"],
    // Workers Logs: errors and console output in the dashboard (free plan: 200K events a day).
    observability: { enabled: true },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      // Static files the asset layer serves without running the Worker (free, and no CPU time).
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/icon.png", "!/apple-icon.png"],
    },
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv(),
      // Connection pooling to Neon (src/worker.ts), created with query caching off so reads after a write are never
      // stale. The ID isn't secret; the Neon credentials live in the Hyperdrive config.
      HYPERDRIVE: bindings.hyperdrive({
        id: "0900c7921c8a4ce6b0fb35d67184353a",
        // Local runs (vite dev / preview) connect here instead: the PGlite server from `pnpm db:start`.
        dev: { connectionString: process.env.LOCAL_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5433/postgres" },
      }),
      // Runtime settings the app reads from process.env. Only declared names reach the Worker: values come from
      // .dev.vars locally and from `cf workers secrets update <NAME>` (or `cf deploy --secrets-file`) in production. NEXT_PUBLIC_* are inlined at build time.
      ...Object.fromEntries(SECRETS.map((name) => [name, bindings.secret()])),
    },
  }),
});
