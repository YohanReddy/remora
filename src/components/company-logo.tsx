"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Stable hash per company, so a missing logo still gets its own look instead of a grey tile. */
function hashOf(name: string) {
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

// Film grain, tiled. Static so every tile shares one decoded image.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.1 -.35'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`,
)}")`;

/** Two hues that sit well together, a light source, and an angle: vivid but never muddy. */
function fallbackStyle(name: string) {
  const h = hashOf(name.trim().toLowerCase());
  const a = h % 360;
  const b = (a + 40 + ((h >>> 9) % 50)) % 360; // 40–90° apart: lively, not clashing
  const angle = (h >>> 3) % 360;
  const gx = 15 + ((h >>> 12) % 70);
  const gy = 10 + ((h >>> 18) % 40);
  return {
    backgroundImage: [
      `radial-gradient(circle at ${gx}% ${gy}%, oklch(0.92 0.12 ${b} / 0.75), transparent 55%)`,
      `linear-gradient(${angle}deg, oklch(0.62 0.22 ${a}), oklch(0.72 0.19 ${b}))`,
    ].join(", "),
  };
}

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
      className={cn("relative isolate flex shrink-0 items-center justify-center overflow-hidden bg-white", className)}
      // ~30% radius is the app-icon squircle most logos are drawn for; a bigger radius than the
      // icon's own clips its corners instead of leaving white slivers inside ours.
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
    >
      {state !== "loaded" && (
        <span
          aria-hidden
          // Instrument Serif, the headline face: its small x-height needs a bigger size to fill the tile.
          className="absolute inset-0 grid place-items-center font-serif leading-none text-white"
          style={{ fontSize: Math.round(size * 0.66), ...fallbackStyle(name) }}
        >
          <span aria-hidden className="absolute inset-0 opacity-40 mix-blend-overlay" style={{ backgroundImage: GRAIN, backgroundSize: 120 }} />
          <span className="relative translate-y-[0.04em] drop-shadow-[0_1px_1px_rgb(0_0_0/0.25)]">{letter}</span>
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
          // Slight overscan trims the rounded corners and hairline borders baked into many icons.
          className={cn("relative h-full w-full scale-[1.08] object-cover transition-opacity duration-200", state === "loaded" ? "opacity-100" : "opacity-0")}
        />
      )}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/10 dark:ring-white/10" />
    </div>
  );
}
