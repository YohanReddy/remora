import Link from "next/link";
import { PanelHeader } from "@/components/chart-panel";

// Built as a static page (no session read), so 404s for unknown URLs never run a function.
export default function NotFound() {
  return (
    <PanelHeader publicDock meta={<span>404 · off the chart</span>} title="Nothing in these waters." intro="This page doesn't exist, or the role it pointed to has closed and been taken down.">
      <div className="mt-7 flex flex-wrap gap-2">
        <Link href="/jobs" className="rounded-full bg-[var(--hero-fg)] px-4 py-2 text-[13.5px] font-semibold text-[var(--hero-deep)] transition-opacity hover:opacity-90">
          Browse remote jobs
        </Link>
        <Link href="/startups" className="hero-pill rounded-full px-4 py-2 text-[13.5px] font-medium hover:bg-black/25">
          Explore startups
        </Link>
      </div>
    </PanelHeader>
  );
}
