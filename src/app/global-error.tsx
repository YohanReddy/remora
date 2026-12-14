"use client";
import { useEffect } from "react";
import Link from "next/link";
import { ChartFrame, PanelHeading } from "@/components/chart-frame";
import { DockLogo } from "@/components/public-dock";
import "./globals.css";

/**
 * Last resort when the root layout itself fails. It replaces the whole document, so it brings its own <html>,
 * <body> and styles, and has no theme provider or dock.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col">
        <title>Something went wrong · Remora</title>
        <main className="flex-1">
          <ChartFrame dock={<div className="px-6 pt-5 sm:px-10 sm:pt-6"><DockLogo /></div>}>
            <PanelHeading meta={<span>Error{digest ? ` · ref ${digest}` : ""}</span>} title="Rough water." intro="Remora didn't load. It's usually brief, so try again in a moment.">
              <div className="mt-7 flex flex-wrap gap-2">
                <button type="button" onClick={() => retry()} className="rounded-full bg-[var(--hero-fg)] px-4 py-2 text-[13.5px] font-semibold text-[var(--hero-deep)] transition-opacity hover:opacity-90">
                  Try again
                </button>
                <Link href="/" className="hero-pill rounded-full px-4 py-2 text-[13.5px] font-medium hover:bg-black/25">
                  Go to the home page
                </Link>
              </div>
            </PanelHeading>
          </ChartFrame>
        </main>
      </body>
    </html>
  );
}
