import { AccountNav } from "@/components/account-nav";
import { requireUser } from "@/lib/session";

const NAV: [string, string][] = [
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
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 md:flex-row md:gap-12">
      <AccountNav items={NAV} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
