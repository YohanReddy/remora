/**
 * The sign-up and payment funnel. Steps in order:
 *
 *   Search → Job View → Paywall View → Pricing View → Signup Start   (client: <TrackEvent>)
 *   → Sign Up → First Alert → Checkout Start → Paid                   (server: trackFunnel, below)
 *
 * These went to Vercel Web Analytics, which only works on Vercel. Since the move to Cloudflare Workers they are
 * not sent anywhere; the call sites stay so another analytics tool can be plugged in here and in
 * src/components/track-event.tsx.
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

/** Record a server-side funnel step. Currently a no-op (see above). Never throws and never delays the request. */
export async function trackFunnel(name: FunnelEvent, props?: Props): Promise<void> {
  void name;
  void props;
}
