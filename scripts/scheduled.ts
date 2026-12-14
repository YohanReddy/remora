/**
 * Runs one scheduled job outside Vercel (GitHub Actions, see .github/workflows/scheduled.yml).
 *   tsx scripts/scheduled.ts hourly|startups|alerts|maintenance
 * Locally: pnpm scheduled hourly  (reads .env.local)
 */
import { SCHEDULED_JOBS, type ScheduledJob } from "@/jobs/scheduled";
import { sqlClient } from "@/db";

const name = process.argv[2] as ScheduledJob;
const job = SCHEDULED_JOBS[name];
if (!job) {
  console.error(`usage: scheduled ${Object.keys(SCHEDULED_JOBS).join("|")}`);
  process.exit(2);
}

const t0 = Date.now();
job()
  .then(async (result) => {
    console.log(JSON.stringify(result, null, 2));
    console.log(`${name} done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    await sqlClient.end({ timeout: 5 });
    process.exit(0);
  })
  .catch((e) => {
    console.error(`[${name}]`, e);
    process.exit(1);
  });
