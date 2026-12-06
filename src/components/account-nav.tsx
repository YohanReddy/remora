"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function AccountNav({ items }: { items: [string, string][] }) {
  const path = usePathname();
  return (
    <nav className="-mx-1 flex gap-0.5 overflow-x-auto md:mx-0 md:w-48 md:flex-col">
      {items.map(([href, label]) => {
        const active = href === "/account" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("shrink-0 rounded-md px-3 py-2 text-sm transition-colors", active ? "bg-accent font-medium text-foreground md:shadow-[inset_2px_0_0_var(--tint)]" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
