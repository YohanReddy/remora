import { track } from "@vercel/analytics/server";
import { headers } from "next/headers";
import { after } from "next/server";

/**
 * The sign-up and payment funnel, as Vercel Web Analytics custom events. Steps in order:
 *
 *   Search → Job View → Paywall View → Pricing View → Signup Start   (client: <TrackEvent>, keeps referrer/UTM)
 *   → Sign Up → First Alert → Checkout Start → Paid                   (server: trackFunnel, below)
 *
 * Page views come from <Analytics /> in the root layout. Keep names in sync with FunnelEvent.
 */
export type FunnelEvent =
  | "Search"
  | "Job View"
  | "Paywall View"
  | "Pricing View"
  | "Signup Start"
  | "Sign Up"
  | "First Alert"
  | "Checkout Start"
  | "Paid";

type Props = Record<string, string | number | boolean | null>;

/**
 * Record a server-side funnel step after the response is sent. Never throws and never delays the request.
 * Outside a request (scripts, tests) it does nothing; outside production the package only logs it.
 */
export async function trackFunnel(name: FunnelEvent, props?: Props) {
  let h: Headers | undefined;
  try {
    h = new Headers(await headers());
  } catch {
    return; // not in a request
  }
  try {
    after(() => track(name, props, { headers: h }).catch(() => {}));
  } catch {
    // after() is unavailable here; drop the event rather than block or fail the caller.
  }
}
