import { HalftoneChart } from "./halftone";
import { cn } from "@/lib/utils";

/**
 * The framed coral chart without its navigation, so it can be used from client components (the error page).
 * Pages use ChartPanel / PanelHeader from chart-panel.tsx, which add the session-aware dock.
 */
export function ChartFrame({ soundings = [], className, dock, children }: { soundings?: number[]; className?: string; dock: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="px-2 pt-2 sm:px-3 sm:pt-3">
      <section className={cn("hero-panel relative isolate overflow-hidden rounded-[22px] sm:rounded-[28px]", className)}>
        <HalftoneChart className="hero-chart absolute inset-0 -z-10 size-full" soundings={soundings} />
        {dock}
        {children}
      </section>
    </div>
  );
}

/** A page's title block on the chart: mono kicker, serif headline, one line of intro, and an optional slot. */
export function PanelHeading({ title, intro, meta, wide, children }: { title: React.ReactNode; intro?: React.ReactNode; meta?: React.ReactNode; wide?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-6 pb-10 sm:px-10 sm:pt-10 sm:pb-14">
      <div className={cn("hero-copy", !wide && "max-w-3xl")}>
        {meta && <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11.5px] tracking-[0.06em] uppercase opacity-90">{meta}</p>}
        <h1 className={cn("font-serif text-[2.9rem] leading-[0.95] tracking-[-0.02em] text-balance sm:text-[4.2rem]", meta && "mt-4")}>{title}</h1>
        {intro && <div className="mt-4 max-w-2xl text-[15.5px] leading-relaxed font-medium opacity-95">{intro}</div>}
      </div>
      {children}
    </div>
  );
}
