"use client";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

export type DockItem = { href: string; label: string; count?: number; match?: string[] };

/** How many places fit in the pill on a phone before the rest go under "More". */
const PHONE_ITEMS = 3;

/** Remora's navigation, floating on the coral sea chart at the top of every page: logo, a pill of places, and an end slot (account or sign-in). */
export function Dock({ items, logo, end }: { items: DockItem[]; logo: React.ReactNode; end: React.ReactNode }) {
  const path = usePathname();
  const isActive = (item: DockItem) => [item.href, ...(item.match ?? [])].some((p) => path === p || path.startsWith(`${p}/`));
  const pill = (item: DockItem) => {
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
  };

  // On a phone the pill can't hold every place, and a sideways scroller hid the last ones. Show the first few
  // (swapping in the current page if it is further down) and put the rest under "More".
  const active = items.find(isActive);
  const shown = items.slice(0, PHONE_ITEMS);
  if (active && !shown.includes(active)) shown[PHONE_ITEMS - 1] = active;
  const more = items.filter((i) => !shown.includes(i));

  return (
    <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
      {logo}
      <nav aria-label="Main" className="hero-pill order-last -mx-1 hidden w-full gap-1 overflow-x-auto rounded-full p-1 text-[13.5px] [scrollbar-width:none] sm:flex lg:order-none lg:mx-auto lg:w-auto">
        {items.map(pill)}
      </nav>
      <nav aria-label="Main" className="hero-pill order-last -mx-1 flex w-full gap-1 rounded-full p-1 text-[13.5px] sm:hidden">
        {shown.map(pill)}
        {more.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger className="ml-auto flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 whitespace-nowrap outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[var(--hero-fg)]">
              More
              {more.some((i) => i.count) && <span className="tabular font-mono text-[11px] opacity-75">{more.reduce((n, i) => n + (i.count ?? 0), 0)}</span>}
              <ChevronDown className="size-3.5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {more.map((item) => (
                <DropdownMenuItem key={item.href} asChild>
                  <Link href={item.href}>
                    {item.label}
                    {!!item.count && <span className="tabular ml-auto font-mono text-xs text-muted-foreground">{item.count}</span>}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </nav>
      <div className="ml-auto flex items-center gap-2 lg:ml-0">{end}</div>
    </div>
  );
}
