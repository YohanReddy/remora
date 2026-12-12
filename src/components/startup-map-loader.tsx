"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "./ui/skeleton";

export const StartupMapLoader = dynamic(() => import("./startup-map").then((m) => m.StartupMap), {
  ssr: false,
  loading: () => <Skeleton className="h-[calc(100dvh-3.5rem)] rounded-none" />,
});
