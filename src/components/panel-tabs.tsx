"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** A section's tabs, drawn on the chart under its headline. The first item is the section root and matches exactly. */
export function PanelTabs({ items, label }: { items: [href: string, label: string][]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="mt-8 -mx-1 flex gap-1 overflow-x-auto [scrollbar-width:none]">
      {items.map(([href, text], i) => {
        const active = i === 0 ? path === href : path === href || path.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-[13.5px] whitespace-nowrap transition-colors", active ? "bg-[var(--hero-fg)] font-semibold text-[var(--hero-deep)]" : "hero-pill hover:bg-black/25")}
          >
            {text}
          </Link>
        );
      })}
    </nav>
  );
}
