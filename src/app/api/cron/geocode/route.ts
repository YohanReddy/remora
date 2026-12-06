import { runGeocode } from "@/ingest/startups";
import { cronHandler } from "@/lib/cron";

export const maxDuration = 300;
export const GET = cronHandler(() => runGeocode({ limit: 200 }));
