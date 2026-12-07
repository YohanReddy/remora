/**
 * Ingestion CLI (same code paths as the cron routes).
 *   pnpm ingest yc          import/refresh YC startups
 *   pnpm ingest seed        probe + register the starter ATS boards
 *   pnpm ingest discover N  probe N never-checked companies for a job board (every supported system)
 *   pnpm ingest rediscover N ISO [types]  probe N boardless companies last checked before ISO, for the newer systems (or a comma list)
 *   pnpm ingest jobs N      refresh up to N due sources
 *   pnpm ingest jobs-all    refresh every enabled source now (e.g. after changing normalization)
 *   pnpm ingest geocode N   geocode up to N new cities
 */
import { runJobIngestion } from "@/ingest/run";
import { SEED_COMPANIES } from "@/ingest/seed-boards";
import { addSource, discoverBoard, importYc, NEW_SOURCE_TYPES, runDiscovery, runGeocode } from "@/ingest/startups";
import { pool } from "@/ingest/http";
import type { SourceType } from "@/ingest/adapters";

const [cmd, arg, arg2, arg3] = process.argv.slice(2);
const n = arg ? Number(arg) : undefined;

async function seed() {
  let ok = 0;
  await pool(SEED_COMPANIES, 4, async (c) => {
    let hit: { type: SourceType; token: string } | null = null;
    for (const token of c.tokens ?? []) {
      for (const type of ["greenhouse", "ashby", "lever"] as SourceType[]) {
        if (hit) break;
        try {
          await addSource(type, token, { name: c.name, domain: c.domain });
          hit = { type, token };
        } catch {}
      }
    }
    if (!hit) {
      const d = await discoverBoard({ name: c.name, domain: c.domain }).catch(() => null);
      if (d) {
        await addSource(d.type, d.token, { name: c.name, domain: c.domain });
        hit = d;
      }
    }
    if (hit) ok++;
    console.log(`${hit ? "✓" : "·"} ${c.name}${hit ? ` → ${hit.type}/${hit.token}` : " (no public board found)"}`);
  });
  console.log(`seeded ${ok}/${SEED_COMPANIES.length}`);
}

async function main() {
  const t0 = Date.now();
  switch (cmd) {
    case "yc": console.log(await importYc()); break;
    case "seed": await seed(); break;
    case "discover": console.log(await runDiscovery({ limit: n ?? 60 })); break;
    case "rediscover": {
      // Pass a fixed cutoff for the whole pass (e.g. when it started), so later batches skip companies earlier ones covered.
      const checkedBefore = arg2 ? new Date(arg2) : null;
      if (!checkedBefore || Number.isNaN(checkedBefore.getTime())) throw new Error("usage: ingest rediscover N <ISO cutoff>");
      const types = arg3 ? (arg3.split(",") as SourceType[]) : NEW_SOURCE_TYPES;
      console.log(await runDiscovery({ limit: n ?? 60, types, checkedBefore }));
      break;
    }
    case "jobs": console.log(await runJobIngestion({ limit: n ?? 150, deadlineMs: 30 * 60_000 })); break;
    case "jobs-all": {
      const { db, t } = await import("@/db");
      const { eq } = await import("drizzle-orm");
      const ids = (await db.select({ id: t.sources.id }).from(t.sources).where(eq(t.sources.enabled, true))).map((r) => r.id);
      console.log(await runJobIngestion({ sourceIds: ids, limit: ids.length, deadlineMs: 60 * 60_000 }));
      break;
    }
    case "geocode": console.log(await runGeocode({ limit: n ?? 40 })); break;
    default: console.log("usage: ingest yc|seed|discover|rediscover|jobs|jobs-all|geocode [n]");
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
