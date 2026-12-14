import { ChartFrame, PanelHeading } from "./chart-frame";
import { PublicDock, SiteDock } from "./site-dock";
import { cn } from "@/lib/utils";

/**
 * The coral sea chart every page opens with: a framed halftone panel carrying the site's navigation (the dock)
 * and whatever the page puts on it.
 * `soundings` are real counts printed on the chart, as on a nautical chart's depth marks.
 */
export function ChartPanel({ soundings = [], className, publicDock, children }: { soundings?: number[]; className?: string; publicDock?: boolean; children: React.ReactNode }) {
  return (
    <ChartFrame soundings={soundings} className={className} dock={publicDock ? <PublicDock /> : <SiteDock />}>
      {children}
    </ChartFrame>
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
      <PanelHeading title={title} intro={intro} meta={meta} wide={wide}>
        {children}
      </PanelHeading>
    </ChartPanel>
  );
}

/** Paper inset for controls that sit on the chart (search bars, toggles): readable ink on a card, lifted off the water. */
export function PanelInset({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-2xl bg-card p-1.5 text-foreground shadow-[0_10px_30px_-12px_rgb(60_20_10/0.5)]", className)}>{children}</div>;
}
