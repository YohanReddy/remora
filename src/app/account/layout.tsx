import Link from "next/link";
import { requireUser } from "@/lib/session";

const NAV = [
  ["/account", "Profile"],
  ["/account/saved", "Saved jobs"],
  ["/account/alerts", "Job alerts"],
  ["/account/companies", "Saved companies"],
  ["/account/billing", "Subscription"],
  ["/account/settings", "Settings"],
];

export const metadata = { robots: { index: false } };

export default async function AccountLayout({ children }: LayoutProps<"/account">) {
  await requireUser();
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:flex-row">
      <nav className="flex gap-1 overflow-x-auto md:w-48 md:flex-col">
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className="shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
            {label}
          </Link>
        ))}
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
