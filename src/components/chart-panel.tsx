import { HalftoneChart } from "./halftone";
import { PublicDock, SiteDock } from "./site-dock";
import { cn } from "@/lib/utils";

/**
 * The coral sea chart every page opens with: a framed halftone panel carrying the site's navigation (the dock)
 * and whatever the page puts on it.
 * `soundings` are real counts printed on the chart, as on a nautical chart's depth marks.
 */
export function ChartPanel({ soundings = [], className, publicDock, children }: { soundings?: number[]; className?: string; publicDock?: boolean; children: React.ReactNode }) {
  return (
    <div className="px-2 pt-2 sm:px-3 sm:pt-3">
      <section className={cn("hero-panel relative isolate overflow-hidden rounded-[22px] sm:rounded-[28px]", className)}>
        <HalftoneChart className="hero-chart absolute inset-0 -z-10 size-full" soundings={soundings} />
        {publicDock ? <PublicDock /> : <SiteDock />}
        {children}
      </section>
    </div>
  );
}

/** A page's title on the chart: mono kicker, serif headline, one line of intro, and an optional slot (search, toggles). */
export function PanelHeader({
  title,
  intro,
  meta,
  soundings,
  wide,
  publicDock,
  children,
}: {
  title: React.ReactNode;
  intro?: React.ReactNode;
  meta?: React.ReactNode;
  soundings?: number[];
  /** Let the headline run the full width (listings) instead of a reading column. */
  wide?: boolean;
  /** Visitor navigation without reading the session, for pages that must build statically. */
  publicDock?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <ChartPanel soundings={soundings} publicDock={publicDock}>
      <div className="mx-auto max-w-6xl px-6 pt-6 pb-10 sm:px-10 sm:pt-10 sm:pb-14">
        <div className={cn("hero-copy", !wide && "max-w-3xl")}>
          {meta && <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11.5px] tracking-[0.06em] uppercase opacity-90">{meta}</p>}
          <h1 className={cn("font-serif text-[2.9rem] leading-[0.95] tracking-[-0.02em] text-balance sm:text-[4.2rem]", meta && "mt-4")}>{title}</h1>
          {intro && <div className="mt-4 max-w-2xl text-[15.5px] leading-relaxed font-medium opacity-95">{intro}</div>}
        </div>
        {children}
      </div>
    </ChartPanel>
  );
}

/** Paper inset for controls that sit on the chart (search bars, toggles): readable ink on a card, lifted off the water. */
export function PanelInset({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-2xl bg-card p-1.5 text-foreground shadow-[0_10px_30px_-12px_rgb(60_20_10/0.5)]", className)}>{children}</div>;
}
