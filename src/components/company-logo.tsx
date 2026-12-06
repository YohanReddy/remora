"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function CompanyLogo({ name, src, size = 40, className }: { name: string; src: string | null; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const letter = name.trim()[0]?.toUpperCase() ?? "?";
  return (
    <div
      className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white text-sm font-semibold text-muted-foreground", className)}
      style={{ width: size, height: size }}
    >
      {src && !failed ? (
        <img src={src} alt="" width={size} height={size} loading="lazy" className="h-full w-full object-contain" onError={() => setFailed(true)} />
      ) : (
        <span style={{ fontSize: size * 0.4 }}>{letter}</span>
      )}
    </div>
  );
}
