"use client";
import dynamic from "next/dynamic";

export const StartupMapLoader = dynamic(() => import("./startup-map").then((m) => m.StartupMap), {
  ssr: false,
  loading: () => <div className="h-[calc(100dvh-3.5rem)] animate-pulse bg-subtle" />,
});
