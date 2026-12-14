"use client";
import { track } from "@vercel/analytics";
import { useEffect } from "react";
import type { FunnelEvent } from "@/lib/funnel";

type Props = Record<string, string | number | boolean | null>;

/**
 * `track` drops the event when `window.va` isn't set yet, and on a full page load this component's effect runs
 * before <Analytics /> (in the root layout) sets it. Set up the same queue the package uses so the script
 * sends these once it loads.
 */
function send(name: FunnelEvent, props?: Props) {
  window.va ??= (...params: unknown[]) => void (window.vaq ??= []).push(params as [string, unknown?]);
  track(name, props);
}

/** Record a funnel step once when this renders (again if the props change, e.g. a new search). */
export function TrackEvent({ name, props }: { name: FunnelEvent; props?: Props }) {
  const key = JSON.stringify(props ?? {});
  useEffect(() => {
    send(name, props);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for `props`
  }, [name, key]);
  return null;
}

/** Fire a funnel step from an event handler. */
export const trackClient = send;
