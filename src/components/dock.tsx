"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type DockItem = { href: string; label: string; count?: number; match?: string[] };

/** Remora's navigation, floating on the coral sea chart at the top of every page: logo, a pill of places, and an end slot (account or sign-in). */
export function Dock({ items, logo, end }: { items: DockItem[]; logo: React.ReactNode; end: React.ReactNode }) {
  const path = usePathname();
  const isActive = (item: DockItem) => [item.href, ...(item.match ?? [])].some((p) => path === p || path.startsWith(`${p}/`));
  return (
    <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
      {logo}
      <nav aria-label="Main" className="hero-pill order-last -mx-1 flex w-full gap-1 overflow-x-auto rounded-full p-1 text-[13.5px] [scrollbar-width:none] lg:order-none lg:mx-auto lg:w-auto">
        {items.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("shrink-0 rounded-full px-3.5 py-1.5 whitespace-nowrap transition-colors", active ? "bg-[var(--hero-fg)] font-semibold text-[var(--hero-deep)]" : "hover:bg-white/10")}
            >
              {item.label}
              {!!item.count && <span className="tabular ml-1.5 font-mono text-[11px] opacity-75">{item.count}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="ml-auto flex items-center gap-2 lg:ml-0">{end}</div>
    </div>
  );
}
