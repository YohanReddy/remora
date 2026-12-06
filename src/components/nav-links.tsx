"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="hidden items-center gap-0.5 md:flex">
      {items.map((n) => {
        const active = path === n.href || path.startsWith(`${n.href}/`) || (n.href === "/jobs" && path.startsWith("/job/"));
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn("rounded-md px-2.5 py-1.5 text-sm transition-colors", active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
