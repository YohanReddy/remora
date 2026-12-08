import { HalftoneChart } from "@/components/halftone";

/**
 * The landing hero's backdrop: a sea chart printed as a halftone. Soundings on
 * the chart are real counts passed in by the page (styles in globals.css).
 */
export function HeroBackdrop({ soundings }: { soundings?: number[] }) {
  return (
    <div aria-hidden className="hero-backdrop pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden">
      <HalftoneChart className="hero-chart absolute inset-0 size-full" soundings={soundings} />
    </div>
  );
}
