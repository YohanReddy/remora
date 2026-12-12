import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { HalftoneChart } from "@/components/halftone";
import { SiteDock } from "@/components/site-dock";
import { StartupMapLoader } from "@/components/startup-map-loader";
import { visitorGeo } from "@/lib/visitor";

export const metadata: Metadata = {
  title: "Startup map",
  description: "An interactive map of startups worldwide. Zoom into any city, filter by industry, size and stage, and see who is hiring remotely.",
  ...pageMeta("/map"),
};

export default async function MapPage() {
  // Open over the visitor's own part of the world (Vercel IP geolocation) instead of mid-Atlantic.
  const { lat, lng } = await visitorGeo();
  // Same coral frame and dock as every other page; the map is set into it and fills the rest of the screen.
  return (
    <div className="h-dvh px-2 pt-2 pb-2 sm:px-3 sm:pt-3 sm:pb-3">
      <section className="hero-panel relative isolate flex h-full flex-col overflow-hidden rounded-[22px] sm:rounded-[28px]">
        <HalftoneChart className="hero-chart absolute inset-0 -z-10 size-full" />
        <SiteDock />
        <div className="mx-1.5 mb-1.5 min-h-0 flex-1 overflow-hidden rounded-[16px] bg-background text-foreground sm:mx-2 sm:mb-2 sm:rounded-[20px]">
          <StartupMapLoader start={lat != null && lng != null ? { center: [lng, lat], zoom: 3.2 } : undefined} />
        </div>
      </section>
    </div>
  );
}
