import Link from "next/link";
import { getViewer } from "@/lib/session";
import { AccountMenu } from "./account-menu";
import { MobileNav } from "./mobile-nav";
import { Button } from "./ui/button";

export const NAV = [
  { href: "/jobs", label: "Jobs" },
  { href: "/startups", label: "Startups" },
  { href: "/map", label: "Startup Map" },
  { href: "/resume-checker", label: "Resume Checker" },
  { href: "/pricing", label: "Pricing" },
];

export function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <rect width="24" height="24" rx="6" className="fill-foreground" />
        <path d="M6 15.5c2.5-4.5 6.5-7 12-7.5-2 1.6-3.2 3.4-3.6 5.5 1.3.2 2.5.7 3.6 1.5-4.4.9-8.4 1.1-12 .5Z" className="fill-background" />
      </svg>
      Remora
    </Link>
  );
}

export async function SiteHeader() {
  const { user, ent } = await getViewer();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <Wordmark />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              {!ent.premium && (
                <Button asChild size="sm" className="hidden sm:inline-flex">
                  <Link href="/pricing">Upgrade</Link>
                </Button>
              )}
              <AccountMenu name={user.name || user.email} email={user.email} image={user.image ?? null} premium={ent.premium} admin={user.role === "admin"} />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/pricing">Get full access</Link>
              </Button>
            </>
          )}
          <MobileNav items={NAV} />
        </div>
      </div>
    </header>
  );
}
