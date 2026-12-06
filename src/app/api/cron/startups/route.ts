import { importYc } from "@/ingest/startups";
import { cronHandler } from "@/lib/cron";

export const maxDuration = 300;
export const GET = cronHandler(() => importYc());
