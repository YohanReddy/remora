/**
 * Storage settings Drizzle doesn't manage. Runs after `pnpm db:push`; safe to re-run.
 * fillfactor 70 leaves room in each page so routine refreshes (last_seen_at) can update rows in place
 * (HOT updates) instead of adding new index entries for every job, every run.
 */
import postgres from "postgres";

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env.local");
  } catch {}
}
async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  await sql`alter table jobs set (fillfactor = 70)`;
  console.log("db-tune: jobs fillfactor = 70");
  await sql.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
