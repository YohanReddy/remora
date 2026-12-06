import Link from "next/link";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Admin", robots: { index: false } };

const NAV = [
  ["/admin", "Overview"],
  ["/admin/data", "Data & ingestion"],
  ["/admin/content", "Companies & founders"],
  ["/admin/users", "Users & billing"],
  ["/admin/plans", "Plans"],
  ["/admin/campaigns", "Email"],
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b pb-2">
        {NAV.map(([h, l]) => (
          <Link key={h} href={h} className="shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">{l}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
