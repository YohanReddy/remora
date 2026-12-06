import type { Metadata } from "next";
import { StartupMapLoader } from "@/components/startup-map-loader";

export const metadata: Metadata = {
  title: "Startup map",
  description: "An interactive map of startups worldwide. Zoom into any city, filter by industry, size and stage, and see who is hiring remotely.",
  alternates: { canonical: "/map" },
};

export default function MapPage() {
  return <StartupMapLoader />;
}
