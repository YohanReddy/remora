import { cronHandler } from "@/lib/cron";
import { maintenance } from "@/jobs/scheduled";

// Scheduled from GitHub Actions now (see src/jobs/scheduled.ts); this route stays for manual runs.
export const maxDuration = 300;
export const GET = cronHandler(maintenance);
