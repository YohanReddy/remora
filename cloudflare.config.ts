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
] as const;

export default defineConfig({
  worker: defineWorker({
    name: "remora",
    // vinext's handler behind the edge cache for signed-out pages.
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-12-15",
    // postgres.js, Better Auth and the PDF parser need Node's APIs (net, crypto, Buffer).
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv(),
      // Connection pooling to Neon (src/worker.ts). Create it once with `cf hyperdrive create` (see
      // docs/deploy-cloudflare.md) and set HYPERDRIVE_ID when building; without it the Worker connects to
      // DATABASE_URL directly, which works but opens a new connection to Postgres on every uncached render.
      ...(process.env.HYPERDRIVE_ID ? { HYPERDRIVE: bindings.hyperdrive({ id: process.env.HYPERDRIVE_ID }) } : {}),
      // Runtime settings the app reads from process.env. Only declared names reach the Worker: values come from
      // .dev.vars locally and from `cf secret put <NAME>` in production. NEXT_PUBLIC_* are inlined at build time.
      ...Object.fromEntries(SECRETS.map((name) => [name, bindings.secret()])),
    },
  }),
});
