import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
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
  return <StartupMapLoader start={lat != null && lng != null ? { center: [lng, lat], zoom: 3.2 } : undefined} />;
}
