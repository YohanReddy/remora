"use client";
import type { FunnelEvent } from "@/lib/funnel";

type Props = Record<string, string | number | boolean | null>;

/** Funnel events are not sent anywhere since leaving Vercel Web Analytics; see src/lib/funnel.ts. */
function send(name: FunnelEvent, props?: Props) {
  void name;
  void props;
}

/** Record a funnel step once when this renders. Currently a no-op. */
export function TrackEvent({ name, props }: { name: FunnelEvent; props?: Props }) {
  void name;
  void props;
  return null;
}

/** Fire a funnel step from an event handler. */
export const trackClient = send;
