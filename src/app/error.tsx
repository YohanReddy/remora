"use client";
import { useEffect } from "react";
import Link from "next/link";
import { ChartFrame, PanelHeading } from "@/components/chart-frame";
import { PublicDock } from "@/components/public-dock";

/**
 * Shown when a page throws (a database timeout, say) instead of Next's bare error screen. It's a client
 * component, so it uses the visitor dock: the session-aware one reads the database.
 */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  // Server errors reach the browser as a generic message plus a digest that matches the server log.
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <ChartFrame dock={<PublicDock />}>
      <PanelHeading meta={<span>Error{digest ? ` · ref ${digest}` : ""}</span>} title="Rough water." intro="This page didn't load. It's usually brief, so try again in a moment.">
        <div className="mt-7 flex flex-wrap gap-2">
          <button type="button" onClick={() => retry()} className="rounded-full bg-[var(--hero-fg)] px-4 py-2 text-[13.5px] font-semibold text-[var(--hero-deep)] transition-opacity hover:opacity-90">
            Try again
          </button>
          <Link href="/jobs" className="hero-pill rounded-full px-4 py-2 text-[13.5px] font-medium hover:bg-black/25">
            Browse remote jobs
          </Link>
        </div>
      </PanelHeading>
    </ChartFrame>
  );
}
