import Link from "next/link";
import { AccountMenu } from "./account-menu";
import { Dock, type DockItem } from "./dock";
import { ThemeToggle } from "./theme-toggle";
import { getShellCounts } from "@/lib/home";
import { getViewer } from "@/lib/session";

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

const PUBLIC: DockItem[] = [
  { href: "/jobs", label: "Jobs", match: ["/job"] },
  { href: "/startups", label: "Startups" },
  { href: "/map", label: "Map" },
  { href: "/resume-worth", label: "Resume worth" },
  { href: "/resume-checker", label: "ATS check" },
  { href: "/pricing", label: "Pricing" },
];

const toggle = <ThemeToggle className="text-[var(--hero-fg)] hover:bg-white/10 hover:text-[var(--hero-fg)]" />;

/** The visitor's navigation without reading the session, so a page can still be built statically (the 404). */
export function PublicDock() {
  return (
    <Dock
      items={PUBLIC}
      logo={<DockLogo />}
      end={
        <>
          {toggle}
          <Link href="/login" className="rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-white/10">
            Sign in
          </Link>
          <Link href="/pricing" className="rounded-full bg-[var(--hero-fg)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--hero-deep)] transition-opacity hover:opacity-90">
            Get full access
          </Link>
        </>
      }
    />
  );
}

/** The site's navigation for whoever is looking: places and sign-in for visitors, their own app for members. */
export async function SiteDock() {
  const { user, ent } = await getViewer();
  if (!user) return <PublicDock />;

  const counts = await getShellCounts(user.id);
  const items: DockItem[] = [
    { href: "/dashboard", label: "Sonar" },
    ...PUBLIC.slice(0, 3),
    { href: "/account/saved", label: "Saved", count: counts.saved },
    { href: "/account/alerts", label: "Alerts", count: counts.alerts },
    ...PUBLIC.slice(3, 5),
  ];
  return (
    <Dock
      items={items}
      logo={<DockLogo href="/dashboard" />}
      end={
        <>
          {!ent.premium && (
            <Link href="/pricing" className="hero-pill rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-black/25">
              Upgrade
            </Link>
          )}
          {toggle}
          <AccountMenu name={user.name || user.email.split("@")[0]} email={user.email} image={user.image ?? null} premium={ent.premium} admin={user.role === "admin"} />
        </>
      }
    />
  );
}
