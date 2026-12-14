/**
 * Ingestion CLI (same code paths as the cron routes).
 *   pnpm ingest yc          import/refresh YC startups
 *   pnpm ingest seed        probe + register the starter ATS boards
 *   pnpm ingest discover N  probe N never-checked companies for a job board (every supported system)
 *   pnpm ingest rediscover N ISO [types]  probe N boardless companies last checked before ISO, for the newer systems (or a comma list)
 *   pnpm ingest jobs N      refresh up to N due sources
 *   pnpm ingest jobs-all    refresh every enabled source now (e.g. after changing normalization)
 *   pnpm ingest geocode N   geocode up to N new cities
 *   pnpm ingest import-boards FILE [--dry-run] [--limit N] [--ingest]
 *                           register boards from {"greenhouse": ["slug", …], …}, through the quality gate
 *                           (src/ingest/board-import.ts). --ingest fetches the new boards' jobs right away.
 *   pnpm ingest founders N [--dry-run] [--source yc|website] [--onsite]
 *                           find founders of up to N hiring companies (remote roles first) on their YC page or
 *                           own site and queue them for review at /admin/founders. Nothing goes live unreviewed.
 *   pnpm ingest clean-names [--apply]
 *                           strip board suffixes from board-only company names ("Acme Careers" → "Acme");
 *                           lists the changes unless --apply is given. Slugs (URLs) are kept.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { importBoards, type ImportCandidate } from "@/ingest/board-import";
import { runJobIngestion } from "@/ingest/run";
import { SEED_COMPANIES } from "@/ingest/seed-boards";
import { addSource, discoverBoard, importYc, NEW_SOURCE_TYPES, runDiscovery, runGeocode } from "@/ingest/startups";
import { pool } from "@/ingest/http";
import { ADAPTERS, type SourceType } from "@/ingest/adapters";
import { cleanCompanyName } from "@/ingest/normalize";
import { runFounderImport } from "@/ingest/founders";
import { db, t } from "@/db";
import { eq } from "drizzle-orm";

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const flagValue = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const [cmd, arg, arg2, arg3] = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--limit" && argv[i - 1] !== "--source");
const n = arg ? Number(arg) : undefined;

async function cleanNames(apply: boolean) {
  const rows = await db.select({ id: t.companies.id, name: t.companies.name }).from(t.companies).where(eq(t.companies.source, "ats"));
  const changes = rows.map((r) => ({ ...r, next: cleanCompanyName(r.name) })).filter((r) => r.next !== r.name);
  for (const c of changes) console.log(`${c.name} → ${c.next}`);
  if (apply) for (const c of changes) await db.update(t.companies).set({ name: c.next }).where(eq(t.companies.id, c.id));
  console.log(`${changes.length} names ${apply ? "updated" : "would change (pass --apply)"}`);
}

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

async function importBoardsCmd(file: string | undefined) {
  if (!file) throw new Error("usage: ingest import-boards FILE [--dry-run] [--limit N] [--ingest]");
  const data = JSON.parse(readFileSync(file, "utf8")) as Record<string, string[]>;
  let candidates: ImportCandidate[] = Object.entries(data).flatMap(([type, tokens]) => {
    if (!(type in ADAPTERS)) { console.warn(`skipping unknown adapter "${type}"`); return []; }
    return tokens.map((token) => ({ type: type as SourceType, token }));
  });
  const limit = Number(flagValue("--limit") ?? 0);
  if (limit) candidates = candidates.slice(0, limit);
  const dryRun = flags.has("--dry-run");
  console.log(`${dryRun ? "dry run: " : ""}${candidates.length} candidate boards`);
  let done = 0;
  const { rows, counts } = await importBoards(candidates, {
    dryRun,
    onRow: (r) => {
      if (++done % 100 === 0) console.log(`  ${done}/${candidates.length}`);
      if (r.outcome === "held") console.log(`  held ${r.type}/${r.token} (${r.company}): ${r.reason}`);
    },
  });
  const out = file.replace(/(\.json)?$/, dryRun ? ".import-dry.json" : ".import.json");
  writeFileSync(out, JSON.stringify({ counts, rows }, null, 1));
  const remote = rows.filter((r) => r.outcome === "imported" || r.outcome === "attached").reduce((a, r) => a + (r.stats?.remote ?? 0), 0);
  console.log(counts, `≈${remote} remote/hybrid postings on boards that will publish`, `report: ${out}`);
  if (!dryRun && flags.has("--ingest")) {
    const ids = rows.filter((r) => r.sourceId && r.outcome !== "held").map((r) => r.sourceId!);
    for (let i = 0; i < ids.length; i += 200) console.log(await runJobIngestion({ sourceIds: ids.slice(i, i + 200), limit: 200, deadlineMs: 60 * 60_000 }));
  }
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
    case "import-boards": await importBoardsCmd(arg); break;
    case "founders": {
      const src = flagValue("--source");
      if (src && src !== "yc" && src !== "website") throw new Error("--source must be yc or website");
      const dryRun = flags.has("--dry-run");
      const r = await runFounderImport({
        limit: n ?? 100,
        dryRun,
        includeOnsite: flags.has("--onsite"),
        sources: src ? [src as "yc" | "website"] : undefined,
        onCompany: (c) => {
          if (c.error) console.log(`  ! ${c.company}: ${c.error}`);
          else if (c.found.length) console.log(`  ${c.company}: ${c.found.map((f) => `${f.name}${f.title ? ` (${f.title})` : ""} [${f.source}${f.linkedinUrl ? ", linkedin" : ""}${f.email ? ", email" : ""}]`).join("; ")}`);
        },
      });
      console.log(dryRun ? "dry run, nothing written:" : "queued for review at /admin/founders:", r);
      break;
    }
    case "clean-names": await cleanNames(flags.has("--apply")); break;
    default: console.log("usage: ingest yc|seed|discover|rediscover|jobs|jobs-all|geocode|import-boards|founders|clean-names [n]");
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
