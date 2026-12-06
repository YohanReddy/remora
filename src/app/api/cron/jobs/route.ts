import { runJobIngestion } from "@/ingest/run";
import { cronHandler } from "@/lib/cron";

export const maxDuration = 300;
export const GET = cronHandler(() => runJobIngestion({ limit: 250, concurrency: 8, deadlineMs: 250_000 }));
