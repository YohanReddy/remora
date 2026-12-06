"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Logo with the company's initial shown until the image has actually loaded (or if it never does). */
export function CompanyLogo({ name, src, size = 40, className }: { name: string; src: string | null; size?: number; className?: string }) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  const img = useRef<HTMLImageElement>(null);
  const letter = name.trim()[0]?.toUpperCase() ?? "?";

  // A cached image can finish before hydration, so its onLoad never reaches React.
  useEffect(() => {
    const el = img.current;
    if (el?.complete) setState(el.naturalWidth > 0 ? "loaded" : "failed");
  }, [src]);

  return (
    <div
      className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white font-semibold text-muted-foreground outline outline-1 -outline-offset-1 outline-black/10", className)}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.24) }}
    >
      {state !== "loaded" && (
        <span aria-hidden className="bg-muted absolute inset-0 grid place-items-center" style={{ fontSize: size * 0.42 }}>
          {letter}
        </span>
      )}
      {src && state !== "failed" && (
        <img
          ref={img}
          src={src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          onLoad={() => setState("loaded")}
          onError={() => setState("failed")}
          className={cn("relative h-full w-full object-contain transition-opacity duration-200", state === "loaded" ? "opacity-100" : "opacity-0")}
        />
      )}
    </div>
  );
}
