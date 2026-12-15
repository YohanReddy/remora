import Link from "next/link";
import { Dock, type DockItem } from "./dock";
import { ThemeToggle } from "./theme-toggle";

/** Remora's mark and name, in paper so it doesn't vanish into the coral chart. */
export function DockLogo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 text-[17px] font-semibold tracking-tight">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <rect width="24" height="24" rx="6" className="fill-[var(--hero-fg)]" />
        <path d="M6 15.5c2.5-4.5 6.5-7 12-7.5-2 1.6-3.2 3.4-3.6 5.5 1.3.2 2.5.7 3.6 1.5-4.4.9-8.4 1.1-12 .5Z" className="fill-[var(--hero-bg)]" />
      </svg>
      Remora
    </Link>
  );
}

export const PUBLIC_DOCK_ITEMS: DockItem[] = [
  { href: "/jobs", label: "Jobs", match: ["/job"] },
  { href: "/startups", label: "Startups" },
  { href: "/map", label: "Map" },
  { href: "/resume-worth", label: "Resume worth" },
  { href: "/resume-checker", label: "ATS check" },
  { href: "/pricing", label: "Pricing" },
];

export const dockThemeToggle = <ThemeToggle className="text-[var(--hero-fg)] hover:text-[var(--hero-fg)] data-[size^=icon]:hover:!bg-white/15 dark:data-[size^=icon]:hover:!bg-white/15" />;

/**
 * The visitor's navigation without reading the session, so a page can still be built statically (the 404) or
 * rendered from a client component (the error page). Kept apart from site-dock.tsx, which imports the database.
 */
export function PublicDock() {
  return (
    <Dock
      items={PUBLIC_DOCK_ITEMS}
      logo={<DockLogo />}
      end={
        <>
          {dockThemeToggle}
          <Link href="/login" className="rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-white/10">
            Sign in
          </Link>
          <Link href="/signup" className="rounded-full bg-[var(--hero-fg)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--hero-deep)] transition-opacity hover:opacity-90">
            Sign up free
          </Link>
        </>
      }
    />
  );
}
