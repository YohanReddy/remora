import { runDiscovery } from "@/ingest/startups";
import { cronHandler } from "@/lib/cron";

export const maxDuration = 300;
export const GET = cronHandler(() => runDiscovery({ limit: 80, concurrency: 4 }));
