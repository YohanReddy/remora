import { runAlerts } from "@/lib/alerts";
import { cronHandler } from "@/lib/cron";

export const maxDuration = 300;
export const GET = cronHandler(() => runAlerts());
